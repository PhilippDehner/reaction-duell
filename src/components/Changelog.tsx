import { useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '../config';
import { changesSince, type ChangelogEntry } from '../changelog';
import { hasKey, readJson, writeJson } from '../lib/storage';

const KEY = 'lastSeenVersion';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('de-DE');
}

export function ChangelogDialog({ entries, title, onClose }: { entries: ChangelogEntry[]; title: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="dialog stack changelog">
        <h2 id="changelog-title">{title}</h2>
        <div className="changelog-list">
        {entries.map((e) => (
          <section key={e.version}>
            <h3>
              Version {e.version} <span className="muted small">· {formatDate(e.date)}</span>
            </h3>
            <ul>
              {e.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>
        ))}
        </div>
        <button ref={closeRef} className="primary" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}

/** After an automatic update: shows what is new (nothing for new users). */
export default function WhatsNew() {
  const [entries, setEntries] = useState<ChangelogEntry[]>(() => {
    const isNewUser = !hasKey(KEY) && !hasKey('settings');
    const lastSeen = readJson<string>(KEY, APP_VERSION);
    if (isNewUser || lastSeen === APP_VERSION) {
      writeJson(KEY, APP_VERSION);
      return [];
    }
    return changesSince(lastSeen);
  });
  if (entries.length === 0) return null;
  return (
    <ChangelogDialog
      entries={entries}
      title="Neu im Spielereaktor"
      onClose={() => {
        writeJson(KEY, APP_VERSION);
        setEntries([]);
      }}
    />
  );
}
