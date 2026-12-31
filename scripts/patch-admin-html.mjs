/**
 * Přebarvení hlavičky administrace na značku asociace a oprava seznamu dokumentů.
 *
 * `public/admin/index.html` generuje `tinacms build`/`tinacms dev` a Tina do
 * něj dává svůj titulek („TinaCMS“) a svoje lamí logo. Konfigurací se to
 * nastavit nedá — v `defineConfig` na to není pole a soubor se navíc při
 * každém buildu přepíše, takže ruční úprava by nevydržela. Proto se hlavička
 * po vygenerování přepíše tímhle skriptem; v `package.json` běží mezi
 * `tinacms build` a `astro build` (`-c "node scripts/… && astro build"`),
 * tedy dřív, než Astro obsah `public/` zkopíruje do `dist/client`.
 *
 * Titulek je schválně fixní. Tina uvnitř administrace `document.title`
 * nepřepisuje, takže záložka zůstane takhle pojmenovaná po celou dobu editace.
 */
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../public/admin/index.html', import.meta.url);
const TITLE = 'Administrace – Asociace debatních klubů';

/** Značka, aby opakované spuštění nenaskládalo ikony podruhé. */
const MARK = '<!-- branding: patch-admin-html.mjs -->';

const ICONS = `<link rel="icon" href="/media/brand/favicon-32.png" sizes="32x32" />
    <link rel="icon" href="/media/brand/favicon-192.png" sizes="192x192" />
    <link rel="apple-touch-icon" href="/media/brand/favicon-192.png" />`;

/**
 * Tina nechává tabulku dokumentů roztáhnout podle nejdelšího názvu, takže menu
 * řádku (⋮ se smazáním) skončí za okrajem. Sloupce se počítají od konce,
 * protože bez titulku má tabulka o jeden méně. `td.w-0` je buňka s menu.
 */
const LIST_FIX = `${MARK}
    <style>
      table:has(td.w-0) { table-layout: fixed; min-width: 480px; }
      table:has(td.w-0) th:nth-last-child(4):not(:first-child) { width: 28%; }
      table:has(td.w-0) th:nth-last-child(3) { width: 90px; }
      table:has(td.w-0) th:nth-last-child(2) { width: 100px; }
      table:has(td.w-0) th:last-child { width: 56px; }
      table:has(td.w-0) td a > span { min-width: 0; }
      table:has(td.w-0) td a > span > span { overflow: hidden; text-overflow: ellipsis; }
      table:has(td.w-0) :is(td.w-0, th:last-child) { position: sticky; right: 0; background: inherit; }
      table:has(td.w-0) tbody tr { background-color: #fff; }
      table:has(td.w-0) tbody tr:hover { background-color: #fafafc; }
      table:has(td.w-0) th:last-child { background-color: #edecf3; }

      @media (max-width: 900px) {
        table:has(td.w-0) th:nth-last-child(4):not(:first-child),
        table:has(td.w-0) th:is(:nth-last-child(2), :nth-last-child(3)),
        table:has(td.w-0) tr:has(td.w-0) td:not(:first-child, :last-child),
        table:has(td.w-0) td[colspan="4"] { display: none; }
        /* Jako blok buňka nedrží colspan, který by skryté sloupce vrátil zpátky. */
        table:has(td.w-0) :is([colspan="2"], [colspan="5"]) { display: block; }
      }
    </style>
    <script>
      document.addEventListener('mouseover', (event) => {
        const text = event.target.closest?.('td span');
        for (let el = text; el && el.tagName === 'SPAN'; el = el.parentElement) {
          if (getComputedStyle(el).textOverflow !== 'ellipsis') continue;
          if (el.scrollWidth > el.clientWidth) el.title = el.textContent;
          else el.removeAttribute('title');
          break;
        }
      });
    </script>`;

let html;
try {
	html = await readFile(FILE, 'utf8');
} catch (e) {
	if (e.code === 'ENOENT') {
		// Administrace se ještě negenerovala. Není důvod kvůli tomu shodit build
		// webu — jen ať je v logu vidět, proč zůstala Tinina hlavička.
		console.warn('[admin] public/admin/index.html neexistuje, hlavička se nepřepisuje.');
		process.exit(0);
	}
	throw e;
}

if (html.includes(MARK)) {
	process.exit(0);
}

const before = html;

html = html
	.replace(/<html lang="en">/, '<html lang="cs">')
	.replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`)
	.replace(/<link rel="icon"[^>]*>/, ICONS);

if (html === before) {
	// Tina si přestavěla hlavičku jinak, než tenhle skript čeká. Radši spadnout
	// než tiše nasadit administraci s cizím logem.
	console.error('[admin] V public/admin/index.html se nenašlo, co přepsat — zkontrolujte skript po aktualizaci Tiny.');
	process.exit(1);
}

if (!html.includes('</head>')) {
	console.error('[admin] V public/admin/index.html chybí </head>, oprava seznamu dokumentů nemá kam přijít.');
	process.exit(1);
}

html = html.replace('</head>', () => `${LIST_FIX}\n  </head>`);

await writeFile(FILE, html);
console.log(`[admin] Hlavička administrace přepsána na „${TITLE}“.`);
