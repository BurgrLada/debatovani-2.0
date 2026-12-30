/**
 * Index TinaCMS pro self-hosted režim.
 *
 * Rozdělení odpovědnosti: **obsah je v gitu**, index drží jen to, z čeho se
 * odpovídá na dotazy administrace. Když se index ztratí, přeindexuje se
 * z repozitáře — dělá to `tinacms build` před každým `astro build`.
 *
 * Index není databázový server, ale soubor v `DATA_DIR` (`src/lib/db.ts`).
 * K provozu tak stačí jediný Node proces; zdůvodnění je v docs/16.
 *
 * Zápis jde přes GitHub API, ne přes lokální pracovní kopii — Node proces na
 * serveru nemá checkout repozitáře. Commity proto vznikají pod servisním
 * účtem, jehož token je v `GITHUB_PERSONAL_ACCESS_TOKEN`, a **v historii
 * nejsou vidět jednotliví redaktoři**. Kdo změnu provedl, se dá dohledat jen
 * v logu přihlášení. Původní plán s GitHub OAuth by autora zachoval, ale
 * vyžadoval by po redakci účty na GitHubu.
 *
 * V lokálním režimu (`TINA_PUBLIC_IS_LOCAL=true`) nic z toho neplatí: obsah
 * se čte a zapisuje přímo v pracovní kopii a index běží v paměti.
 */
import { createDatabase, createLocalDatabase, type GitProvider } from '@tinacms/datalayer';
import { GitHubProvider } from 'tinacms-gitprovider-github';
import { SqliteLevel } from 'sqlite-level';
import { indexPath } from '../src/lib/db';
import { commitMessage } from '../src/lib/editor';
import { invalidateRenderCache } from '../src/lib/render-cache';
import { containsScriptUrl } from '../src/lib/safe-url';

const isLocal = process.env.TINA_PUBLIC_IS_LOCAL === 'true';

const branch =
	process.env.GITHUB_BRANCH ||
	process.env.VERCEL_GIT_COMMIT_REF ||
	process.env.HEAD ||
	'main';

function requireEnv(name: string): string {
	const value = process.env[name];

	if (!value) {
		throw new Error(`Chybí proměnná prostředí ${name} — bez ní se obsah nemá kam ukládat.`);
	}

	return value;
}

/**
 * Git provider, jehož zpráva commitu nese podpis přihlášeného redaktora.
 *
 * `GitHubProvider` bere `commitMessage` v konstruktoru, takže by pro všechny
 * commity byla stejná. Přepisovat ji na sdílené instanci před každým zápisem
 * nejde bezpečně — mezi nastavením a použitím je `await`, takže by si dva
 * souběžné požadavky mohly podpisy prohodit. Vyrábí se proto instance na
 * operaci; je to jen obal nad Octokitem, vedle síťových volání kolem to nic
 * nestojí.
 */
function signedGitHub(summary: string): GitHubProvider {
	return new GitHubProvider({
		owner: requireEnv('GITHUB_OWNER'),
		repo: requireEnv('GITHUB_REPO'),
		token: requireEnv('GITHUB_PERSONAL_ACCESS_TOKEN'),
		branch,
		commitMessage: commitMessage(summary),
	});
}

function signedGitProvider(): GitProvider {
	// Zápis do gitu je zároveň jediné spolehlivé místo, kde se pozná, že se
	// obsah změnil — cache vykreslených stránek se proto zahazuje tady.
	// Až *po* úspěšném zápisu: kdyby commit selhal, není co invalidovat.
	return {
		onPut: async (key, value) => {
			await signedGitHub(`obsah: úprava ${key}`).onPut(key, value);
			invalidateRenderCache(`uložen ${key}`);
		},
		// Maže se už v `deleteFromGitFirst()`.
		onDelete: async () => {},
	};
}

type TinaDatabase = ReturnType<typeof createDatabase>;

/**
 * Tina smaže dokument nejdřív z indexu a až pak v gitu. Při výpadku GitHubu by
 * tak zmizel z webu, ale po dalším nasazení by se vrátil. Tady jde git první.
 */
function deleteFromGitFirst(database: TinaDatabase): void {
	const remove = database.delete;

	database.delete = async (filepath) => {
		const key = filepath.replace(/\\/g, '/').replace(/^\/+/, '');

		await signedGitHub(`obsah: smazání ${key}`).onDelete(key);
		await remove(filepath);
		invalidateRenderCache(`smazán ${key}`);
	};
}

function rejectScriptUrls(database: TinaDatabase): void {
	const put = database.put;

	database.put = async (filepath, data, collection) => {
		if (containsScriptUrl(data)) {
			throw new Error('Odkaz začínající „javascript:“ nejde uložit. Použijte běžnou adresu.');
		}

		return put(filepath, data, collection);
	};
}

function createGitDatabase(): TinaDatabase {
	const database = createDatabase({
		gitProvider: signedGitProvider(),
		databaseAdapter: new SqliteLevel<string, Record<string, any>>({
			filename: indexPath(branch),
		}),
		// Index se drží po větvích, aby se obsah z různých větví nemíchal.
		// Vedle prefixu klíčů je větev i v názvu souboru — viz `indexPath()`.
		namespace: branch,
	});

	deleteFromGitFirst(database);
	rejectScriptUrls(database);

	return database;
}

export default isLocal ? createLocalDatabase() : createGitDatabase();
