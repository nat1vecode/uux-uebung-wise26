import { KeyIcon, LockIcon, Logo } from '../components/ui';
import { testlog } from '../lib/testlog';
import type { ScreenProps } from './types';

export function Welcome({ go, openTestleitung }: ScreenProps) {
  return (
    <div className="screen welcome">
      <main className="content">
        <Logo onSecret={openTestleitung} />
        <h1 className="hero-title">Dein Geld, in Raten an dich selbst.</h1>
        <p className="lead">
          Vault sperrt das Geld, das nach deinen Fixkosten übrig bleibt, und zahlt es dir in festen Raten aus. So reicht
          es bis zum Monatsende.
        </p>

        <ol className="how">
          <li>
            <span className="how-num">1</span>
            <div>
              <strong>Du sagst, was reinkommt und was fest rausgeht.</strong>
              <span>Miete, Strom und Co. laufen weiter über dein Girokonto.</span>
            </div>
          </li>
          <li>
            <span className="how-num">
              <LockIcon />
            </span>
            <div>
              <strong>Vault sperrt den Rest.</strong>
              <span>Du bekommst ihn nach und nach ausgezahlt: täglich, wöchentlich oder beides.</span>
            </div>
          </li>
          <li>
            <span className="how-num">
              <KeyIcon />
            </span>
            <div>
              <strong>Früher ran nur mit zweitem Schlüssel.</strong>
              <span>Eine Vertrauensperson muss zustimmen.</span>
            </div>
          </li>
        </ol>
      </main>

      <footer className="action-bar">
        <button
          className="btn btn-primary"
          onClick={() => {
            testlog.markStart();
            go('/einrichtung/1');
          }}
        >
          Einrichtung starten
        </button>
        <p className="muted small center">Dauert etwa 3 Minuten · Prototyp, es fließt kein echtes Geld</p>
      </footer>
    </div>
  );
}
