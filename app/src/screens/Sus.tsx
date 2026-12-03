import { useState } from 'react';
import { SUS_ITEMS } from '../lib/sus';
import { activeSession, testlog } from '../lib/testlog';
import type { ScreenProps } from './types';

export function Sus({ go }: ScreenProps) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(SUS_ITEMS.length).fill(null));
  const missing = answers.filter((a) => a == null).length;
  const hasSession = !!activeSession();

  return (
    <div className="screen">
      <main className="content">
        <h1>Wie war dein Eindruck?</h1>
        <p className="lead">
          Bitte gib zu jeder Aussage an, wie sehr du zustimmst. Es gibt keine richtigen oder falschen Antworten. Antworte
          spontan.
        </p>
        {!hasSession && <div className="error">Keine aktive Testsitzung. Die Antworten werden nicht gespeichert.</div>}

        <ol className="sus">
          {SUS_ITEMS.map((item, i) => (
            <li key={item} className="sus-item">
              <p>{item}</p>
              <div className="likert" role="radiogroup" aria-label={item}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    role="radio"
                    aria-checked={answers[i] === v}
                    aria-label={`${v} von 5`}
                    className={answers[i] === v ? 'active' : ''}
                    onClick={() => setAnswers(answers.map((a, j) => (j === i ? v : a)))}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="likert-labels">
                <span>stimme überhaupt nicht zu</span>
                <span>stimme voll zu</span>
              </div>
            </li>
          ))}
        </ol>
      </main>
      <footer className="action-bar">
        {missing > 0 && <div className="action-hint">Noch {missing} Aussage{missing === 1 ? '' : 'n'} offen.</div>}
        <button
          className="btn btn-primary"
          disabled={missing > 0}
          onClick={() => {
            testlog.saveSus(answers as number[]);
            go('/danke');
          }}
        >
          Absenden
        </button>
      </footer>
    </div>
  );
}

export function Thanks({ openTestleitung }: ScreenProps) {
  return (
    <div className="screen">
      <main className="content center-content">
        <div className="success-badge" aria-hidden="true">
          ✓
        </div>
        <h1 className="center">Vielen Dank!</h1>
        <p className="lead center">Bitte gib das Smartphone an die Testleitung zurück.</p>
      </main>
      <footer className="action-bar">
        <button className="btn btn-ghost" onClick={openTestleitung}>
          Testleitung
        </button>
      </footer>
    </div>
  );
}
