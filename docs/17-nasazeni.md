# Nasazení

_Stav k 31. 12. 2026. Produkce běží na VPS `oto04`. Testovací verze v Coolify (`debatovani.ladislavburgr.cz`) je od téhož dne zastavená._

**Nasazuje se jeden kontejner.** Žádná databáze, žádný cache server, žádná druhá služba. Uvnitř běží jeden Node proces, který obsluhuje web, administraci i API. Restart musí přežít jediný adresář na disku.

**Push do `main` nic nenasadí.** Změny kódu se nasazují ručně (sekce 4). Úpravy obsahu z administrace nasazení nepotřebují, na webu jsou hned ([18-okamzita-publikace.md](18-okamzita-publikace.md)).

## 1. Kde co běží

```
návštěvník → Cloudflare → nginx na oto04 → 127.0.0.1:4321 (Docker, Node proces)
```

| | |
|---|---|
| Server | `ssh oto04.vas-server.cz`; Docker i složka aplikace vyžadují `sudo` |
| Aplikace | `/opt/debatovani-web` |
| Nginx | `/etc/nginx/debatovani-web/hlavni-novy.conf` |

Obsah `/opt/debatovani-web`:

| Soubor | K čemu je |
|---|---|
| `docker-compose.yml` | definice kontejneru `debatovani-web`, značku image bere z `WEB_TAG` |
| `.env` | proměnné prostředí s přihlašovacími údaji, nikam nekopírovat |
| `data/` | data, která musí přežít výměnu kontejneru (sekce 3) |
| `web.tar` | poslední image přenesený jako archiv, po načtení do Dockeru už není potřeba |
| `aktualni` | značka právě nasazené verze, podle ní se vrací zpátky |
| `nasad-web.sh <značka>` | spustí nahranou verzi, a když do 40 pokusů neodpoví, vrátí předchozí |
| `hlidej-web.sh` | každou minutu ho pouští systemd; po třech neúspěších za sebou kontejner restartuje. Ručně zastavený kontejner nechá být |

Kontejner běží v síti hostitele, aby formuláře mohl předávat místnímu Postfixu na `127.0.0.1:25`. Poslouchá jen na `127.0.0.1`, zvenku se k němu dá dostat pouze přes nginx. Paměť má omezenou na 1200 MB.

Nginx kromě předávání požadavků řeší věci, které v repozitáři nejsou: staré soubory v `/files/` a `/wp-content/uploads/`, přesměrování adres WordPressu (`/category/…`, `/feed`, `/wp-admin`), limity velikosti požadavků a skutečnou adresu návštěvníka z Cloudflare. **Velikost nahrávaných médií omezuje na 32 MB.**

## 2. Proměnné prostředí

Vzor všech proměnných je v [.env.example](../.env.example), přihlašování popisuje [14-autentizace.md](14-autentizace.md).

**Při buildu** jsou potřeba jen dvě a předávají se jako `--build-arg`. Obě mají v `Dockerfile` výchozí hodnotu pro produkci:

| Proměnná | Výchozí | Proč při buildu |
|---|---|---|
| `SITE_URL` | `https://debatovani.cz` | zapéká se do kanonických odkazů |
| `GITHUB_BRANCH` | `main` | určuje název souboru s indexem (`index-main.sqlite`) |

Všechno ostatní se čte až za běhu z `.env` na serveru.

> **Servisní GitHub token při buildu nemá být.** `Dockerfile` si dosadí zástupné hodnoty, protože indexace do gitu nezapisuje.

> **`AUTH_ALLOWED_EMAILS` nesmí zůstat prázdné.** Prázdný seznam nepouští nikoho, aby z překlepu nevznikly otevřené dveře ([`src/lib/access.ts`](../src/lib/access.ts)). Přidání člověka je změna proměnné a znovuvytvoření kontejneru; pouhý restart `.env` znovu nenačte.

## 3. Data, která musí přežít

V kontejneru leží v `/data`:

- **`auth.sqlite`**: účty a relace. Bez něj by se redakce při každém nasazení odhlásila.
- **`obsah/<verze>/`**: index obsahu a média nahraná z administrace.

Index vzniká při buildu a leží v image, start kontejneru si ho zkopíruje do `/data/obsah/<verze>/`. Verze je otisk indexu, takže stejný image po restartu i znovuvytvoření kontejneru naváže na uložené úpravy a nový image začne z obsahu, ze kterého vznikl.

**Proto se musí buildit z aktuálního `main`.** Administrace tam úpravy commituje. Nasazení image ze starší verze by na webu vrátilo starší obsah, i když v gitu nic nechybí.

## 4. Nasazení nové verze

Image se staví na vývojovém počítači a na server se přenáší jako archiv. Značka je prvních 12 znaků commitu, takže je vždy vidět, co běží. Příkazy jsou pro bash:

```bash
git pull --ff-only
TAG=$(git rev-parse --short=12 HEAD)

# Z commitu, ne z pracovní kopie: do image se nedostane nic rozdělaného.
git archive HEAD | docker build -t debatovani-web:$TAG -

docker save debatovani-web:$TAG | gzip > /tmp/web-$TAG.tar.gz
scp /tmp/web-$TAG.tar.gz oto04.vas-server.cz:

ssh -t oto04.vas-server.cz "sudo sh -c 'docker load -i /home/burgr/web-$TAG.tar.gz && /opt/debatovani-web/nasad-web.sh $TAG' && rm web-$TAG.tar.gz"
```

Úspěch skript ohlásí řádkem `Běží <značka>`. Když nová verze nenaběhne, vypíše konec logu, vrátí předchozí verzi a skončí chybou. Pak projít kontroly ze sekce 5.

**Návrat ke starší verzi**, která je na serveru ještě v Dockeru: `sudo /opt/debatovani-web/nasad-web.sh <značka>`. Úpravy obsahu uložené od jejího sestavení zůstanou v gitu, ale na webu budou až po novém buildu.

**Staré image** se samy nemažou a každý má zhruba 1 GB. Vypíše je `sudo docker images debatovani-web`; nechat aspoň běžící a předchozí verzi.

Když redakce mezi buildem a nasazením něco uloží, nový image o tom neví. Build a nasazení proto patří hned po sobě, ideálně mimo dobu, kdy se edituje.

Základ image je `node:24-bookworm-slim`, ne Alpine: `better-sqlite3` má hotové prebuilty pro glibc, na muslu by se musel kompilovat.

## 5. Co ověřit po nasazení

| Zkouška | Očekávané |
|---|---|
| `GET /` a `GET /aktuality/` | 200 |
| `GET /admin/index.html` | 200 (statický soubor, veřejný) |
| `GET /media/brand/logo.png` | 200 |
| `POST /api/tina/gql` bez relace | **401** |
| `GET /api/media/list` bez relace | **401** |
| `GET /2026/08/21/nabor-do-ntc-pro-sezonu-2026-27/` | **301** na `/aktuality/…` |
| přihlášení do `/admin` | naběhne bez nového přihlašování, `auth.sqlite` přežil |
| uložení stránky | změna je hned na webu a v repozitáři přibyl commit `obsah: úprava …` |

V logu kontejneru má být `[start] Index: …/index-main.sqlite (…)`. Varování o chybějícím indexu znamená, že `GITHUB_BRANCH` nesedí s větví, ze které se buildilo.

## 6. Co tahle podoba nasazení obětuje

**Pád Node procesu shodí celý web, ne jen administraci.** Obsahové stránky se vykreslují na vyžádání, takže žádné statické HTML, které by mohl servírovat nginx sám, není. Byla to vědomá výměna za okamžitou publikaci; ústupová cesta je v [docs/18](18-okamzita-publikace.md), sekci 5.

**Dva kontejnery nad stejnými daty krátce snesou, trvale ne.** Různé verze mají index každá ve své složce a sdílejí jen `auth.sqlite`, což SQLite v režimu WAL zvládne. Dva kontejnery téže verze by ale zapisovaly do stejného indexu a každý by měl vlastní cache.

## 7. Velikost image

Zhruba **1 GB**, z toho asi třetinu tvoří média z gitu (351 MB v 609 souborech). Číslo poroste s každým nahraným souborem a je to nejsilnější argument, který by jednou mohl vést k externímu úložišti ([06](06-doporucena-architektura.md), otázka 2).

`tinacms` je schválně v `devDependencies`: server z něj potřebuje jediný soubor, který se díky `vite.ssr.noExternal` otiskne do výstupu. Zpátky mezi běžné závislosti nepatří, image by narostl o 235 MB.

## 8. Zálohy

Obsah, média i kód jsou v gitu na GitHubu a index se z nich postaví při buildu. Mimo git je na serveru:

- **`data/auth.sqlite`**: když se ztratí, redakce se přihlásí znovu a účty vzniknou nanovo.
- **`.env`**: přihlašovací údaje se dají vystavit znovu, ale je to práce. Kopie patří do správce hesel.
- **konfigurace nginx a soubory pod `/files/` a `/wp-content/uploads/`**, které servíruje nginx. Z těchto adres vedou odkazy odjinud a v repozitáři být nemusí všechny.
