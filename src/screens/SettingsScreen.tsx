import { useState } from 'react';
import { APP_VERSION } from '../config';
import { CHANGELOG } from '../changelog';
import { ChangelogDialog } from '../components/Changelog';
import Dialog from '../components/Dialog';
import Icon from '../components/Icon';
import { canVibrate } from '../lib/device';
import { clearSeen } from '../lib/seen';
import { resetSettings, setSettings, useSettings, type Tempo } from '../lib/settings';

function Choice<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} className={value === v ? 'active' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export default function SettingsScreen({ onBack, onTest }: { onBack: () => void; onTest: () => void }) {
  const s = useSettings();
  const [dialog, setDialog] = useState<'reset' | 'notes' | 'seen' | null>(null);
  const vib = canVibrate();

  return (
    <main className="page">
      <header className="page-head">
        <button className="icon-button" onClick={onBack} aria-label="Zurück">
          <Icon name="arrow-left" size={24} />
        </button>
        <h1>Einstellungen</h1>
      </header>

      <section className="card stack">
        <div className="setting">
          <span>Siegpunkte</span>
          <div className="stepper">
            <button aria-label="Weniger Siegpunkte" disabled={s.target <= 1} onClick={() => setSettings({ target: Math.max(1, s.target - 1) })}>
              −
            </button>
            <strong>{s.target}</strong>
            <button aria-label="Mehr Siegpunkte" disabled={s.target >= 50} onClick={() => setSettings({ target: Math.min(50, s.target + 1) })}>
              +
            </button>
          </div>
        </div>
        <div className="setting">
          <span>Tempo</span>
          <Choice<Tempo>
            label="Tempo"
            value={s.tempo}
            onChange={(tempo) => setSettings({ tempo })}
            options={[
              ['slow', 'langsam'],
              ['normal', 'normal'],
              ['fast', 'schnell'],
            ]}
          />
        </div>
        <p className="muted small">Zeit pro Kombination: langsam 4 s, normal 3 s, schnell 2 s (unabhängig von der Schwierigkeit).</p>
        <div className="setting">
          <span>Spiel-Erklärung (höchstens)</span>
          <Choice label="Dauer der Spiel-Erklärung" value={s.introSeconds} onChange={(introSeconds) => setSettings({ introSeconds })} options={[3, 5, 6, 8, 10, 15].map((n) => [n, `${n} s`])} />
        </div>
        <p className="muted small">Sind alle Spieler bereit, geht es sofort los.</p>
        <div className="setting">
          <span>Lösungsanzeige</span>
          <Choice label="Dauer der Lösungsanzeige" value={s.solutionSeconds} onChange={(solutionSeconds) => setSettings({ solutionSeconds })} options={[1, 2, 3, 4].map((n) => [n, `${n} s`])} />
        </div>
      </section>

      <section className="card stack">
        <label className="setting check">
          <span>Rückmeldeton</span>
          <input type="checkbox" checked={s.feedbackSound} onChange={(e) => setSettings({ feedbackSound: e.target.checked })} />
        </label>
        <p className="muted small">Kurzer Ton bei richtig/falsch. Spielgeräusche (Tierlaut, Morse) laufen immer.</p>
        <label className={`setting check ${vib ? '' : 'unavailable'}`}>
          <span>Vibration</span>
          <input type="checkbox" checked={s.vibration && vib} disabled={!vib} onChange={(e) => setSettings({ vibration: e.target.checked })} />
        </label>
        {!vib && <p className="muted small">Dieses Gerät unterstützt keine Vibration.</p>}
      </section>

      <section className="card stack">
        <button onClick={() => setDialog('seen')}>Gezeigte Inhalte vergessen</button>
        <p className="muted small">Die App merkt sich zuletzt Gezeigtes (Wörter, Länder, …) und vermeidet Wiederholungen.</p>
        <button className="danger" onClick={() => setDialog('reset')}>
          Alles auf Standard zurücksetzen
        </button>
      </section>

      <section className="card stack">
        <button onClick={onTest}>Testmodus</button>
        <p className="muted small">Einzelne Spiele ausprobieren, ohne die Einstellungen zu verändern.</p>
      </section>

      <section className="card row-between">
        <span>Version {APP_VERSION}</span>
        <button onClick={() => setDialog('notes')}>Release Notes</button>
      </section>

      {dialog === 'notes' && <ChangelogDialog entries={CHANGELOG} title="Release Notes" onClose={() => setDialog(null)} />}
      {(dialog === 'reset' || dialog === 'seen') && (
        <Dialog title={dialog === 'reset' ? 'Alles zurücksetzen?' : 'Gezeigte Inhalte vergessen?'} onClose={() => setDialog(null)}>
            <p>
              {dialog === 'reset'
                ? 'Alle Einstellungen und die Spieleauswahl werden auf Standard gesetzt.'
                : 'Danach können auch kürzlich gezeigte Inhalte wieder vorkommen.'}
            </p>
            <button
              className="danger"
              onClick={() => {
                if (dialog === 'reset') resetSettings();
                else clearSeen();
                setDialog(null);
              }}
            >
              {dialog === 'reset' ? 'Zurücksetzen' : 'Vergessen'}
            </button>
            <button onClick={() => setDialog(null)}>Abbrechen</button>
        </Dialog>
      )}
    </main>
  );
}
