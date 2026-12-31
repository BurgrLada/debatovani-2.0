# Přihlašování do administrace

_Stav k 31. 12. 2026._

Do administrace se chodí **účtem Google Workspace na doméně `debatovani.cz`**.
Přihlašování obsluhuje [better-auth](https://www.better-auth.com), jediným
poskytovatelem je Google, hesla se nezakládají.

Tím se mění rozhodnutí z [06-doporucena-architektura.md](06-doporucena-architektura.md),
sekce 6, bod 4, kde bylo GitHub OAuth. Důvod: organizace má pracovní účty
u Googlu tak jako tak, odchod člověka z organizace mu přístup odebere sám
a redakce nemusí zakládat účty na GitHubu.

**Cena té změny:** Tina nemá GitHub token přihlášeného člověka, takže obsah
commituje jeden servisní účet. Kdo změnu udělal, je proto napsané ve zprávě
commitu (`Upravil: …`), ne v jeho autorovi.

## 1. Tři vrstvy, které rozhodují o přístupu

Každá stojí sama o sobě; kdyby některá selhala, drží zbylé dvě.

1. **Consent screen typu Internal** v Google Cloudu. Google sám nepustí dál
   účet mimo organizaci a aplikace nepotřebuje jeho verifikaci.
2. **Kontrola domény** (`hd` v `src/lib/auth.ts`). Better-auth pošle doménu
   Googlu jako `hd` a zároveň ji ověří proti claimu `hd` ve vráceném ID
   tokenu. Není to jen nápověda v adrese — přihlášení bez odpovídajícího
   claimu se odmítne na serveru.
3. **Allowlist** (`AUTH_ALLOWED_EMAILS`, vyhodnocuje `src/lib/access.ts`).
   Mít pracovní e-mail neznamená spravovat web.

Allowlist se kontroluje **dvakrát**: při zakládání účtu, aby cizí účet vůbec
nevznikl, a při každém požadavku na Tina API, aby odebrání ze seznamu odřízlo
i účet, který už má rozběhnutou relaci. Bez druhé kontroly by odebrání
zabralo až vypršením relace.

**Prázdný `AUTH_ALLOWED_EMAILS` nepouští nikoho.** Opak („prázdné = všichni
z domény“) by z překlepu v konfiguraci udělal otevřené dveře.

## 2. Správa lidí

Vlastní rozhraní pro správu přístupů **není a je to záměr** — kdo edituje
web, nemá tím měnit, kdo se do něj dostane. Přidání člověka je úprava
`AUTH_ALLOWED_EMAILS` a znovuvytvoření kontejneru ([17-nasazeni.md](17-nasazeni.md)).

**Role nejsou, všichni povolení mají stejná práva** (rozhodnuto 30. 12. 2026).
Redaktorů je kolem deseti, znají se a ve WordPressu upravovali stránky
i aktuality. Kdo smí na stránku vložit vlastní HTML, může navíc technicky získat
práva kohokoli dalšího, takže by omezení chránila jen před omylem. Před tím
chrání historie v gitu: každý commit nese jméno redaktora. Vrácená změna se na
webu projeví až po novém nasazení.

Kdyby role začaly být potřeba, patří kontrola do obalu metod `put` a `delete`
v `tina/database.ts`, kudy jdou všechny zápisy. Rozebírat GraphQL dotazy není
potřeba a v `onDelete` je pozdě, Tina už má dokument smazaný z indexu.

## 3. Co je potřeba nastavit

### Google Cloud

1. Nový projekt, v něm **OAuth consent screen** typu **Internal**.
2. **OAuth client ID** typu *Web application*.
3. Návratové adresy:
   - `https://debatovani.cz/api/auth/callback/google`
   - `http://localhost:4321/api/auth/callback/google` (pro vývoj)

### Proměnné prostředí

Vzor je v [.env.example](../.env.example). Kromě přihlašovacích údajů
Googlu je potřeba `BETTER_AUTH_SECRET` (`openssl rand -base64 32`),
`DATA_DIR` (adresář se SQLite soubory) a token pro zápis do gitu.

**Serverový kód čte `process.env`, ne `import.meta.env`** — druhé jmenované
se při buildu nahrazuje staticky a přihlašovací údaje by skončily zapečené
v sestaveném souboru. V produkci proměnné dodá systemd nebo kontejner, při
vývoji je z `.env` načte `src/lib/env.ts`.

### Úložiště

Databázový server projekt nemá — k provozu stačí tenhle jediný Node proces.
Obojí, co si administrace pamatuje, leží v `DATA_DIR` jako SQLite soubor
(`src/lib/db.ts`):

| Soubor | Co drží | Když se ztratí |
|---|---|---|
| `index-<větev>.sqlite` | index obsahu pro Tinu (`sqlite-level`) | přeindexuje se z gitu při dalším buildu |
| `auth.sqlite` | účty a relace better-authu | redakce se odhlásí, účty vzniknou znovu |

Obsah v žádném z nich není — ten zůstává v gitu.

Postgres, se kterým počítala [06-doporucena-architektura.md](06-doporucena-architektura.md),
použít nejde: Tina bere jako index libovolnou implementaci `abstract-level`
a Postgres mezi nimi není. MongoDB, se kterou počítala první verze téhle
kapitoly, použít jde — ale je to databázový server navíc, takže ji nahradil
soubor. Rozbor je v [15-tinacms-vs-decap.md](15-tinacms-vs-decap.md) sekci 9,
postup v [16-migrace-sqlite.md](16-migrace-sqlite.md).

Schéma pro účty si better-auth vytvoří sám při prvním požadavku na
přihlášení (`ensureAuthSchema()` v `src/lib/auth.ts`); ručně jde totéž
spustit přes `pnpm auth:migrate`. Transakce se narozdíl od samostatně
běžící MongoDB zapínat nemusí — better-auth je nad SQLite zapne sám.

**V produkci musí `DATA_DIR` ležet na persistentním volume.** Na
ephemerálním kontejneru by přihlášení nepřežilo restart.

## 4. Jak to do sebe zapadá

```
prohlížeč                       Node proces                     vně
─────────                       ───────────                     ────
/admin  ──────────────────────► /api/auth/*  ─────────────────► accounts.google.com
(statická SPA, veřejná)         better-auth                     (ověří účet a doménu)
                                     │
                                     ▼
                             auth.sqlite ◄─── relace, účty
                                     
                       index-<větev>.sqlite ◄─── index obsahu
                                     ▲
                                     │
/admin ── dotazy na obsah ────► /api/tina/*  ─────────────────► GitHub API
                                TinaNodeBackend                 (zápis obsahu)
                                (ověří relaci a allowlist)
```

Web vykresluje tentýž Node proces z indexu obsahu. Když spadne, nedostupná je
administrace i web ([18-okamzita-publikace.md](18-okamzita-publikace.md)).

### Dvě věci, které jsou proti obvyklému návodu jinak

**Obsah se na serveru čte přímo z databáze** (`src/lib/data.ts`), ne přes
HTTP. Vygenerovaný klient Tiny míří na `/api/tina/gql`, což dává smysl
v prohlížeči, ale ne na serveru: při statickém buildu i při vykreslování
oblastí pro vizuální editaci běží kód v Node, kde relativní adresa není
platná URL — a i kdyby byla, znamenala by, že si server volá sám sebe kvůli
datům, která má vedle sebe.

**Backend Tiny se překládá z Node API na Astro.** Tina dodává handler psaný
pro `IncomingMessage`/`ServerResponse`; překlad je v
`src/pages/api/tina/[...routes].ts`. Handler je nenáročný, takže stačí tenký
obal místo skutečného Node serveru vedle Astra.

## 5. Co je ověřené

- Přihlášení účtem Google od `/admin` až po funkční administraci (1. 9. 2026).
- Zápis obsahu přes GitHub API: úpravy z administrace jsou v historii `main`
  jako commity `obsah: …` s podpisem redaktora.
- Na produkci vrací `/api/tina/gql` i `/api/media/list` bez relace **401**
  (31. 12. 2026).
- Allowlist odmítá všechny zkoušené varianty cizích adres, včetně adresy,
  kde je povolená doména jen předponou (`…@debatovani.cz.zly.cz`).
- Schéma `auth.sqlite` vzniká samo při prvním požadavku na `/api/auth/*`
  a opakované spuštění nic nemění.

Když přihlášení po změně domény nebo adresy přestane fungovat, zkontrolujte,
že `BETTER_AUTH_URL` sedí s adresou, přes kterou se k webu přistupuje, a že je
stejná návratová adresa zapsaná v Google Cloudu.
