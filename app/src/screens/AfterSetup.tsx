import { useState } from 'react';
import { Confetti } from '../components/Confetti';
import { PayoutList } from '../components/PlanTimeline';
import { BigAmount, KeyIcon, LockIcon, Logo, MoneyInput, Row } from '../components/ui';
import { euro } from '../lib/money';
import {
  addDays,
  buildPlan,
  CYCLE_LABEL,
  daysUntil,
  depositEnd,
  extraDeposit,
  fmtDate,
  fmtFullDate,
  fmtPct,
  isOnTop,
  knownDeposits,
  PART_LABEL,
  partWhen,
  PERIOD_DAYS,
  stripTime,
  toIsoDate,
  shareOf,
  upcomingPayouts,
} from '../lib/plan';
import type { SetupData } from '../lib/types';
import { newId } from '../lib/types';
import type { ScreenProps } from './types';

// ================================================================ Abschluss

export function Done({ data, go }: ScreenProps) {
  const plan = buildPlan(data, data.cycle ?? 'dynamisch');
  return (
    <div className="screen">
      <Confetti />
      <main className="content">
        <div className="success-badge" aria-hidden="true">
          🎉
        </div>
        <h1 className="center">Vault ist eingerichtet!</h1>
        <p className="lead center">Wir haben {data.trustedName.trim()} eingeladen, dein zweiter Schlüssel zu sein.</p>

        <div className="card">
          <h2>Letzter Schritt: Geld auf Vault einzahlen</h2>
          <p className="help-text">
            Du kannst so viel Geld einzahlen, wie du möchtest. Vault teilt jede Einzahlung nach deinen Regeln auf und zahlt
            sie ab Eingang über {PERIOD_DAYS} Tage aus. Am einfachsten ist ein Dauerauftrag in deiner Banking-App:
          </p>
          <Row label="Empfänger" value="Vault" />
          <Row label="IBAN" value={<span className="mono">DE00 0000 0000 0000 0000 00</span>} />
          <Row label="Empfohlener Betrag" value={euro(plan.deposit.amount)} strong />
          <Row label="Ausführung" value={`monatlich am ${data.incomeDay}.`} />
          <p className="muted small">
            Der empfohlene Betrag ist das, was nach deinen Fixkosten übrig bleibt. Prototyp: Die IBAN ist ein Platzhalter, es
            wird kein Geld bewegt.
          </p>
        </div>
      </main>
      <footer className="action-bar">
        <button className="btn btn-primary" onClick={() => go('/uebersicht')}>
          Zur Übersicht
        </button>
      </footer>
    </div>
  );
}

// ================================================================ 3.4 Übersicht

export function Dashboard({ data, update, go, openTestleitung }: ScreenProps) {
  const today = stripTime(new Date());
  const payouts = upcomingPayouts(data, today);
  const next = payouts[0];
  const inDays = next ? daysUntil(next.date, today) : 0;
  const weekEnd = addDays(today, 6);
  const thisWeek = payouts.filter((p) => p.date <= weekEnd).reduce((s, p) => s + p.amount, 0);
  const deposits = knownDeposits(data, today);
  const cycle = data.cycle ?? 'dynamisch';

  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const addDeposit = () => {
    if (!depositAmount || depositAmount <= 0) return;
    update({ extraDeposits: [...data.extraDeposits, { id: newId(), date: toIsoDate(today), amount: depositAmount }] });
    const end = depositEnd(extraDeposit(data, today, depositAmount), data);
    setConfirmation(`${euro(depositAmount)} sind eingegangen und werden bis ${fmtFullDate(end)} an dich ausgezahlt.`);
    setDepositAmount(null);
    setDepositOpen(false);
  };

  return (
    <div className="screen dashboard">
      <header className="dash-header">
        <Logo small onSecret={openTestleitung} />
      </header>
      <main className="content">
        <section className="hero-card">
          <div className="hero-label">Nächste Auszahlung</div>
          <div className="hero-amount payout-light">{next ? <BigAmount text={euro(next.amount)} /> : '–'}</div>
          {next && (
            <>
              <div className="hero-sub">
                {fmtDate(next.date)} · {inDays === 0 ? 'heute' : inDays === 1 ? 'morgen' : `in ${inDays} Tagen`}
              </div>
              {next.parts.length > 1 && (
                <div className="hero-parts">
                  {next.parts.map((p, i) => (
                    <span key={p.kind}>
                      {i > 0 ? ' + ' : ''}
                      {PART_LABEL[p.kind]} <span className="payout-light">{euro(p.amount)}</span>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
          <div className="hero-foot">
            <div>
              <span>Kommende 7 Tage</span>
              <strong className="payout-light">{euro(thisWeek)}</strong>
            </div>
            <div>
              <span>Auszahlungsplan</span>
              <strong>{CYCLE_LABEL[cycle]}</strong>
            </div>
          </div>
        </section>

        {confirmation && (
          <div className="notice notice-ok" role="status">
            <span className="check-ok">✓</span>
            <span>{confirmation}</span>
          </div>
        )}

        <section className="card">
          <div className="summary-head">
            <h2>Eingänge</h2>
          </div>
          {deposits.map((dep) => {
            const received = dep.date <= today;
            return (
              <div className="deposit-row" key={`${toIsoDate(dep.date)}-${dep.amount}-${dep.extra}`}>
                <div>
                  <strong>
                    {fmtDate(dep.date)} · {euro(dep.amount)}
                  </strong>
                  <span className="muted small">
                    {dep.extra ? 'Einzahlung' : 'Dauerauftrag'}
                    {received ? '' : ' (geplant)'} · verteilt bis {fmtDate(depositEnd(dep, data))}
                  </span>
                </div>
                <LockIcon />
              </div>
            );
          })}
          {depositOpen ? (
            <div className="deposit-form">
              <MoneyInput id="deposit" label="Betrag einzahlen" value={depositAmount} onChange={setDepositAmount} autoFocus />
              <p className="help-text">
                Beliebiger Betrag. Wird nach deinen Regeln aufgeteilt, ab heute über {PERIOD_DAYS} Tage ausgezahlt und zu deinem bisherigen Plan addiert.
              </p>
              <div className="button-row">
                <button className="btn btn-ghost" onClick={() => setDepositOpen(false)}>
                  Abbrechen
                </button>
                <button className="btn btn-primary" disabled={!depositAmount} onClick={addDeposit}>
                  Einzahlen
                </button>
              </div>
            </div>
          ) : (
            <button
              className="btn btn-outline"
              onClick={() => {
                setConfirmation(null);
                setDepositOpen(true);
              }}
            >
              + Geld einzahlen
            </button>
          )}
        </section>

        <section className="card">
          <div className="summary-head">
            <h2>Kommende Auszahlungen</h2>
            <button className="btn-inline" onClick={() => go('/plan')}>
              Alle
            </button>
          </div>
          {payouts.slice(0, 4).map((p) => (
            <Row
              key={p.date.toISOString()}
              label={
                <span className="row-label-stack">
                  {fmtDate(p.date)}
                  <span className="muted small">{p.parts.map((x) => PART_LABEL[x.kind]).join(' + ')}</span>
                </span>
              }
              value={<span className="payout">+{euro(p.amount)}</span>}
            />
          ))}
        </section>

        <RulesCard data={data} />

        <section className="card trusted-card">
          <KeyIcon />
          <div>
            <strong>{data.trustedName}</strong>
            <span className="muted small">Vertrauensperson · Einladung gesendet</span>
          </div>
        </section>
      </main>
    </div>
  );
}

// ================================================================ Alle Auszahlungen (nur lesen)

export function PlanView({ data, go }: ScreenProps) {
  const payouts = upcomingPayouts(data);
  return (
    <div className="screen">
      <header className="step-header">
        <button className="icon-btn" onClick={() => go('/uebersicht')} aria-label="Zurück zur Übersicht">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="header-title">Alle Auszahlungen</div>
      </header>
      <main className="content">
        <p className="muted small">
          Aus allen bisherigen Einzahlungen und den nächsten zwei Daueraufträgen. Jeder Eingang wird ab seinem Eingangstag
          auf {PERIOD_DAYS} Tage verteilt.
        </p>
        <div className="timeline">
          <PayoutList payouts={payouts} numbered={false} />
        </div>
      </main>
    </div>
  );
}

// ================================================================ Regeln (betragsunabhängig)

/** Zeigt die Regeln als Anteile – sie gelten für jeden eingezahlten Betrag. */
function RulesCard({ data }: { data: SetupData }) {
  const dep = buildPlan(data, data.cycle ?? 'dynamisch').deposit;
  const s = data.schedule;
  const cycle = data.cycle ?? 'dynamisch';
  const payoutRules: { kind: 'tag' | 'woche' | 'monat'; pct: number }[] =
    cycle === 'dynamisch'
      ? [
          { kind: 'tag', pct: s.dailyPct },
          { kind: 'woche', pct: s.weeklyPct },
          { kind: 'monat', pct: s.monthlyPct },
        ]
      : [{ kind: cycle === 'taeglich' ? 'tag' : 'woche', pct: 100 }];

  return (
    <section className="card">
      <h2>Deine Regeln für jede Einzahlung</h2>
      <div className="pot">
        <span className="pot-dot pot-budget" />
        <div className="pot-text">
          <strong>Alltagsbudget</strong>
          <span>wird an dich ausgezahlt</span>
        </div>
        <span className="pot-amount">{fmtPct(shareOf(dep.budget, dep.amount))}</span>
      </div>
      {dep.reserve > 0 && (
        <div className="pot">
          <span className="pot-dot pot-reserve" />
          <div className="pot-text">
            <strong>Rücklagen</strong>
            <span>gesperrt · Freigabe mit Vertrauensperson</span>
          </div>
          <span className="pot-amount">{fmtPct(shareOf(dep.reserve, dep.amount))}</span>
        </div>
      )}
      {dep.pots.map((p) => (
        <div className="pot" key={p.name}>
          <span className="pot-dot" style={{ background: p.color }} />
          <div className="pot-text">
            <strong>{p.name}</strong>
            <span>gesperrt · Freigabe mit Vertrauensperson</span>
          </div>
          <span className="pot-amount">{fmtPct(shareOf(p.amount, dep.amount))}</span>
        </div>
      ))}

      <h3>Auszahlung des Alltagsbudgets</h3>
      {payoutRules
        .filter((r) => r.pct > 0.05)
        .map((r) => (
          <Row
            key={r.kind}
            label={
              <span>
                <span className={`part-tag part-${r.kind}`}>{PART_LABEL[r.kind]}</span>{' '}
                {isOnTop(r.kind, cycle) && <strong className="on-top">zusätzlich </strong>}
                {partWhen(r.kind, data)}
              </span>
            }
            value={<span className="nowrap">{fmtPct(r.pct)}</span>}
          />
        ))}
      <p className="help-text">
        Gilt für jeden Betrag, den du einzahlst. Jede Einzahlung wird ab Eingang über {PERIOD_DAYS} Tage ausgezahlt.
      </p>
    </section>
  );
}
