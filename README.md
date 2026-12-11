# Spielereaktor

PWA mit Reaktionsspielen für 2 bis 4 Spieler an einem Gerät (Handy oder Tablet, flach auf dem Tisch). Am PC spielen 2 Spieler mit der Tastatur.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # automatisierte Tests (Vitest)
npm run typecheck
npm run build      # Produktions-Build nach dist/
```

Deployment: GitHub Actions baut und testet bei jedem Push; vom Branch `main` wird nach GitHub Pages veröffentlicht (`.github/workflows/ci.yml`).

Reproduzierbarer Zufall für Tests: `?seed=123` an die URL anhängen.

## Aufbau

- `src/games/` – alle Spiele (`registry.ts` listet sie), gemeinsame Typen in `types.ts`
- `src/play/` – Spielablauf: Layouts, Spielarten (Tippen, Auswahl, Timing, Schnelltippen), Punkte- und Wechsellogik (`engine.ts`)
- `src/screens/` – Startseite, Spieleliste, Einstellungen
- `src/data/` – Länder, Wortlisten, Bildbegriffe, Symbole
- `src/music/` – Notendarstellung (VexFlow, klassische Bravura-Schrift) und Musiktheorie
- `src/changelog.ts` – Release Notes (bei jeder Version mit neuen Funktionen ergänzen)

## Skripte

- `node scripts/extract-icons.mjs` – sammelt die verwendeten Material Design Icons nach `src/data/icons.gen.ts` (nach dem Hinzufügen neuer Icons ausführen)
- `node scripts/copy-flags.mjs` – kopiert die benötigten Flaggen nach `public/flags`
- `node scripts/render-icons.mjs` – erzeugt die PNG-App-Icons aus `public/icon.svg` (braucht Playwright)

## Lizenzen der Inhalte

- Flaggen: [flag-icons](https://github.com/lipis/flag-icons), MIT
- Bilder und Symbole: [Material Design Icons](https://pictogrammers.com), Apache 2.0
- Notensatz: [VexFlow](https://github.com/0xfe/vexflow), MIT, mit der Notenschrift Bravura (SIL Open Font License)
- Tierlaute: Aufnahmen von Wikimedia Commons (gemeinfrei, CC0, CC BY, CC BY-SA), Quellen und Lizenzen in `public/sounds/animals/SOURCES.md`
- Morse- und Rückmeldetöne: werden per Web Audio synthetisiert
- Länder- und Wortdaten: selbst erstellt, fest eingebaut (Einwohner/Fläche Stand ca. 2023/24)
