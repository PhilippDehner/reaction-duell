import { useEffect, useState } from 'react';
import Home from './screens/Home';
import GamesScreen from './screens/GamesScreen';
import SettingsScreen from './screens/SettingsScreen';
import Play from './play/Play';
import WhatsNew from './components/Changelog';
import { lockPortrait } from './lib/device';
import { unlockAudio } from './lib/audio';
import type { PlayerCount } from './lib/settings';
import type { SavedSession } from './play/session';

type Screen =
  | { name: 'home' }
  | { name: 'games' }
  | { name: 'settings' }
  | { name: 'play'; players: PlayerCount; resume?: SavedSession; id: number };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    lockPortrait();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }, []);

  const home = () => setScreen({ name: 'home' });

  return (
    <>
      {screen.name === 'home' && (
        <Home
          onStart={(players) => setScreen({ name: 'play', players, id: Date.now() })}
          onResume={(resume) => setScreen({ name: 'play', players: resume.players, resume, id: Date.now() })}
          onGames={() => setScreen({ name: 'games' })}
          onSettings={() => setScreen({ name: 'settings' })}
        />
      )}
      {screen.name === 'games' && <GamesScreen onBack={home} />}
      {screen.name === 'settings' && <SettingsScreen onBack={home} />}
      {screen.name === 'play' && <Play key={screen.id} players={screen.players} resume={screen.resume} onExit={home} />}
      {screen.name !== 'play' && <WhatsNew />}
    </>
  );
}
