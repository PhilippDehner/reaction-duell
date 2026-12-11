import { useState } from 'react';
import { APP_NAME } from '../config';
import { isPC } from '../lib/device';
import { setSettings, useSettings, type PlayerCount } from '../lib/settings';
import { clearSession, loadSession, type SavedSession } from '../play/session';
import AppLogo from '../components/AppLogo';
import AppActions from '../components/AppActions';

export default function Home({
  onStart,
  onResume,
  onGames,
  onSettings,
}: {
  onStart: (players: PlayerCount) => void;
  onResume: (s: SavedSession) => void;
  onGames: () => void;
  onSettings: () => void;
}) {
  const settings = useSettings();
  const pc = isPC();
  const players: PlayerCount = pc ? 2 : settings.playerCount;
  const [saved, setSaved] = useState(loadSession);

  return (
    <main className="home">
      <header className="home-title">
        <AppLogo size={56} />
        <h1>{APP_NAME}</h1>
      </header>

      <section className="home-players">
        <h2>Spieler</h2>
        <div className="segmented big">
          {([2, 3, 4] as const).map((n) => (
            <button
              key={n}
              className={players === n ? 'active' : ''}
              disabled={pc && n > 2}
              aria-pressed={players === n}
              onClick={() => setSettings({ playerCount: n })}
            >
              {n}
            </button>
          ))}
        </div>
        {pc && <p className="muted small">Am PC wird mit der Tastatur gespielt – dafür ist Platz für genau 2 Spieler.</p>}
      </section>

      <button className="start-button" onClick={() => onStart(players)}>
        Start
      </button>

      <nav className="home-nav">
        <button onClick={onGames}>Spiele</button>
        <button onClick={onSettings}>Einstellungen</button>
      </nav>

      <AppActions />

      {saved && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="dialog stack">
            <h2>Spiel fortsetzen?</h2>
            <p>
              Ein Spiel mit {saved.players} Spielern wurde nicht beendet (Stand: {saved.scores.join(' : ')}).
            </p>
            <button className="primary" onClick={() => onResume(saved)}>
              Fortsetzen
            </button>
            <button
              onClick={() => {
                clearSession();
                setSaved(null);
              }}
            >
              Neues Spiel
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
