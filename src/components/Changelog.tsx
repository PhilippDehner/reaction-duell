import { useState } from 'react';
import { APP_VERSION } from '../config';
import { changesSince, type ChangelogEntry } from '../changelog';
import { hasKey, readJson, writeJson } from '../lib/storage';
import Dialog from './Dialog';

const KEY = 'lastSeenVersion';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('de-DE');
}

export function ChangelogDialog({ entries, title, onClose }: { entries: ChangelogEntry[]; title: string; onClose: () => void }) {
  return (
    <Dialog title={title} className="changelog" onClose={onClose}>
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
        <button className="primary" onClick={onClose}>
          Schließen
        </button>
    </Dialog>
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
