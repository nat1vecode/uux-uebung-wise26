import { useState, type ReactNode } from 'react';
import { PlanTimeline } from '../components/PlanTimeline';
import { Info, KeyIcon, LockIcon, MoneyInput, Row, StepLayout } from '../components/ui';
import { euro } from '../lib/money';
import {
  buildPlan,
  CYCLE_LABEL,
  dailyBudget,
  fixedTotal,
  fmtDate,
  freeAmount,
  fmtPct,
  PART_LABEL,
  partWhen,
  PERIOD_DAYS,
  potAmount,
  ratesFor,
  reserveAmount,
  scheduleFromRates,
  scheduleSum,
  scheduleValid,
  shareOf,
  suggestedReserve,
  summarizeParts,
  validFixedCosts,
  validPots,
  WEEKDAYS,
  WEEKLY_PAYOUTS,
} from '../lib/plan';
import { contactValid, fixedCostsValid, potsValid, stepComplete } from '../lib/progress';
import { testlog } from '../lib/testlog';
import { defaultSchedule, newId, type Cycle, type Schedule } from '../lib/types';
import type { ScreenProps } from './types';

// ================================================================ 1.1 Einnahmen

export function StepIncome({ data, update, go }: ScreenProps) {
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  return (
    <StepLayout
      step={1}
      title="Wie viel Geld bekommst du pro Monat?"
      lead="Zähl alles zusammen, was regelmäßig reinkommt, z. B. von den Eltern, BAföG oder Nebenjob."
      onBack={() => go('/')}
      primary={{ label: 'Weiter', onClick: () => go('/einrichtung/2'), disabled: !stepComplete(1, data) }}
    >
      <MoneyInput
        id="income"
        label="Einnahmen pro Monat"
        value={data.income}
        onChange={(income) => update({ income })}
        autoFocus
      />

      <div className="field">
        <label htmlFor="incomeDay">An welchem Tag kommt das Geld an?</label>
        <select
          id="incomeDay"
          value={data.incomeDay ?? ''}
          onChange={(e) => update({ incomeDay: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Tag auswählen</option>
          {days.map((d) => (
            <option key={d} value={d}>
              am {d}. des Monats
            </option>
          ))}
        </select>
        <div className="help-text">Kommt dein Geld an verschiedenen Tagen? Wähle den Tag, an dem das meiste ankommt.</div>
      </div>
    </StepLayout>
  );
}

// ================================================================ 1.2 Fixkosten

const FIXED_SUGGESTIONS = ['Miete', 'Strom', 'Gas', 'Internet', 'Handy', 'Fitnessstudio', 'Streaming-Abo', 'Versicherung'];

export function StepFixed({ data, update, go }: ScreenProps) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const costs = data.fixedCosts;
  const used = new Set(costs.map((c) => c.name.trim().toLowerCase()));
  const total = fixedTotal(data);
  const free = freeAmount(data);
  const rowsValid = fixedCostsValid(data);

  const add = (name = '') => {
    const id = newId();
    update({ fixedCosts: [...costs, { id, name, amount: null }] });
    setFocusId(id);
  };
  const change = (id: string, patch: { name?: string; amount?: number | null }) =>
    update({ fixedCosts: costs.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const remove = (id: string) => update({ fixedCosts: costs.filter((c) => c.id !== id) });

  let hint: string | undefined;
  if (!rowsValid) hint = 'Bitte bei jeder Zeile Name und Betrag ausfüllen oder die Zeile löschen.';
  else if (free <= 0 && total > 0) hint = 'Deine Fixkosten sind so hoch wie oder höher als deine Einnahmen.';

  return (
    <StepLayout
      step={2}
      title="Welche festen Kosten hast du jeden Monat?"
      lead="Fixkosten zahlst du weiter wie bisher von deinem Girokonto. Vault braucht sie nur, um zu berechnen, was übrig bleibt."
      onBack={() => go('/einrichtung/1')}
      primary={{ label: 'Weiter', onClick: () => go('/einrichtung/3'), disabled: !stepComplete(2, data) }}
      hint={hint}
    >
      <div className="chips" aria-label="Schnell hinzufügen">
        {FIXED_SUGGESTIONS.filter((s) => !used.has(s.toLowerCase())).map((s) => (
          <button key={s} className="chip" onClick={() => add(s)}>
            + {s}
          </button>
        ))}
      </div>

      {costs.length > 0 && (
        <div className="list">
          {costs.map((c) => (
            <div className="list-row" key={c.id}>
              <input
                className="text-input"
                type="text"
                placeholder="Bezeichnung"
                aria-label="Bezeichnung"
                value={c.name}
                onChange={(e) => change(c.id, { name: e.target.value })}
              />
              <MoneyInput
                compact
                value={c.amount}
                onChange={(amount) => change(c.id, { amount })}
                autoFocus={focusId === c.id}
              />
              <button className="icon-btn icon-btn-small" onClick={() => remove(c.id)} aria-label={`${c.name || 'Zeile'} entfernen`}>
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <button className="btn btn-outline" onClick={() => add()}>
        + Andere Fixkosten
      </button>

      <div className="card summary-card">
        <Row label="Einnahmen" value={euro(data.income ?? 0)} />
        <Row label="Fixkosten" value={`− ${euro(total)}`} />
        <Row label="Bleibt übrig" value={euro(free)} strong />
      </div>

      <Info title="Was zählt zu Fixkosten?">
        Alles, was jeden Monat in gleicher Höhe abgebucht wird: Miete, Strom, Gas, Internet, Handyvertrag, Versicherungen,
        Abos. Einkäufe, Ausgehen oder Kleidung gehören nicht dazu. Die bezahlst du aus deinem Alltagsbudget.
      </Info>
    </StepLayout>
  );
}

// ================================================================ 1.3 Budgetvorschlag

const RESERVE_PERCENTS = [0, 5, 10, 15, 20];

export function StepSplit({ data, update, go }: ScreenProps) {
  const [editing, setEditing] = useState(data.reserveTouched || data.customPots.length > 0);
  const free = freeAmount(data);
  const reserve = reserveAmount(data);
  const budget = dailyBudget(data);
  const pots = data.customPots;
  const valid = stepComplete(3, data);

  const setReserve = (cents: number | null) => update({ reserve: cents, reserveTouched: true });
  const addPot = () =>
    update({ customPots: [...pots, { id: newId(), name: '', mode: 'betrag', value: null }] });
  const changePot = (id: string, patch: Partial<(typeof pots)[number]>) =>
    update({ customPots: pots.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  const removePot = (id: string) => update({ customPots: pots.filter((p) => p.id !== id) });

  let hint: string | undefined;
  if (!potsValid(data)) hint = 'Bitte bei jedem eigenen Topf Name und Betrag ausfüllen oder ihn löschen.';
  else if (budget <= 0) hint = 'Für dein Alltagsbudget bleibt nichts übrig. Bitte Rücklagen oder Töpfe verringern.';

  const share = (cents: number) => (free > 0 ? `${Math.max(0, (cents / free) * 100)}%` : '0%');

  return (
    <StepLayout
      step={3}
      title="Unser Vorschlag für deine Aufteilung"
      lead={
        <>
          Nach deinen Fixkosten bleiben dir <strong>{euro(free)}</strong> pro Monat. Diesen Betrag verwaltet Vault.
        </>
      }
      onBack={() => go('/einrichtung/2')}
      primary={{ label: editing ? 'Weiter' : 'Vorschlag übernehmen', onClick: () => go('/einrichtung/4'), disabled: !valid }}
      secondary={editing ? undefined : { label: 'Selbst anpassen', onClick: () => setEditing(true) }}
      hint={hint}
    >
      <div className="split-bar" aria-hidden="true">
        <div className="seg seg-budget" style={{ width: share(Math.max(budget, 0)) }} />
        <div className="seg seg-reserve" style={{ width: share(reserve) }} />
        {validPots(data).map((p) => (
          <div key={p.id} className="seg seg-custom" style={{ width: share(potAmount(p, free)) }} />
        ))}
      </div>

      <div className="card">
        <div className="pot">
          <span className="pot-dot pot-budget" />
          <div className="pot-text">
            <strong>Alltagsbudget</strong>
            <span>Für Einkäufe, Ausgehen, Kleidung. Wird dir in Raten ausgezahlt.</span>
          </div>
          <span className="pot-amount">{euro(budget)}</span>
        </div>
        <div className="pot">
          <span className="pot-dot pot-reserve" />
          <div className="pot-text">
            <strong>Rücklagen</strong>
            <span>Für Unerwartetes, z. B. eine kaputte Waschmaschine. Gesperrt. Freigabe nur, wenn deine Vertrauensperson zustimmt.</span>
          </div>
          <span className="pot-amount">{euro(reserve)}</span>
        </div>
        {validPots(data).map((p) => (
          <div className="pot" key={p.id}>
            <span className="pot-dot pot-custom" />
            <div className="pot-text">
              <strong>{p.name}</strong>
              <span>Eigener Topf{p.mode === 'prozent' ? ` (${p.value} %)` : ''}. Gesperrt, Freigabe mit Vertrauensperson.</span>
            </div>
            <span className="pot-amount">{euro(potAmount(p, free))}</span>
          </div>
        ))}
      </div>

      {editing && (
        <div className="card edit-card">
          <h2>Rücklagen pro Monat</h2>
          <div className="chips">
            {RESERVE_PERCENTS.map((pct) => {
              const cents = Math.round((free * pct) / 100 / 100) * 100;
              return (
                <button key={pct} className={`chip ${reserve === cents ? 'chip-active' : ''}`} onClick={() => setReserve(cents)}>
                  {pct} %
                </button>
              );
            })}
          </div>
          <MoneyInput id="reserve" label="Betrag" value={reserve} onChange={setReserve} />
          <p className="help-text">Vorschlag: {euro(suggestedReserve(free))} (etwa 10 %).</p>

          <h2>Eigene Töpfe (optional)</h2>
          <p className="help-text">Zum Beispiel für Urlaub oder ein Hobby. Fließt jeden Monat vorab in den Topf.</p>
          {pots.map((p) => (
            <div className="pot-edit" key={p.id}>
              <div className="list-row">
                <input
                  className="text-input"
                  type="text"
                  placeholder="Name, z. B. Urlaub"
                  aria-label="Name des Topfs"
                  value={p.name}
                  onChange={(e) => changePot(p.id, { name: e.target.value })}
                />
                <button className="icon-btn icon-btn-small" onClick={() => removePot(p.id)} aria-label="Topf entfernen">
                  ×
                </button>
              </div>
              <div className="list-row">
                <div className="segmented" role="radiogroup" aria-label="Art des Betrags">
                  <button
                    role="radio"
                    aria-checked={p.mode === 'betrag'}
                    className={p.mode === 'betrag' ? 'active' : ''}
                    onClick={() => changePot(p.id, { mode: 'betrag', value: null })}
                  >
                    Fester Betrag
                  </button>
                  <button
                    role="radio"
                    aria-checked={p.mode === 'prozent'}
                    className={p.mode === 'prozent' ? 'active' : ''}
                    onClick={() => changePot(p.id, { mode: 'prozent', value: null })}
                  >
                    Prozent
                  </button>
                </div>
                {p.mode === 'betrag' ? (
                  <MoneyInput compact value={p.value} onChange={(value) => changePot(p.id, { value })} />
                ) : (
                  <div className="money-input percent-input">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="10"
                      aria-label="Prozent"
                      value={p.value ?? ''}
                      onChange={(e) => {
                        const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                        changePot(p.id, { value: Number.isNaN(n) ? null : n });
                      }}
                    />
                    <span className="suffix">%</span>
                  </div>
                )}
              </div>
            </div>
          ))}
          <button className="btn btn-outline" onClick={addPot}>
            + Eigenen Topf anlegen
          </button>
        </div>
      )}

      <Info title="Wie kommt der Vorschlag zustande?">
        Vault nimmt deine Einnahmen ({euro(data.income ?? 0)}), zieht deine Fixkosten ({euro(fixedTotal(data))}) ab und
        legt etwa 10 % des Rests als Rücklage zurück. Der Rest ist dein Alltagsbudget. Du kannst alles anpassen.
      </Info>
    </StepLayout>
  );
}

// ================================================================ 1.4 Betrag und Zyklus

const CYCLES: Cycle[] = ['dynamisch', 'taeglich', 'woechentlich', 'monatlich'];
const PER_LABEL: Record<Exclude<Cycle, 'dynamisch'>, string> = {
  taeglich: 'pro Tag',
  woechentlich: 'pro Woche',
  monatlich: 'pro Monat',
};
const SHARE_KEYS = [
  { key: 'dailyPct', kind: 'tag', label: 'Täglich', per: 'pro Tag', count: PERIOD_DAYS },
  { key: 'weeklyPct', kind: 'woche', label: 'Wöchentlich', per: 'pro Woche', count: WEEKLY_PAYOUTS },
  { key: 'monthlyPct', kind: 'monat', label: 'Monatlich', per: 'im Monat', count: 1 },
] as const;

export function StepCycle({ data, update, go }: ScreenProps) {
  const budget = dailyBudget(data);
  const s = data.schedule;
  const setSchedule = (patch: Partial<Schedule>) => update({ schedule: { ...s, ...patch }, planChecked: false });

  let hint: string | undefined;
  if (data.cycle === 'dynamisch' && !scheduleValid(s)) {
    hint =
      s.mode === 'betrag'
        ? 'Tages- und Wochenraten sind zusammen höher als dein Alltagsbudget.'
        : `Die Anteile ergeben ${fmtPct(scheduleSum(s))}, nicht 100 %.`;
  }

  return (
    <StepLayout
      step={4}
      title="Wie möchtest du dein Geld bekommen?"
      lead={
        <>
          Dein Alltagsbudget von <strong>{euro(budget)}</strong> wird gesperrt und ab jedem Eingang über {PERIOD_DAYS}{' '}
          Tage auf dein Girokonto ausgezahlt.{' '}
          <button className="btn-inline" onClick={() => go('/einrichtung/3')}>
            Betrag ändern
          </button>
        </>
      }
      onBack={() => go('/einrichtung/3')}
      primary={{ label: 'Weiter', onClick: () => go('/einrichtung/5'), disabled: !stepComplete(4, data) }}
      hint={hint}
    >
      <div className="options" role="radiogroup" aria-label="Auszahlungsplan">
        {CYCLES.map((cycle) => {
          const preview = { ...data, cycle };
          const parts = summarizeParts(buildPlan(preview, cycle).payouts);
          const selected = data.cycle === cycle;
          return (
            <button
              key={cycle}
              role="radio"
              aria-checked={selected}
              className={`option ${selected ? 'option-selected' : ''}`}
              onClick={() => update({ cycle, planChecked: false })}
            >
              <span className="radio" aria-hidden="true" />
              <span className="option-text">
                <strong>
                  {CYCLE_LABEL[cycle]}
                  {cycle === 'dynamisch' && <span className="badge">Empfohlen</span>}
                </strong>
                {cycle === 'dynamisch' ? (
                  parts.map((p) => (
                    <span key={p.kind}>
                      {p.min === p.max ? '' : 'ca. '}
                      {euro(p.max)} {partWhen(p.kind, preview)}
                      {p.kind === 'woche' ? ` (${p.count}×)` : ''}
                    </span>
                  ))
                ) : (
                  <span>
                    {parts[0] ? partWhen(parts[0].kind, preview) : ''}
                    {parts[0] && parts[0].count > 1 ? `, ${parts[0].count}-mal` : ''}
                  </span>
                )}
              </span>
              {cycle !== 'dynamisch' && parts[0] && (
                <span className="option-amount">
                  {parts[0].min === parts[0].max ? '' : 'ca. '}
                  {euro(parts[0].max)}
                  <small>{PER_LABEL[cycle]}</small>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {(data.cycle === 'dynamisch' || data.cycle === 'woechentlich') && (
        <details className="card adjust-card">
          <summary>
            <h2 className="inline-h2">{data.cycle === 'dynamisch' ? 'Raten und Tage anpassen' : 'Tag anpassen'}</h2>
          </summary>
          <div className="adjust-body">
            {data.cycle === 'dynamisch' && <RateEditor budget={budget} schedule={s} setSchedule={setSchedule} />}
            <div className="field">
              <label htmlFor="weekday">Wochenrate am</label>
              <select id="weekday" value={s.weekday} onChange={(e) => setSchedule({ weekday: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAYS[d]}
                  </option>
                ))}
              </select>
            </div>
            {data.cycle === 'dynamisch' && (
              <>
                <div className="field">
                  <label htmlFor="monthDay">Monatsrate am</label>
                  <select id="monthDay" value={s.monthDay} onChange={(e) => setSchedule({ monthDay: Number(e.target.value) })}>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}. des Monats
                      </option>
                    ))}
                  </select>
                </div>
                <button className="btn btn-link" onClick={() => setSchedule({ ...defaultSchedule, mode: s.mode })}>
                  Auf Empfehlung zurücksetzen
                </button>
              </>
            )}
          </div>
        </details>
      )}

      <Info title="Was bedeutet dynamisch?">
        Du bekommst jeden Tag einen kleinen Betrag für den Alltag, einmal pro Woche etwas mehr, z. B. für den Wocheneinkauf
        oder das Wochenende, und Mitte des Monats einen größeren Betrag für größere Ausgaben. So hast du immer etwas, aber
        nie alles auf einmal. Jeder Eingang wird ab seinem Eingangstag auf {PERIOD_DAYS} Tage verteilt.
      </Info>
    </StepLayout>
  );
}

/**
 * Raten des dynamischen Plans anpassen – wahlweise als feste Beträge (Tages- und Wochenrate,
 * Rest am Monatstag) oder als Prozent. Angezeigt wird immer die einzelne Rate.
 */
function RateEditor({
  budget,
  schedule: s,
  setSchedule,
}: {
  budget: number;
  schedule: Schedule;
  setSchedule: (patch: Partial<Schedule>) => void;
}) {
  const rates = ratesFor(budget, s);
  const monthRest = budget - rates.tag * PERIOD_DAYS - rates.woche * WEEKLY_PAYOUTS;
  const sum = scheduleSum(s);
  const sumOk = Math.abs(sum - 100) < 0.01;

  return (
    <div className="rate-editor">
      <div className="segmented" role="radiogroup" aria-label="Eingabe als">
        <button
          role="radio"
          aria-checked={s.mode === 'betrag'}
          className={s.mode === 'betrag' ? 'active' : ''}
          onClick={() => setSchedule({ mode: 'betrag' })}
        >
          Feste Beträge
        </button>
        <button
          role="radio"
          aria-checked={s.mode === 'prozent'}
          className={s.mode === 'prozent' ? 'active' : ''}
          onClick={() => setSchedule({ mode: 'prozent' })}
        >
          Prozent
        </button>
      </div>

      {s.mode === 'betrag' ? (
        <>
          <div className="rate-row">
            <label htmlFor="rateDay">
              <strong>Pro Tag</strong>
              <span>{PERIOD_DAYS}-mal</span>
            </label>
            <MoneyInput
              id="rateDay"
              compact
              value={rates.tag}
              onChange={(c) => setSchedule(scheduleFromRates(budget, s, c ?? 0, rates.woche))}
            />
          </div>
          <div className="rate-row">
            <label htmlFor="rateWeek">
              <strong>Pro Woche</strong>
              <span>{WEEKLY_PAYOUTS}-mal</span>
            </label>
            <MoneyInput
              id="rateWeek"
              compact
              value={rates.woche}
              onChange={(c) => setSchedule(scheduleFromRates(budget, s, rates.tag, c ?? 0))}
            />
          </div>
          <div className="rate-row rate-rest">
            <span className="rate-label">
              <strong>Am {s.monthDay}. des Monats</strong>
              <span>der Rest, einmal</span>
            </span>
            <span className={`rate-value ${monthRest < 0 ? 'danger' : ''}`}>{euro(monthRest)}</span>
          </div>
        </>
      ) : (
        <>
          {SHARE_KEYS.map(({ key, kind, label, per }) => (
            <div className="stepper-row" key={key}>
              <span className="stepper-label">{label}</span>
              <button
                className="icon-btn icon-btn-small stepper-btn"
                aria-label={`${label} verringern`}
                disabled={s[key] <= 0}
                onClick={() => setSchedule({ [key]: Math.max(0, s[key] - 5) })}
              >
                −
              </button>
              <span className="stepper-value">{fmtPct(s[key])}</span>
              <button
                className="icon-btn icon-btn-small stepper-btn"
                aria-label={`${label} erhöhen`}
                disabled={s[key] >= 100}
                onClick={() => setSchedule({ [key]: Math.min(100, s[key] + 5) })}
              >
                +
              </button>
              <span className="stepper-amount">
                {euro(rates[kind])}
                <small>{per}</small>
              </span>
            </div>
          ))}
          <div className={`stepper-sum ${sumOk ? 'ok' : 'fail'}`}>
            Summe: {fmtPct(sum)} {sumOk ? '✓' : '(muss 100 % ergeben)'}
          </div>
        </>
      )}

      <p className="help-text">
        Rechenbeispiel für ein Alltagsbudget von {euro(budget)}. Zahlst du mehr oder weniger ein, ändern sich alle Raten im
        gleichen Verhältnis.
      </p>
    </div>
  );
}

// ================================================================ 1.5 Auszahlungsplan prüfen

export function StepPlan({ data, update, go }: ScreenProps) {
  const plan = buildPlan(data, data.cycle ?? 'dynamisch');
  return (
    <StepLayout
      step={5}
      title="Prüfe deinen Auszahlungsplan"
      lead={
        <>
          Rechenbeispiel: So wird ein Eingang von <strong>{euro(plan.deposit.amount)}</strong> ausgezahlt. Stimmen Beträge
          und Termine?
        </>
      }
      onBack={() => go('/einrichtung/4')}
      primary={{
        label: 'Plan stimmt so',
        onClick: () => {
          update({ planChecked: true });
          testlog.markPlanChecked();
          go('/einrichtung/6');
        },
      }}
      secondary={{ label: 'Etwas ändern', onClick: () => go('/einrichtung/4') }}
    >
      <PlanTimeline plan={plan} data={data} />
    </StepLayout>
  );
}

// ================================================================ 1.6 Vertrauensperson

export function StepTrusted({ data, update, go }: ScreenProps) {
  const [touched, setTouched] = useState(false);
  const contactBad = touched && data.trustedContact.trim() !== '' && !contactValid(data.trustedContact);
  return (
    <StepLayout
      step={6}
      title="Wer ist dein zweiter Schlüssel?"
      lead="Brauchst du Geld früher als geplant, muss eine Person deines Vertrauens zustimmen. So schützt du dich vor Impulskäufen und kommst im Notfall trotzdem an dein Geld."
      onBack={() => go('/einrichtung/5')}
      primary={{ label: 'Weiter', onClick: () => go('/einrichtung/7'), disabled: !stepComplete(6, data) }}
    >
      <div className="keys card">
        <div className="key">
          <KeyIcon />
          <span>Du</span>
        </div>
        <span className="plus">+</span>
        <div className="key key-other">
          <KeyIcon />
          <span>{data.trustedName.trim() || 'Vertrauensperson'}</span>
        </div>
        <span className="plus">=</span>
        <div className="key">
          <LockIcon />
          <span>Freigabe</span>
        </div>
      </div>

      <div className="field">
        <label htmlFor="trustedName">Name</label>
        <input
          id="trustedName"
          className="text-input"
          type="text"
          autoComplete="off"
          placeholder="z. B. Alex Müller"
          value={data.trustedName}
          onChange={(e) => update({ trustedName: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor="trustedContact">E-Mail oder Handynummer</label>
        <input
          id="trustedContact"
          className="text-input"
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          placeholder="name@beispiel.de"
          value={data.trustedContact}
          onBlur={() => setTouched(true)}
          onChange={(e) => update({ trustedContact: e.target.value })}
        />
        {contactBad && <div className="error">Bitte eine gültige E-Mail-Adresse oder Handynummer eingeben.</div>}
        <div className="help-text">Die Einladung wird verschickt, sobald du die Einrichtung abschließt.</div>
      </div>

      <Info title="Was kann meine Vertrauensperson sehen?">
        Nur deine Anfragen auf vorzeitige Freigabe mit Betrag und Grund. Deinen Kontostand und deine Ausgaben sieht sie
        nicht.
      </Info>
    </StepLayout>
  );
}

// ================================================================ 1.7 Einrichtung bestätigen

export function StepConfirm({ data, update, go }: ScreenProps) {
  const plan = buildPlan(data, data.cycle ?? 'dynamisch');
  const dep = plan.deposit;
  const first = plan.payouts[0];
  const parts = summarizeParts(plan.payouts);
  const fixed = validFixedCosts(data);
  return (
    <StepLayout
      step={7}
      title="Alles bereit?"
      lead="Prüfe die Zusammenfassung und starte Vault."
      onBack={() => go('/einrichtung/6')}
      primary={{
        label: 'Vault einrichten',
        disabled: !data.lockAccepted,
        onClick: () => {
          const finished = { ...data, completed: true };
          update({ completed: true });
          testlog.markCompleted(finished);
          go('/fertig');
        },
      }}
      footerExtra={
        <label className="checkbox checkbox-footer">
          <input type="checkbox" checked={data.lockAccepted} onChange={(e) => update({ lockAccepted: e.target.checked })} />
          <span>
            Ich habe verstanden: Das Geld ist bis zur jeweiligen Auszahlung gesperrt. Früher bekomme ich es nur, wenn meine
            Vertrauensperson zustimmt.
          </span>
        </label>
      }
    >
      <div className="card summary">
        <SummaryBlock title="Einnahmen" onEdit={() => go('/einrichtung/1')}>
          <Row label={`am ${data.incomeDay}. des Monats`} value={euro(data.income ?? 0)} />
        </SummaryBlock>
        <SummaryBlock title="Fixkosten (bleiben auf dem Girokonto)" onEdit={() => go('/einrichtung/2')}>
          {fixed.length === 0 && <Row label="keine" value={euro(0)} muted />}
          {fixed.map((c) => (
            <Row key={c.id} label={c.name} value={euro(c.amount ?? 0)} muted />
          ))}
        </SummaryBlock>
        <SummaryBlock title="Aufteilung jeder Einzahlung" onEdit={() => go('/einrichtung/3')}>
          <Row label={`Alltagsbudget (${fmtPct(shareOf(dep.budget, dep.amount))})`} value={euro(dep.budget)} />
          <Row label={`Rücklagen (${fmtPct(shareOf(dep.reserve, dep.amount))})`} value={euro(dep.reserve)} />
          {dep.pots.map((p) => (
            <Row key={p.name} label={`${p.name} (${fmtPct(shareOf(p.amount, dep.amount))})`} value={euro(p.amount)} />
          ))}
          <p className="help-text">Beträge als Rechenbeispiel für {euro(dep.amount)} pro Monat.</p>
        </SummaryBlock>
        <SummaryBlock title={`Auszahlung: ${CYCLE_LABEL[data.cycle ?? 'dynamisch']}`} onEdit={() => go('/einrichtung/4')}>
          {parts.map((p) => (
            <Row
              key={p.kind}
              label={`${PART_LABEL[p.kind]} ${partWhen(p.kind, data)}`}
              value={`${p.count} × ${p.min === p.max ? '' : 'ca. '}${euro(p.max)}`}
            />
          ))}
          {first && <Row label="Erste Auszahlung" value={fmtDate(first.date)} muted />}
        </SummaryBlock>
        <p className="help-text summary-note">
          Du kannst jederzeit beliebige Beträge in Vault einzahlen. Jede Einzahlung wird nach diesen Regeln aufgeteilt und
          ab Eingang über {PERIOD_DAYS} Tage ausgezahlt.
        </p>
        <SummaryBlock title="Vertrauensperson" onEdit={() => go('/einrichtung/6')}>
          <Row label={data.trustedName} value={data.trustedContact} muted />
        </SummaryBlock>
      </div>
    </StepLayout>
  );
}

function SummaryBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="summary-block">
      <div className="summary-head">
        <h2>{title}</h2>
        <button className="btn-inline" onClick={onEdit}>
          Ändern
        </button>
      </div>
      {children}
    </section>
  );
}
