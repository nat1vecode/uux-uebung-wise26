import { useEffect, useState } from 'react';
import { checkScenario, SCENARIO_TEXT } from '../lib/scenario';
import {
  isSuccess,
  mean,
  median,
  nextParticipantId,
  testlog,
  toCsv,
  totalSeconds,
  useTestLog,
  z1Seconds,
  type Session,
  type SuccessOverride,
} from '../lib/testlog';
import type { ScreenProps } from './types';

interface Props extends ScreenProps {
  resetSetup: () => void;
}

const SCREEN_NAMES: Record<string, string> = {
  '/': 'Start',
  '/einrichtung/1': '1.1 Einnahmen',
  '/einrichtung/2': '1.2 Fixkosten',
  '/einrichtung/3': '1.3 Vorschlag',
  '/einrichtung/4': '1.4 Zyklus',
  '/einrichtung/5': '1.5 Plan prüfen',
  '/einrichtung/6': '1.6 Vertrauensperson',
  '/einrichtung/7': '1.7 Bestätigen',
  '/fertig': 'Fertig',
  '/uebersicht': '3.4 Übersicht',
  '/plan': 'Plan',
  '/sus': 'SUS',
  '/danke': 'Danke',
};

function fmtSec(s: number | null): string {
  if (s == null) return '–';
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')} min`;
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Testleitung({ go, resetSetup }: Props) {
  const { sessions, activeId } = useTestLog();
  const active = sessions.find((s) => s.id === activeId);
  const [participant, setParticipant] = useState('');
  const [, tick] = useState(0);

  // Live-Zeit für die laufende Sitzung
  useEffect(() => {
    if (!active?.startedAt || active.planCheckedAt) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [active?.startedAt, active?.planCheckedAt]);

  const z1 = sessions.map(z1Seconds).filter((v): v is number => v != null);
  const counted = sessions.filter((s) => s.startedAt);
  const successRate = counted.length ? (counted.filter(isSuccess).length / counted.length) * 100 : null;
  const susValues = sessions.map((s) => s.susScore).filter((v): v is number => v != null);
  const z1Median = median(z1);
  const susMean = mean(susValues);

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="screen testleitung">
      <header className="step-header">
        <div className="header-title">Testleitung</div>
        <button className="btn-inline" onClick={() => go('/')}>
          Zur App
        </button>
      </header>
      <main className="content">
        <details className="card" open={!active}>
          <summary>
            <h2 className="inline-h2">Szenario für Testpersonen</h2>
          </summary>
          {SCENARIO_TEXT.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </details>

        {!active && (
          <section className="card">
            <h2>Neue Sitzung</h2>
            <p className="help-text">
              Setzt die App zurück und startet die Messung. Die Zeit für Z1 läuft ab „Einrichtung starten“ bis „Fortfahren“ in
              Schritt 5 (Task 1.5). Ziel: höchstens 300 Sekunden.
            </p>
            <div className="list-row">
              <input
                className="text-input"
                placeholder={nextParticipantId()}
                aria-label="Kürzel Testperson"
                value={participant}
                onChange={(e) => setParticipant(e.target.value)}
              />
              <button
                className="btn btn-primary btn-auto"
                onClick={() => {
                  resetSetup();
                  testlog.startSession(participant || nextParticipantId());
                  setParticipant('');
                  go('/');
                }}
              >
                Starten
              </button>
            </div>
          </section>
        )}

        {active && <ActiveSession session={active} go={go} />}

        <section className="card">
          <h2>Auswertung ({counted.length} Sitzungen)</h2>
          <Goal
            label="Z1 Median Time on Task"
            value={fmtSec(z1Median == null ? null : Math.round(z1Median))}
            target="≤ 5:00 min"
            ok={z1Median == null ? null : z1Median <= 300}
          />
          <Goal
            label="Z2 Erfolgsquote"
            value={successRate == null ? '–' : `${Math.round(successRate)} %`}
            target="≥ 80 %"
            ok={successRate == null ? null : successRate >= 80}
          />
          <Goal
            label="Z3 SUS Mittelwert"
            value={susMean == null ? '–' : susMean.toFixed(1)}
            target="≥ 68"
            ok={susMean == null ? null : susMean >= 68}
          />
        </section>

        <section className="card">
          <h2>Sitzungen</h2>
          {sessions.length === 0 && <p className="muted">Noch keine Sitzungen.</p>}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>TP</th>
                  <th>Z1</th>
                  <th>Gesamt</th>
                  <th>Z2</th>
                  <th>SUS</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className={s.id === activeId ? 'row-active' : ''}>
                    <td>{s.participant}</td>
                    <td>{fmtSec(z1Seconds(s))}</td>
                    <td>{fmtSec(totalSeconds(s))}</td>
                    <td>{s.startedAt ? (isSuccess(s) ? '✓' : '✗') : '–'}</td>
                    <td>{s.susScore ?? '–'}</td>
                    <td className="nowrap">
                      {s.id !== activeId && (
                        <button className="btn-inline" onClick={() => testlog.resume(s.id)}>
                          Öffnen
                        </button>
                      )}
                      <button
                        className="btn-inline danger"
                        onClick={() => {
                          if (confirm(`Sitzung ${s.participant} löschen?`)) testlog.deleteSession(s.id);
                        }}
                      >
                        Löschen
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="button-row">
            <button
              className="btn btn-outline"
              disabled={!sessions.length}
              onClick={() => download(`vault-tests-${stamp}.csv`, '﻿' + toCsv(sessions), 'text/csv;charset=utf-8')}
            >
              CSV exportieren
            </button>
            <button
              className="btn btn-outline"
              disabled={!sessions.length}
              onClick={() =>
                download(`vault-tests-${stamp}.json`, JSON.stringify(sessions, null, 2), 'application/json')
              }
            >
              JSON exportieren
            </button>
          </div>
          <button
            className="btn btn-ghost danger"
            disabled={!sessions.length}
            onClick={() => {
              if (confirm('Alle Testdaten auf diesem Gerät löschen? Vorher exportieren!')) testlog.clearAll();
            }}
          >
            Alle Testdaten löschen
          </button>
          <p className="muted small">
            Daten liegen nur im Browser dieses Geräts. Nach jedem Testtag exportieren.
          </p>
        </section>
      </main>
    </div>
  );
}

function Goal({ label, value, target, ok }: { label: string; value: string; target: string; ok: boolean | null }) {
  return (
    <div className="goal">
      <span>{label}</span>
      <strong>{value}</strong>
      <span className={`goal-badge ${ok == null ? '' : ok ? 'ok' : 'fail'}`}>{target}</span>
    </div>
  );
}

function ActiveSession({ session: s, go }: { session: Session; go: (p: string) => void }) {
  const live = s.startedAt && !s.planCheckedAt ? Math.round((Date.now() - s.startedAt) / 1000) : null;
  const criteria = checkScenario(s.setup);
  const steps = s.events.filter((e) => e.type === 'enter');

  return (
    <section className="card active-card">
      <div className="summary-head">
        <h2>Laufende Sitzung: {s.participant}</h2>
      </div>
      <div className="stat-grid">
        <div>
          <span>Z1 (bis 1.5)</span>
          <strong>{s.planCheckedAt ? fmtSec(z1Seconds(s)) : live != null ? fmtSec(live) : 'nicht gestartet'}</strong>
        </div>
        <div>
          <span>Gesamt (bis 1.7)</span>
          <strong>{fmtSec(totalSeconds(s))}</strong>
        </div>
        <div>
          <span>Zurück-Schritte</span>
          <strong>{s.backCount}</strong>
        </div>
        <div>
          <span>SUS</span>
          <strong>{s.susScore ?? '–'}</strong>
        </div>
      </div>

      <h3>Szenario-Abgleich</h3>
      <ul className="criteria">
        {criteria.map((c) => (
          <li key={c.label} className={c.ok ? 'ok' : 'fail'}>
            {c.ok ? '✓' : '✗'} {c.label}
          </li>
        ))}
      </ul>

      <label className="checkbox">
        <input type="checkbox" checked={s.helpGiven} onChange={(e) => testlog.update({ helpGiven: e.target.checked })} />
        <span>Hilfe durch Testleitung gegeben</span>
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={s.aborted} onChange={(e) => testlog.update({ aborted: e.target.checked })} />
        <span>Abgebrochen</span>
      </label>
      <div className="field">
        <label htmlFor="override">Erfolg Z2</label>
        <select
          id="override"
          value={s.successOverride}
          onChange={(e) => testlog.update({ successOverride: e.target.value as SuccessOverride })}
        >
          <option value="auto">Automatisch ({isSuccess({ ...s, successOverride: 'auto' }) ? 'Erfolg' : 'Misserfolg'})</option>
          <option value="erfolg">Erfolg (manuell)</option>
          <option value="misserfolg">Misserfolg (manuell)</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="notes">Notizen</label>
        <textarea
          id="notes"
          className="text-input"
          rows={3}
          value={s.notes}
          onChange={(e) => testlog.update({ notes: e.target.value })}
        />
      </div>

      <details>
        <summary className="small">Verlauf ({steps.length} Bildschirme)</summary>
        <ol className="log">
          {s.events.map((e, i) => (
            <li key={i} className={e.type === 'back' ? 'back' : ''}>
              <span>{new Date(e.t).toLocaleTimeString('de-DE')}</span> {e.type === 'back' ? '↩ ' : ''}
              {SCREEN_NAMES[e.screen] ?? e.screen}
            </li>
          ))}
        </ol>
      </details>

      <div className="button-row">
        <button className="btn btn-outline" onClick={() => go('/sus')}>
          SUS-Fragebogen öffnen
        </button>
        <button
          className="btn btn-primary"
          onClick={() => {
            testlog.endSession();
          }}
        >
          Sitzung beenden
        </button>
      </div>
    </section>
  );
}
