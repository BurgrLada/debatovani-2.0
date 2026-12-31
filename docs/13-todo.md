# Co zbývá dodělat

_Web běží na https://debatovani.cz, spuštění už nic neblokuje. Stav k 31. 12. 2026. Čísla bodů zůstávají, odkazují na ně jiné dokumenty._

## A. Provoz

### 1. Provozní skripty mimo repozitář
`nasad-web.sh`, `hlidej-web.sh`, `docker-compose.yml` a konfigurace nginx leží
jen na serveru ([17-nasazeni.md](17-nasazeni.md)). Kdyby se server ztratil, bylo
by je potřeba napsat znovu; stojí za to mít v repozitáři kopii bez `.env`.

### 2. Smazat testovací verzi v Coolify
Je zastavená od 31. 12. 2026. Pokud nebude chybět, v polovině ledna 2027 ji
smazat i s volume.

### 3. Commity médií
Každý nahraný soubor je vlastní commit. Nasazení to nespouští, takže to jen
plní historii. Kdyby to začalo vadit, řešením je dávkovat nahrávání přes Git
Trees API.

## B. Obsah k doplnění

### 6. Debatní kluby
V `src/content/club/cs/` jsou 4 vzorové záznamy. Reálná data existují jen
v Google My Maps — export KML a doplnit (44 klubů podle homepage). Viz
[04-otazky.md](04-otazky.md), otázka 13.

Mapa už body **vykresluje z dat** (postup v [12-implementace.md](12-implementace.md),
sekce 7), takže jde jen o doplnění záznamů. Klub bez zeměpisných souřadnic se
na mapě neobjeví. Až budou kluby kompletní, dá se na
`/kontakt/mapa-debatnich-klubu/` vypnout vložená Google My Maps a nechat
vlastní mapu.

### 7. Projekty jako kolekce
Kolekce `project` je hotová, ale 12 projektů zatím zůstalo jako běžné stránky
pod `/projekty/`. Převod dá strukturovaná data (donor, období, stav), což je
užitečné pro povinnou publicitu grantů.

### 8. Stránky převedené jako jeden textový blok
27 stránek nebylo v Elementoru — migrace z nich udělala jeden textový blok.
Obsah je celý, ale struktura chybí. Rozdělit do bloků se vyplatí u těch
navštěvovanějších: `historie`, `podporte-nas`, `projekty`, `cile-programu`,
`infoweb-pro-rozhodci`, `rozhodci`.

### 9. Chybějící obrázky
8 obrázků je i na dnešním WordPressu smazaných (HTTP 404) a v migrovaném obsahu
zůstávají odkazy na původní adresy. Buď dohledat originály, nebo odkazy
z článků odstranit:

```
2021/01/DruhyturnajENG2020, 2021/01/Skolenirozhodcich_2021,
2021/01/Tretiturnaj2021-1, 2021/03/finale_2021, 2021/05/OSF_bar-1,
2021/05/webinar_23, 2021/07/kalendar-pridat, 2021/08/nadace-posty@2x
```

### 10. Vlastní HTML k projití
Stránka `mapa-debatnich-klubu` měla vlastní HTML/JS z Elementoru; mapa už je
převedená na blok `Mapa debatních klubů`. U ostatních stránek zkontrolovat, jestli
někde nezůstal blok „Vlastní HTML“ se skriptem, který se dá nahradit blokem.

## C. Otevřená rozhodnutí

### 11. Rozsah anglické verze
Infrastruktura je hotová: routing `/en/`, přepínač vlaječkou v hlavičce,
anglická navigace a patička, přeložené popisky rozhraní (`src/lib/i18n.ts`)
a anglická úvodní stránka. Stejně jako na dnešním webu je ale anglicky jen
úvodní stránka.

Zbývá rozhodnout rozsah ([04-otazky.md](04-otazky.md), otázka 8): které další
stránky přeložit. Přidání je levné — nový soubor v `src/content/page/en/`
a routa ho sama zveřejní. Otevřené je taky, co s 34 články
v rubrice Debate League: dnes leží v české kolekci a ve výpisu `/aktuality/`
se míchají s českými.

### 12. Přístupnost palety
Zadání bylo rekonstruovat vzhled 1:1, takže web převzal i dnešní kontrastní
problémy — limetka má na bílé kontrast 1,55 : 1, modrá 2,44 : 1, oranžová
2,51 : 1. WCAG AA vyžaduje 4,5 : 1.

[11-design-tokeny.md](11-design-tokeny.md), sekce 2 obsahuje hotové ztmavené
varianty. Přepnutí je změna palety v `src/styles/tokens.css` — komponenty se
nesahají. **Doporučuji to udělat**, je to jedna z mála věcí, kde se dnešní stav
dá zlepšit bez přepisování obsahu.

### 13. Anglické popisky nad rámec rozhraní
`src/lib/i18n.ts` překládá popisky, které nejsou obsahem (tlačítka výpisů,
stránkování, hlášky formuláře). Texty spravované v CMS — názvy stránek,
bloky, aktuality — se překládají obsahem, ne kódem. Až přibudou další anglické
stránky, je potřeba projít i navigaci v `src/content/global/en/global.json`:
teď odkazuje na české stránky, protože anglické zatím neexistují.

### 14. Tailwind play CDN na portálu
`src/pages/portal/index.astro` používá `cdn.tailwindcss.com`, protože byl
přenesený 1:1 a jeho třídy jsou psané proti Tailwindu 3. Play CDN není určené
pro produkci. Až se portál bude upravovat, převést třídy na projektový Tailwind
— pozor na rozdíly v3 → v4, hlavně `rounded` a `shadow`.

### 15. Analytika a cookie lišta
Migrace nepřenesla Google Tag Manager. Písma jsou self-hosted, takže web zatím
neposílá nic ven a cookie lištu nepotřebuje. Pokud má GA4 zůstat, přibude
i lišta ([04-otazky.md](04-otazky.md), otázka 22).

### 16. Osud dalších subdomén
`elearning.debatovani.cz` vrací HTTP 410 a z navigace už na něj odkaz nevede.
`pds.debatovani.cz` funguje a v menu je. Ani jedno není součástí tohoto repozitáře
([04-otazky.md](04-otazky.md), otázky 7 a 9).

## D. Hotovo (pro přehled)

- nasazení na produkci a přepnutí domény
- formuláře: odesílají e-mail přes `/api/formular/<klíč>`, příjemce určuje server
  (`src/lib/forms.ts`)
- newsletter napojený na Ecomail přes `/api/newsletter`
- přihlašování účtem Google Workspace, zápis obsahu i médií do gitu
- rubriky jako kolekce s výběrem a hledáním v administraci
- přenos obsahu z WordPressu k prosinci 2026
- 22 bloků pokrývajících celý dnešní web
- anglická verze: routing, přepínač vlaječkou, přeložené rozhraní a úvodní stránka
- 377 aktualit (368 českých, 9 anglických) včetně médií a přesměrování ze starých URL
- 67 stránek
- kolekce `person` (10 osob), `partner` (8), `club` (4 vzorky)
- homepage zrekonstruovaná ručně jako referenční stránka
- Portál debatování přenesený 1:1 i s vlastním JS
- napojení na `debata21` API (nejbližší akce v hero i samostatný blok)
- design tokeny odvozené z dnešního webu, plošně přebarvitelné
- self-hosted písma místo 54 variant z Google Fonts
- karusel log partnerů bez knihovny (CSS animace, pauza při najetí i při
  zaměření z klávesnice, respektuje `prefers-reduced-motion`)
- nadpisy sekcí nastavitelné z editoru (barva, velikost, zarovnání) — dnešní
  web je má v každé sekci jinak; migrace přenáší vzhled nadpisu z Elementor
  CSS, takže se netrefuje jen podle výchozí hodnoty
- vlastní jednotná sada ikon pro sekci „Proč debatovat?“ místo mixu Font Awesome
  glyfů a exportů ze Serifu
