import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from '../config';
import { isPC } from '../lib/device';
import { isIOS, promptInstall, shareApp, useInstallState } from '../lib/pwa';
import { readJson, writeJson } from '../lib/storage';
import Icon from './Icon';

const HINT_KEY = 'installHintDismissed';

/** Share button and install hint on the home screen. */
export default function AppActions() {
  const install = useInstallState();
  const [hintDismissed, setHintDismissed] = useState(() => readJson<boolean>(HINT_KEY, false));
  const [showHowTo, setShowHowTo] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const onShare = async () => {
    const r = await shareApp();
    if (r === 'copied') setToast('Link kopiert');
    else if (r === 'failed') setToast('Teilen nicht möglich');
  };

  const onInstall = async () => {
    if (install.canPrompt) await promptInstall();
    else setShowHowTo(true);
  };

  const dismissHint = () => {
    writeJson(HINT_KEY, true);
    setHintDismissed(true);
  };

  const showInstall = !install.standalone;

  return (
    <>
      {showInstall && install.justInstalled && (
        <p className="install-hint small">Installiert! Du findest {APP_NAME} jetzt auf deinem Startbildschirm.</p>
      )}
      {showInstall && !install.justInstalled && !hintDismissed && (
        <div className="install-hint">
          <Icon name="cellphone-arrow-down" size={24} />
          <div className="install-hint-text small">
            <strong>Als App installieren</strong>
            <br />
            <span className="muted">Vollbild und offline</span>
          </div>
          <button className="small primary" onClick={onInstall}>
            {install.canPrompt ? 'Installieren' : "So geht's"}
          </button>
          <button className="icon-button" aria-label="Hinweis ausblenden" onClick={dismissHint}>
            <Icon name="close" size={20} />
          </button>
        </div>
      )}

      <div className="home-actions">
        <button className="link-button" onClick={onShare}>
          <Icon name="share-variant" /> App teilen
        </button>
        {showInstall && !install.justInstalled && hintDismissed && (
          <button className="link-button" onClick={onInstall}>
            <Icon name="cellphone-arrow-down" /> App installieren
          </button>
        )}
      </div>

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {showHowTo && <InstallHowTo onClose={() => setShowHowTo(false)} />}
    </>
  );
}

function InstallHowTo({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  const ios = isIOS();
  const pc = isPC();
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="dialog stack">
        <h2 id="install-title">App installieren</h2>
        {ios ? (
          <ol className="howto">
            <li>
              Unten (iPhone) bzw. oben (iPad) auf <Icon name="export-variant" /> <strong>Teilen</strong> tippen.
            </li>
            <li>
              <strong>Zum Home-Bildschirm</strong> wählen.
            </li>
            <li>
              Mit <strong>Hinzufügen</strong> bestätigen.
            </li>
          </ol>
        ) : pc ? (
          <ol className="howto">
            <li>
              <strong>Chrome/Edge:</strong> in der Adressleiste auf das Installieren-Symbol klicken oder im Menü{' '}
              <strong>App installieren</strong> wählen.
            </li>
            <li>
              <strong>Safari (Mac):</strong> Ablage → <strong>Zum Dock hinzufügen</strong>.
            </li>
            <li>Firefox kann Web-Apps am PC nicht installieren.</li>
          </ol>
        ) : (
          <ol className="howto">
            <li>
              Das Browser-Menü öffnen (<Icon name="dots-vertical" />
              ).
            </li>
            <li>
              <strong>App installieren</strong> bzw. <strong>Zum Startbildschirm hinzufügen</strong> wählen.
            </li>
          </ol>
        )}
        <p className="muted small">
          Ist die App schon installiert, kannst du sie direkt vom Startbildschirm aus starten.
        </p>
        <button ref={closeRef} className="primary" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}
