import { useEffect, useState } from 'react';
import Home from './screens/Home';
import GamesScreen from './screens/GamesScreen';
import SettingsScreen from './screens/SettingsScreen';
import TestScreen, { type TestChoice } from './screens/TestScreen';
import Play, { type TestOptions } from './play/Play';
import WhatsNew from './components/Changelog';
import { lockPortrait } from './lib/device';
import { unlockAudio } from './lib/audio';
import { getSettings, type PlayerCount } from './lib/settings';
import type { SavedSession } from './play/session';
import { APP_BACK_EVENT, closeTopDialog, useBackNavigation } from './lib/backNav';

type Screen =
  | { name: 'home' }
  | { name: 'games' }
  | { name: 'settings' }
  | { name: 'test' }
  | { name: 'play'; players: PlayerCount; resume?: SavedSession; test?: TestOptions; id: number };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  // Kept here so the choice survives leaving a test game; never written to the settings
  const [testChoice, setTestChoice] = useState<TestChoice>(() => ({ players: getSettings().playerCount, difficulty: 2 }));

  useEffect(() => {
    lockPortrait();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }, []);

  const home = () => setScreen({ name: 'home' });

  // System back button: closes an open dialog, otherwise one level up; in a game it is handled by the game (pause menu)
  const keepScreen = useBackNavigation(screen.name === 'home', () => {
    if (closeTopDialog()) keepScreen();
    else if (screen.name === 'test') setScreen({ name: 'settings' });
    else if (screen.name === 'play') {
      keepScreen();
      window.dispatchEvent(new Event(APP_BACK_EVENT));
    } else home();
  });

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
      {screen.name === 'settings' && <SettingsScreen onBack={home} onTest={() => setScreen({ name: 'test' })} />}
      {screen.name === 'test' && (
        <TestScreen
          choice={testChoice}
          onChoice={setTestChoice}
          onStart={(players, test) => setScreen({ name: 'play', players, test, id: Date.now() })}
          onBack={() => setScreen({ name: 'settings' })}
        />
      )}
      {screen.name === 'play' && (
        <Play
          key={screen.id}
          players={screen.players}
          resume={screen.resume}
          test={screen.test}
          onExit={screen.test ? () => setScreen({ name: 'test' }) : home}
        />
      )}
      {screen.name !== 'play' && <WhatsNew />}
    </>
  );
}
