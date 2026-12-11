import { GAMES, gamesIn } from '../games/registry';
import { CATEGORIES } from '../games/types';
import Icon from '../components/Icon';
import { canVibrate, isPC } from '../lib/device';
import { DIFFICULTY_LABEL, type Difficulty, type PlayerCount } from '../lib/settings';
import type { TestOptions } from '../play/Play';

export interface TestChoice {
  players: PlayerCount;
  difficulty: Difficulty;
}

/** Games that can run on this device (vibration games need a phone with vibration). */
export function testableIds(): string[] {
  const vib = canVibrate() && !isPC();
  return GAMES.filter((g) => g.needs !== 'vibration' || vib).map((g) => g.id);
}

/** Test mode: pick any single game to try it, independent of the game settings. */
export default function TestScreen({
  choice,
  onChoice,
  onStart,
  onBack,
}: {
  choice: TestChoice;
  onChoice: (c: TestChoice) => void;
  onStart: (players: PlayerCount, test: TestOptions) => void;
  onBack: () => void;
}) {
  const pc = isPC();
  const players: PlayerCount = pc ? 2 : choice.players;
  const ids = testableIds();

  return (
    <main className="page">
      <header className="page-head">
        <button className="icon-button" onClick={onBack} aria-label="Zurück">
          <Icon name="arrow-left" size={24} />
        </button>
        <h1>Testmodus</h1>
      </header>

      <section className="card stack">
        <p className="muted small">
          Spiele einzeln ausprobieren – ohne Sieg und ohne automatischen Spielwechsel. Im Pause-Menü geht es zum vorherigen oder nächsten Spiel
          {pc ? ' (am PC auch mit den Pfeiltasten)' : ''}. Die Spieleinstellungen bleiben unverändert.
        </p>
        <div className="setting">
          <span>Spieler</span>
          <div className="segmented" role="group" aria-label="Spieler">
            {([2, 3, 4] as const).map((n) => (
              <button key={n} className={players === n ? 'active' : ''} aria-pressed={players === n} disabled={pc && n > 2} onClick={() => onChoice({ ...choice, players: n })}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <span>Schwierigkeit</span>
          <div className="segmented" role="group" aria-label="Schwierigkeit">
            {([1, 2, 3] as const).map((d) => (
              <button key={d} className={choice.difficulty === d ? 'active' : ''} aria-pressed={choice.difficulty === d} onClick={() => onChoice({ ...choice, difficulty: d })}>
                {DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {CATEGORIES.map((c) => (
        <section key={c.id} className="card">
          <h2>{c.name}</h2>
          <ul className="game-list test-list">
            {gamesIn(c.id).map((g) => {
              const index = ids.indexOf(g.id);
              return (
                <li key={g.id} className={index < 0 ? 'unavailable' : ''}>
                  <button className="link-button game-name" disabled={index < 0} onClick={() => onStart(players, { ids, start: index, difficulty: choice.difficulty })}>
                    <span>{g.name}</span>
                    {index < 0 ? <span className="muted small">nicht verfügbar</span> : <Icon name="play" size={20} />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
