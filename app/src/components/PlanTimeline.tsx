import { useState } from 'react';
import { euro } from '../lib/money';
import {
  fmtDate,
  fmtFullDate,
  isOnTop,
  PART_LABEL,
  partWhen,
  summarizeParts,
  type Payout,
  type Plan,
} from '../lib/plan';
import type { SetupData } from '../lib/types';
import { ClockIcon, LockIcon } from './ui';

/** Sichtbare Auszahlungen, bevor die Liste mit einer angeschnittenen weiteren ausblendet */
const COLLAPSED = 3;

/** Übersicht je Ratenart: z. B. "Tagesrate · jeden Tag · 30 × 7,50 €". */
export function PartSummaryCard({ payouts, data }: { payouts: Payout[]; data: SetupData }) {
  const parts = summarizeParts(payouts);
  return (
    <div className="card parts-card">
      <h2>So bekommst du dein Alltagsbudget</h2>
      {parts.map((p) => (
        <div className="part-row" key={p.kind}>
          <span className={`part-tag part-${p.kind}`}>{PART_LABEL[p.kind]}</span>
          <span className="part-when">
            {isOnTop(p.kind, data.cycle) && <strong className="on-top">zusätzlich </strong>}
            {partWhen(p.kind, data)}
          </span>
          <span className={`part-amount amt-${p.kind}`}>{euro(p.max)}</span>
        </div>
      ))}
    </div>
  );
}

/** Liste der Auszahlungstermine, je Tag zusammengefasst. */
export function PayoutList({ payouts, numbered = true }: { payouts: Payout[]; numbered?: boolean }) {
  const [showAll, setShowAll] = useState(false);
  // Eine weitere Auszahlung halb anzeigen und weich ausblenden: zeigt, dass es weitergeht
  const collapsed = !showAll && payouts.length > COLLAPSED + 1;
  const visible = collapsed ? payouts.slice(0, COLLAPSED + 1) : payouts;
  return (
    <>
      {visible.map((p, i) => {
        const peek = collapsed && i === COLLAPSED;
        const item = (
          <div className="tl-item" key={p.date.toISOString()}>
            <div className="tl-dot tl-dot-payout" />
            <div className="tl-body tl-payout">
              <div>
                <div className="tl-date">
                  {fmtDate(p.date)}
                  {numbered && <span className="tl-index"> · Auszahlung {i + 1}</span>}
                </div>
                <div className="tl-parts">
                  {p.parts.map((part, j) => (
                    <span key={part.kind} className="tl-part">
                      {j > 0 && <span className="tl-plus">+</span>}
                      <span className={`part-tag part-${part.kind}`}>{PART_LABEL[part.kind]}</span>
                      <span className={`amt-${part.kind}`}>{euro(part.amount)}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="tl-amount payout">+{euro(p.amount)}</div>
            </div>
          </div>
        );
        // vollständig gebaut, aber nur die obere Hälfte sichtbar
        return peek ? (
          <div className="tl-peek" key={p.date.toISOString()} aria-hidden="true">
            {item}
          </div>
        ) : (
          item
        );
      })}
      {collapsed && (
        <button className="see-all" onClick={() => setShowAll(true)}>
          Alle anzeigen
        </button>
      )}
    </>
  );
}

/** Auszahlungsplan für einen Eingang: Aufteilung auf Töpfe und Auszahlungstermine (Task 1.5). */
export function PlanTimeline({ plan, data }: { plan: Plan; data: SetupData }) {
  const dep = plan.deposit;
  const payoutSum = plan.payouts.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="timeline">
      <div className="timeline-period">
        Auszahlungen vom {fmtFullDate(plan.start)} bis {fmtFullDate(plan.end)}
      </div>

      <div className="tl-item tl-income">
        <div className="tl-dot" />
        <div className="tl-body">
          <div className="tl-date">{fmtDate(plan.start)}</div>
          <div className="tl-title">
            Eingang auf deinem Vault-Konto <strong>{euro(dep.amount)}</strong>
          </div>
          <div className="tl-split-label">Aufgeteilt in</div>
          <div className="tl-split">
            <div className="split-row">
              <span className="pot-dot pot-budget" /> Alltagsbudget <LockIcon />
              <span className="payout">{euro(dep.budget)}</span>
            </div>
            {dep.reserve > 0 && (
              <div className="split-row">
                <span className="pot-dot pot-reserve" /> Rücklagen <LockIcon />
                <span>{euro(dep.reserve)}</span>
              </div>
            )}
            {dep.pots.map((p) => (
              <div className="split-row" key={p.name}>
                <span className="pot-dot" style={{ background: p.color }} /> {p.name} <LockIcon />
                <span>{euro(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <PartSummaryCard payouts={plan.payouts} data={data} />

      {/* liegt in der Zukunft: ausgegraut, mit Uhr */}
      <div className="tl-future">
        <h2 className="tl-heading">
          <ClockIcon />
          Geplante Auszahlung
        </h2>
        <p className="tl-future-note">Noch nicht ausgezahlt. So läuft es ab deinem ersten Eingang.</p>
        <PayoutList payouts={plan.payouts} />
      </div>

      <div className="check-sum">
        <span className="check-ok" aria-hidden="true">
          ✓
        </span>
        <span>
          Alle Auszahlungen ergeben zusammen <strong className="payout">{euro(payoutSum)}</strong> = dein Alltagsbudget.
        </span>
      </div>
      <p className="muted small">
        Der Plan gilt jeweils vom Geldeingang am {data.incomeDay}. bis zum nächsten. Zahlst du zusätzlich Geld ein, wird
        es ab dem nächsten Geldeingang mit ausgezahlt. Bei mehr oder weniger Geld ändern sich alle Beträge im gleichen
        Verhältnis.
      </p>
    </div>
  );
}
