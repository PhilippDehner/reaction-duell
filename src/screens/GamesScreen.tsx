import { useState } from 'react';
import { GAMES, gamesIn } from '../games/registry';
import { CATEGORIES, type GameDef } from '../games/types';
import { canVibrate, isPC } from '../lib/device';
import { DIFFICULTY_LABEL, gameSetting, setSettings, updateGames, useSettings, type Difficulty, type Settings } from '../lib/settings';
import Dialog from '../components/Dialog';
import Icon from '../components/Icon';

function unavailableReason(g: GameDef): string | null {
  if (g.needs !== 'vibration') return null;
  if (isPC()) return 'Am PC gibt es keine Vibration – dieses Spiel ist nur auf Handys und Tablets mit Vibration spielbar.';
  if (!canVibrate()) return 'Dieses Gerät oder dieser Browser unterstützt keine Vibration (z. B. iPhone/iPad). Das Spiel ist daher ausgeschaltet.';
  return null;
}

function DifficultyPicker({ value, onChange, mixed }: { value: Difficulty | null; onChange: (d: Difficulty) => void; mixed?: boolean }) {
  return (
    <div className="segmented small" role="group" aria-label="Schwierigkeit">
      {([1, 2, 3] as const).map((d) => (
        <button key={d} className={value === d ? 'active' : ''} aria-pressed={value === d} onClick={() => onChange(d)}>
          {DIFFICULTY_LABEL[d]}
        </button>
      ))}
      {mixed && value === null && <span className="muted small mixed">gemischt</span>}
    </div>
  );
}

/** The common difficulty of games, or null if it differs. */
function commonDifficulty(s: Settings, games: GameDef[]): Difficulty | null {
  const ds = new Set(games.filter((g) => !g.noDifficulty).map((g) => gameSetting(s, g.id).difficulty));
  return ds.size === 1 ? [...ds][0] : null;
}

export default function GamesScreen({ onBack }: { onBack: () => void }) {
  const s = useSettings();
  const [info, setInfo] = useState<{ title: string; text: string } | null>(null);
  const available = GAMES.filter((g) => !unavailableReason(g));
  const enabledIds = available.filter((g) => gameSetting(s, g.id).enabled).map((g) => g.id);

  const toggle = (ids: string[], enabled: boolean) => {
    if (!enabled && enabledIds.every((id) => ids.includes(id))) {
      setInfo({ title: 'Mindestens ein Spiel', text: 'Mindestens ein Spiel muss eingeschaltet bleiben.' });
      return;
    }
    setSettings((cur) => updateGames(cur, ids, { enabled }));
  };

  const all = GAMES;
  return (
    <main className="page">
      <header className="page-head">
        <button className="icon-button" onClick={onBack} aria-label="Zurück">
          <Icon name="arrow-left" size={24} />
        </button>
        <h1>Spiele</h1>
      </header>

      <section className="card stack">
        <div className="row-between">
          <strong>
            {enabledIds.length} von {available.length} Spielen aktiv
          </strong>
          <button className="small" disabled={enabledIds.length === available.length} onClick={() => toggle(available.map((g) => g.id), true)}>
            Alle einschalten
          </button>
        </div>
        <div className="row-between">
          <strong>Schwierigkeit für alle</strong>
          <DifficultyPicker value={commonDifficulty(s, all)} mixed onChange={(d) => setSettings((cur) => updateGames(cur, all.map((g) => g.id), { difficulty: d }))} />
        </div>
      </section>

      {CATEGORIES.map((c) => {
        const games = gamesIn(c.id);
        const ids = games.map((g) => g.id);
        const usable = games.filter((g) => available.includes(g));
        const on = usable.filter((g) => enabledIds.includes(g.id)).length;
        return (
          <section key={c.id} className="card">
            <div className="row-between category-head">
              <label className="check">
                <input
                  type="checkbox"
                  checked={on > 0 && on === usable.length}
                  disabled={!usable.length}
                  ref={(el) => {
                    // Some, but not all games of the category are on
                    if (el) el.indeterminate = on > 0 && on < usable.length;
                  }}
                  onChange={(e) => toggle(ids, e.target.checked)}
                />
                <h2>
                  {c.name}{' '}
                  <span className="muted small">
                    {on}/{usable.length}
                  </span>
                </h2>
              </label>
              <DifficultyPicker value={commonDifficulty(s, games)} mixed onChange={(d) => setSettings((cur) => updateGames(cur, ids, { difficulty: d }))} />
            </div>
            <ul className="game-list">
              {games.map((g) => {
                const gs = gameSetting(s, g.id);
                const reason = unavailableReason(g);
                return (
                  <li key={g.id} className={reason ? 'unavailable' : ''}>
                    <label className="check">
                      <input type="checkbox" aria-label={g.name} checked={gs.enabled && !reason} disabled={!!reason} onChange={(e) => toggle([g.id], e.target.checked)} />
                    </label>
                    <button className="link-button game-name" onClick={() => setInfo({ title: g.name, text: reason ?? g.rules })}>
                      {g.name}{'\u00a0'}<Icon name="information-outline" size={16} />
                    </button>
                    {g.noDifficulty ? (
                      <span className="muted small">ohne Stufen</span>
                    ) : (
                      <DifficultyPicker value={gs.difficulty} onChange={(d) => setSettings((cur) => updateGames(cur, [g.id], { difficulty: d }))} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {info && (
        <Dialog title={info.title} onClose={() => setInfo(null)}>
            <p>{info.text}</p>
            <button className="primary" onClick={() => setInfo(null)}>
              OK
            </button>
        </Dialog>
      )}
    </main>
  );
}
