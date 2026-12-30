#!/bin/sh
# Start kontejneru: připravit obsah na volume a spustit Node proces.
#
#   $DATA_DIR/auth.sqlite       účty a relace, schéma si doplní better-auth sám
#   $DATA_DIR/obsah/<verze>/    index obsahu a média nahraná z administrace
#
# Verze je otisk indexu z buildu. Stejný image tak po znovuvytvoření kontejneru
# naváže na uložené úpravy, nový image začne z vlastního obsahu. Proto se musí
# buildit z aktuálního `main`, kam administrace úpravy commituje.
set -e

: "${DATA_DIR:=/data}"
: "${GITHUB_BRANCH:=main}"

OBSAH="$DATA_DIR/obsah/$(cat verze-obsahu)"
SOUBOR="index-${GITHUB_BRANCH}.sqlite"
mkdir -p "$OBSAH"

if [ ! -f "$OBSAH/$SOUBOR" ] && [ -f "index/$SOUBOR" ]; then
	cp "index/$SOUBOR" "$OBSAH/$SOUBOR.novy"
	mv "$OBSAH/$SOUBOR.novy" "$OBSAH/$SOUBOR"
fi

if [ -d "$OBSAH/media" ]; then
	cp -R "$OBSAH/media/." dist/client/media/
fi

if [ -f "$OBSAH/$SOUBOR" ]; then
	echo "[start] Index: $OBSAH/$SOUBOR ($(du -h "$OBSAH/$SOUBOR" | cut -f1))"
else
	echo "[start] VAROVÁNÍ: chybí $SOUBOR, administrace nebude mít obsah."
	echo "[start] Buildil se image s jinou větví, než je GITHUB_BRANCH=$GITHUB_BRANCH?"
fi

export INDEX_DIR="$OBSAH"
exec node dist/server/entry.mjs
