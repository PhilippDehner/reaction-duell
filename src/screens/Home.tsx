import { useState } from 'react';
import { APP_NAME } from '../config';
import { isPC } from '../lib/device';
import { gameSetting, setSettings, useSettings, type PlayerCount } from '../lib/settings';
import { availableGames } from '../play/Play';
import { loadSession, type SavedSession } from '../play/session';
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
  const [stored] = useState(loadSession);
  // A PC has room for 2 players only
  const saved = stored && (!pc || stored.players === 2) ? stored : null;
  const available = availableGames(pc);
  const active = available.filter((g) => gameSetting(settings, g.id).enabled).length || available.length;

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

      <div className="stack">
        {saved && (
          <button className="resume-button" onClick={() => onResume(saved)}>
            <strong>Spiel fortsetzen</strong>
            <span className="small">
              {saved.players} Spieler · Stand {saved.scores.join(' : ')}
            </span>
          </button>
        )}
        <button className="start-button" onClick={() => onStart(players)}>
          {saved ? 'Neues Spiel' : 'Start'}
        </button>
      </div>

      <nav className="home-nav">
        <button onClick={onGames}>
          Spiele
          <span className="muted small">
            {active} von {available.length} aktiv
          </span>
        </button>
        <button onClick={onSettings}>
          Einstellungen
          <span className="muted small">bis {settings.target} {settings.target === 1 ? 'Punkt' : 'Punkte'}</span>
        </button>
      </nav>

      <AppActions />
    </main>
  );
}
