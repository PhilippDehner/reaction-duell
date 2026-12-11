/**
 * User-facing release notes (German, shown in the app). Newest version first.
 * Add an entry for every release with new features.
 */
export interface ChangelogEntry {
  version: string;
  date: string;
  changes: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.2.0',
    date: '2026-12-11',
    changes: [
      'App teilen direkt von der Startseite.',
      'Hinweis, wie sich der Spielereaktor als App installieren lässt (nur im Browser, nicht in der installierten App).',
      'Die Lösungsmeldung verdeckt das Spielfeld nicht mehr.',
      '3 Spieler, diagonale Ansicht: auf dem Handy deutlich größere Spielfelder, der Pause-Button sitzt dafür am Rand.',
      'Release Notes sind scrollbar, der Schließen-Button bleibt immer sichtbar.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-11',
    changes: [
      'Testmodus (in den Einstellungen): jedes Spiel einzeln ausprobieren, mit wählbarer Spielerzahl und Schwierigkeit, vor- und zurückblättern im Pause-Menü.',
      'Größerer Pause-Button.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-04',
    changes: [
      'Erste Version: 35 Tippspiele und 5 Auswahlspiele für 2 bis 4 Spieler an einem Gerät.',
      'Layouts für 3 und 4 Spieler in zwei Varianten, am PC 2 Spieler mit Tastatur.',
      'Spiele einzeln oder nach Kategorien ein- und ausschalten, Schwierigkeit pro Spiel, Kategorie oder für alle.',
      'Pause mit Testlauf, Spiel überspringen und Regeln; ein unterbrochenes Spiel lässt sich fortsetzen.',
    ],
  },
];

/** Compares two "x.y.z" versions: negative if a < b, 0 if equal, positive if a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Entries newer than `lastSeen`, at most 3. */
export function changesSince(lastSeen: string): ChangelogEntry[] {
  return CHANGELOG.filter((e) => compareVersions(e.version, lastSeen) > 0).slice(0, 3);
}
