import { useState, type CSSProperties, type ReactNode } from 'react';
import { FundingChoice } from '../components/Funding';
import { PlanTimeline } from '../components/PlanTimeline';
import {
  AdjustButton,
  CheckIcon,
  Collapse,
  DetentSlider,
  Info,
  MailIcon,
  PencilIcon,
  Row,
  StepLayout,
  UnlockIcon,
  MoneyInput,
} from '../components/ui';
import { euro } from '../lib/money';
import {
  buildPlan,
  CYCLE_LABEL,
  dailyBudget,
  fixedTotal,
  fmtDate,
  freeAmount,
  fmtPct,
  hasPot,
  maxPotPct,
  maxRatePct,
  MIN_BUDGET_PCT,
  isOnTop,
  monthDayOptions,
  monthWhen,
  PART_LABEL,
  partWhen,
  pctOf,
  planRates,
  potPct,
  shareOf,
  summarizeParts,
  toIsoDate,
  validFixedCosts,
  withBudgetRest,
  withDailyRest,
  type PartKind,
  WEEKDAYS,
} from '../lib/plan';
import { contactValid, fixedCostsValid, potsValid, stepComplete } from '../lib/progress';
import { testlog } from '../lib/testlog';
import {
  CYCLES,
  defaultSchedule,
  MAX_CUSTOM_POTS,
  newId,
  nextPotColor,
  PRESET_POTS,
  type Cycle,
  type Pot,
  type PotKind,
  type Schedule,
} from '../lib/types';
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
      primary={{ label: 'Fortfahren', onClick: () => go('/einrichtung/2'), disabled: !stepComplete(1, data) }}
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
      primary={{ label: 'Fortfahren', onClick: () => go('/einrichtung/3'), disabled: !stepComplete(2, data) }}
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
        <Row label="Bleibt übrig" value={<span className="payout">{euro(free)}</span>} strong />
      </div>

      <Info title="Was zählt zu Fixkosten?">
        Alles, was jeden Monat in gleicher Höhe abgebucht wird: Miete, Strom, Gas, Internet, Handyvertrag, Versicherungen,
        Abos. Einkäufe, Ausgehen oder Kleidung gehören nicht dazu. Die bezahlst du aus deinem Alltagsbudget.
      </Info>
    </StepLayout>
  );
}

// ================================================================ 1.3 Budgetvorschlag

const POT_INFO: Record<PotKind, string> = {
  budget: 'Für Einkäufe, Ausgehen, Kleidung. Wird dir in Raten ausgezahlt.',
  reserve: 'Für Unerwartetes, z. B. eine kaputte Waschmaschine. Gesperrt. Freigabe nur, wenn deine Vertrauensperson zustimmt.',
  custom: 'Eigener Topf. Gesperrt, Freigabe mit Vertrauensperson.',
};
const isPresetSplit = (pots: Pot[]) =>
  pots.length === PRESET_POTS.length && PRESET_POTS.every((p) => pots.some((q) => q.kind === p.kind && q.pct === p.pct));

export function StepSplit({ data, update, go }: ScreenProps) {
  const pots = data.pots;
  const [editing, setEditing] = useState(() => !isPresetSplit(pots));
  const free = freeAmount(data);
  const valid = stepComplete(3, data);

  // Jede Änderung gleicht das Alltagsbudget aus – die Summe ist immer 100 %.
  const setPots = (next: Pot[]) => update({ pots: withBudgetRest(next) });
  const changePot = (id: string, patch: Partial<Pot>) => setPots(pots.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const removePot = (id: string) => setPots(pots.filter((p) => p.id !== id));
  const addPot = (pot: Pot) => setPots([...pots, { ...pot, pct: Math.min(pot.pct, maxPotPct(pots, pot.id)) }]);
  const customCount = pots.filter((p) => p.kind === 'custom').length;
  const locked = pots.filter((p) => p.kind !== 'budget');
  const missingPresets = PRESET_POTS.filter((preset) => preset.kind !== 'budget' && !hasPot(data, preset.kind));

  const hint = potsValid(data) ? undefined : 'Bitte gib jedem eigenen Topf einen Namen oder entferne ihn.';

  return (
    <StepLayout
      step={3}
      title="Unser Vorschlag für deine Aufteilung"
      lead={
        <>
          Nach deinen Fixkosten bleiben dir <strong>{euro(free)}</strong> pro Monat. Diesen Betrag verwaltet Vault und
          verteilt ihn in Prozent auf deine Töpfe.
        </>
      }
      onBack={() => go('/einrichtung/2')}
      primary={{ label: editing ? 'Fortfahren' : 'Vorschlag übernehmen', onClick: () => go('/einrichtung/4'), disabled: !valid }}
      hint={hint}
    >
      <div className="split-bar" aria-hidden="true">
        {pots.filter((p) => p.pct > 0).map((p) => (
          <div key={p.id} className="seg" style={{ width: `${Math.max(0, p.pct)}%`, background: p.color }} />
        ))}
      </div>

      {/* Alltagsbudget ist kein Topf: Es bekommt, was übrig bleibt, und lässt sich nicht direkt einstellen. */}
      <RestPanel
        title="Alltagsbudget"
        text="Bekommt automatisch, was nach deinen gesperrten Töpfen übrig bleibt. Wird dir in Raten ausgezahlt."
        amount={euro(dailyBudget(data))}
        sub={`${fmtPct(potPct(data, 'budget'))} pro Monat`}
        fill={potPct(data, 'budget')}
      />

      <div className="card">
        <div className="card-head">
          <h2>Gesperrte Töpfe</h2>
          <AdjustButton
            open={editing}
            controls="split-edit"
            ariaLabel="Gesperrte Töpfe anpassen"
            onClick={() => setEditing((e) => !e)}
          />
        </div>

        <div id="split-edit">
          <Collapse open={!editing}>
            {locked.length === 0 && <p className="help-text">Keine gesperrten Töpfe: Alles geht in dein Alltagsbudget.</p>}
            {locked.map((p) => (
              <div className="pot" key={p.id}>
                <span className="pot-dot" style={{ background: p.color }} />
                <div className="pot-text">
                  <strong>{p.name}</strong>
                  <span>{POT_INFO[p.kind]}</span>
                </div>
                <span className="pot-amount">
                  {fmtPct(p.pct)}
                  <small>{euro(pctOf(free, p.pct))}</small>
                </span>
              </div>
            ))}
          </Collapse>
          <Collapse open={editing}>
            {locked.map((p) => (
              <PotEditor
                key={p.id}
                pot={p}
                free={free}
                max={maxPotPct(pots, p.id)}
                onChange={(patch) => changePot(p.id, patch)}
                onRemove={() => removePot(p.id)}
              />
            ))}
            <div className="pot-actions">
              {missingPresets.map((preset) => (
                <button key={preset.kind} className="btn btn-outline" onClick={() => addPot(preset)}>
                  + {preset.name} wieder hinzufügen
                </button>
              ))}
              {customCount < MAX_CUSTOM_POTS ? (
                <button
                  className="btn btn-outline"
                  onClick={() => addPot({ id: newId(), kind: 'custom', name: '', pct: 0, color: nextPotColor(pots) })}
                >
                  + Eigenen Topf anlegen
                </button>
              ) : (
                <p className="help-text">Du hast die höchste Anzahl von {MAX_CUSTOM_POTS} eigenen Töpfen erreicht.</p>
              )}
            </div>
          </Collapse>
        </div>
      </div>

      <Info title="Wie kommt der Vorschlag zustande?">
        Vault nimmt deine Einnahmen ({euro(data.income ?? 0)}), zieht deine Fixkosten ({euro(fixedTotal(data))}) ab und
        legt 10 % des Rests als Rücklage zurück. Der Rest ist dein Alltagsbudget. Gibst du Rücklagen oder eigenen Töpfen
        mehr, bleibt weniger im Alltagsbudget, und umgekehrt. Mindestens {MIN_BUDGET_PCT} % bleiben immer im Alltagsbudget.
      </Info>
    </StepLayout>
  );
}

/**
 * Fläche für den Ausgleichswert (Alltagsbudget, Tagesrate): bewusst kein Topf und kein Regler, damit niemand
 * versucht, ihn direkt zu verstellen. Er ergibt sich aus den anderen Werten.
 */
function RestPanel({
  title,
  text,
  amount,
  sub,
  fill,
}: {
  title: string;
  text?: string;
  amount: string;
  sub?: string;
  /** Anteil in Prozent: so weit ist die Fläche von links grün gefüllt */
  fill: number;
}) {
  return (
    <div className="rest-panel" style={{ '--fill': `${fill}%` } as CSSProperties}>
      <div className="rest-panel-text">
        <strong>{title}</strong>
        {text && <span>{text}</span>}
      </div>
      <div className="rest-panel-value">
        <span className="payout">{amount}</span>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

/**
 * Ein gesperrter Topf im Bearbeiten-Modus (Rücklagen, eigene Töpfe): Regler in 1-%-Schritten mit Rastung bei 10 %
 * (bis zum Anteil, den das Alltagsbudget hergibt) und Entfernen.
 */
export function PotEditor({
  pot,
  free,
  max,
  onChange,
  onRemove,
  footNote,
}: {
  pot: Pot;
  /** Monatsbetrag zum Umrechnen; ohne ihn wird kein Eurobetrag gezeigt */
  free?: number;
  max: number;
  onChange: (patch: Partial<Pot>) => void;
  /** ohne: kein Entfernen-Button (z. B. weil noch Geld im Topf ist) */
  onRemove?: () => void;
  footNote?: string;
}) {
  const label = pot.name.trim() || 'Eigener Topf';
  return (
    <div className="pot-editor">
      <div className="pot-editor-head">
        <span className="pot-dot" style={{ background: pot.color }} />
        {pot.kind === 'custom' ? (
          <input
            className="text-input"
            type="text"
            placeholder="Name, z. B. Urlaub"
            aria-label="Name des Topfs"
            value={pot.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        ) : (
          <strong className="pot-editor-name">{pot.name}</strong>
        )}
        <span className="pot-editor-pct">{fmtPct(pot.pct)}</span>
        {onRemove && (
          <button className="icon-btn icon-btn-small" onClick={onRemove} aria-label={`${label} entfernen`}>
            ×
          </button>
        )}
      </div>
      {/* Skala bleibt 0–100 %, damit alle Regler vergleichbar sind; über den freien Anteil hinaus geht es nicht. */}
      <DetentSlider
        value={pot.pct}
        color={pot.color}
        max={max}
        label={`Anteil ${label}, höchstens ${max} Prozent`}
        onChange={(pct) => onChange({ pct })}
      />
      <div className="pot-editor-foot">
        <span>{footNote ?? 'gesperrt'}</span>
        {free != null && (
          <span>
            = <span className="pot-editor-amount">{euro(pctOf(free, pot.pct))}</span> pro Monat
          </span>
        )}
      </div>
    </div>
  );
}

// ================================================================ 1.4 Betrag und Zyklus

const SHARE_KEYS = [
  { key: 'dailyPct', kind: 'tag' },
  { key: 'weeklyPct', kind: 'woche' },
  { key: 'monthlyPct', kind: 'monat' },
] as const;

export function StepCycle({ data, update, go }: ScreenProps) {
  const budget = dailyBudget(data);
  const s = data.schedule;
  const [editing, setEditing] = useState<Cycle | null>(null);
  // Die Tagesrate gleicht aus – die Anteile ergeben immer 100 %.
  const setSchedule = (patch: Partial<Schedule>) =>
    update({ schedule: withDailyRest({ ...s, ...patch }), planChecked: false });

  const select = (cycle: Cycle) => {
    if (data.cycle !== cycle) update({ cycle, planChecked: false });
    setEditing((e) => (e === cycle ? e : null));
  };
  const toggleEdit = (cycle: Cycle) => {
    if (data.cycle !== cycle) update({ cycle, planChecked: false });
    setEditing((e) => (e === cycle ? null : cycle));
  };

  return (
    <StepLayout
      step={4}
      title="Wie möchtest du dein Geld bekommen?"
      lead={
        <>
          Dein Alltagsbudget von <strong className="payout">{euro(budget)}</strong> wird gesperrt und ab jedem Geldeingang am{' '}
          {data.incomeDay ?? 1}. bis zum nächsten auf dein Girokonto ausgezahlt.
        </>
      }
      onBack={() => go('/einrichtung/3')}
      primary={{ label: 'Fortfahren', onClick: () => go('/einrichtung/5'), disabled: !stepComplete(4, data) }}
    >
      <div className="options" role="radiogroup" aria-label="Auszahlungsplan">
        {CYCLES.map((cycle) => {
          const preview = { ...data, cycle };
          const parts = summarizeParts(buildPlan(preview, cycle).payouts);
          const selected = data.cycle === cycle;
          const editable = cycle !== 'taeglich';
          const open = selected && editing === cycle;
          return (
            <div key={cycle} className={`option-card ${selected ? 'option-selected' : ''} ${editable ? 'has-edit' : ''}`}>
              <button role="radio" aria-checked={selected} className="option" onClick={() => select(cycle)}>
                <span className="radio" aria-hidden="true" />
                <span className="option-text">
                  <strong>
                    {CYCLE_LABEL[cycle]}
                    {cycle === 'dynamisch' && <span className="badge">Empfohlen</span>}
                  </strong>
                  {parts.map((p) => (
                    <span key={p.kind} className="option-line">
                      <span className={`amt-${p.kind}`}>
                        {isOnTop(p.kind, cycle) ? '+ ' : ''}
                        {euro(p.max)}
                      </span>{' '}
                      {isOnTop(p.kind, cycle) && <strong className="on-top">zusätzlich </strong>}
                      {partWhen(p.kind, preview)}
                    </span>
                  ))}
                </span>
              </button>
              {editable && (
                <AdjustButton
                  className="option-edit"
                  open={open}
                  controls={`edit-${cycle}`}
                  ariaLabel={`${CYCLE_LABEL[cycle]}en Plan anpassen`}
                  onClick={() => toggleEdit(cycle)}
                />
              )}
              {editable && (
                <Collapse open={open} id={`edit-${cycle}`}>
                  <div className="option-editor">
                    {cycle === 'dynamisch' ? (
                      <ShareEditor
                        budget={budget}
                        rates={planRates(data, 'dynamisch')}
                        incomeDay={data.incomeDay}
                        schedule={s}
                        setSchedule={setSchedule}
                      />
                    ) : (
                      <WeekdayField schedule={s} setSchedule={setSchedule} label="Auszahlung jeden" />
                    )}
                  </div>
                </Collapse>
              )}
            </div>
          );
        })}
      </div>

      <Info title="Was bedeutet dynamisch?">
        Du bekommst jeden Tag einen kleinen Betrag für den Alltag. <strong>Zusätzlich</strong> dazu gibt es einmal pro Woche
        etwas mehr, z. B. für den Wocheneinkauf oder das Wochenende, und {monthWhen(data.incomeDay, s.monthOffset)} einen größeren
        Betrag für größere Ausgaben. Die Tagesrate läuft dabei immer weiter. So hast du immer etwas, aber nie alles auf einmal. Der Plan
        gilt jeweils vom Geldeingang am {data.incomeDay ?? 1}. bis zum nächsten.
      </Info>
    </StepLayout>
  );
}

function WeekdayField({
  schedule: s,
  setSchedule,
  label,
}: {
  schedule: Schedule;
  setSchedule: (patch: Partial<Schedule>) => void;
  label: string;
}) {
  return (
    <div className="field field-inline">
      <label htmlFor="weekday">{label}</label>
      <select id="weekday" value={s.weekday} onChange={(e) => setSchedule({ weekday: Number(e.target.value) })}>
        {[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <option key={d} value={d}>
            {WEEKDAYS[d]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Reglerfarben je Rate (wie die Raten-Etiketten) */
const RATE_COLOR: Record<PartKind, string> = { tag: '#22a874', woche: '#3d86f0', monat: '#e8702a' };

/**
 * Anteile des dynamischen Plans per Regler (1-%-Schritte, Rastung bei 10 %). Wochen- und Monatsrate sind frei
 * einstellbar, die Tagesrate bekommt den Rest (mind. 5 %) – die Summe ist so immer 100 %.
 * Zu jedem Anteil steht, was er als Auszahlung in Euro bedeutet.
 */
function ShareEditor({
  budget,
  rates,
  incomeDay,
  schedule: s,
  setSchedule,
}: {
  budget: number;
  /** Betrag je Rate im ersten Plan */
  rates: Record<PartKind, number>;
  incomeDay: number | null;
  schedule: Schedule;
  setSchedule: (patch: Partial<Schedule>) => void;
}) {
  return (
    <div className="share-editor">
      {/* Tagesrate ist der Ausgleich: kein Regler. Ihr Anteil füllt die Fläche von links grün. */}
      <RestPanel title="Tagesrate" amount={euro(rates.tag)} sub="jeden Tag" fill={s.dailyPct} />

      {SHARE_KEYS.filter(({ kind }) => kind !== 'tag').map(({ key, kind }) => {
        const pct = s[key];
        const total = Math.round((budget * pct) / 100);
        const none = pct < 0.05;
        const max = maxRatePct(s, key);
        return (
          <div className="share-row" key={key}>
            <div className="share-head">
              <span className={`part-tag part-${kind}`}>+ {PART_LABEL[kind]}</span>
              <span className="share-pct">
                <span className="pot-editor-pct">{fmtPct(pct)}</span>
              </span>
            </div>

            <DetentSlider
              value={pct}
              color={RATE_COLOR[kind]}
              max={max}
              label={`Anteil ${PART_LABEL[kind]}, höchstens ${max} Prozent`}
              onChange={(v) => setSchedule({ [key]: v })}
            />

            {none ? (
              <div className="share-result muted">Keine {PART_LABEL[kind]}.</div>
            ) : (
              <div className="share-result">
                <span>
                  = <span className={`amt-${kind}`}>+ {euro(rates[kind])}</span> <strong className="on-top">zusätzlich </strong>
                  {kind === 'woche' ? `jeden ${WEEKDAYS[s.weekday]}` : monthWhen(incomeDay, s.monthOffset)}
                </span>
                {kind === 'woche' && (
                  <span className="share-total">
                    insgesamt im Monat: <span className={`amt-${kind}`}>{euro(total)}</span>
                  </span>
                )}
              </div>
            )}

            {!none && kind === 'woche' && <WeekdayField schedule={s} setSchedule={setSchedule} label="Wochenrate am" />}
            {!none && kind === 'monat' && (
              <div className="field field-inline">
                <label htmlFor="monthOffset">Monatsrate am</label>
                <select
                  id="monthOffset"
                  value={s.monthOffset}
                  onChange={(e) => setSchedule({ monthOffset: Number(e.target.value) })}
                >
                  {monthDayOptions(incomeDay).map(({ offset, day }) => (
                    <option key={offset} value={offset}>
                      am {day}.
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        );
      })}

      <div className="stepper-sum ok" role="status">
        Insgesamt <span className="payout">{euro(budget)}</span> werden dir ausgezahlt.
      </div>

      <p className="help-text">
        Rechenbeispiel für ein Alltagsbudget von {euro(budget)}. Zahlst du mehr oder weniger ein, ändern sich alle Raten im
        gleichen Verhältnis.
      </p>
      <button className="btn btn-link" onClick={() => setSchedule(defaultSchedule)}>
        Auf Empfehlung zurücksetzen
      </button>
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
          So wird ein Eingang von <strong>{euro(plan.deposit.amount)}</strong> ausgezahlt. Stimmen Beträge und Termine?
        </>
      }
      onBack={() => go('/einrichtung/4')}
      primary={{
        label: 'Fortfahren',
        onClick: () => {
          update({ planChecked: true });
          testlog.markPlanChecked();
          go('/einrichtung/6');
        },
      }}
      edit={{ label: 'Plan ändern', onClick: () => go('/einrichtung/4') }}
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
      title="Wer ist deine Vertrauensperson?"
      lead="Deine Vertrauensperson hat Freigaberechte: Brauchst du Geld aus einem gesperrten Topf früher, fragst du in der App eine Freigabe an. Sie stimmt dann per Link zu. So schützt du dich vor Impulskäufen und kommst im Notfall trotzdem an dein Geld."
      onBack={() => go('/einrichtung/5')}
      primary={{ label: 'Fortfahren', onClick: () => go('/einrichtung/7'), disabled: !stepComplete(6, data) }}
    >
      <ol className="release-flow card" aria-label="So funktioniert eine Freigabe">
        <li>
          <span className="release-flow-icon">
            <UnlockIcon />
          </span>
          <span>Du fragst für einen Topf eine Freigabe an</span>
        </li>
        <li>
          <span className="release-flow-icon">
            <MailIcon />
          </span>
          <span>Deine Vertrauensperson bekommt einen Link per Mail oder SMS</span>
        </li>
        <li>
          <span className="release-flow-icon">
            <CheckIcon />
          </span>
          <span>Stimmt sie zu, wird das Geld an dich ausgezahlt</span>
        </li>
      </ol>

      <div className="field">
        <label htmlFor="trustedContact">E-Mail-Adresse oder Handynummer</label>
        <input
          id="trustedContact"
          className="text-input"
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="off"
          placeholder="name@beispiel.de oder 0151 …"
          value={data.trustedContact}
          onBlur={() => setTouched(true)}
          onChange={(e) => update({ trustedContact: e.target.value })}
        />
        {contactBad && <div className="error">Bitte eine gültige E-Mail-Adresse oder Handynummer eingeben.</div>}
        <div className="help-text">Kein Name und kein Konto nötig. Die Freigabe-Links gehen an diese Adresse bzw. Nummer.</div>
      </div>

      <Info title="Was kann meine Vertrauensperson sehen?">
        Nur deine Anfragen auf vorzeitige Freigabe mit Topf, Betrag und Grund. Deinen Kontostand und deine Ausgaben sieht sie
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
          const setupDate = toIsoDate(new Date());
          const finished = { ...data, completed: true, setupDate };
          update({ completed: true, setupDate });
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
        <SummaryBlock title="Fixkosten" note="bleiben auf dem Girokonto" onEdit={() => go('/einrichtung/2')}>
          {fixed.length === 0 && <Row label="keine" value={euro(0)} muted />}
          {fixed.map((c) => (
            <Row key={c.id} label={c.name} value={euro(c.amount ?? 0)} muted />
          ))}
        </SummaryBlock>
        <SummaryBlock title="Aufteilung jeder Einzahlung" onEdit={() => go('/einrichtung/3')}>
          <Row
            label={`Alltagsbudget (${fmtPct(shareOf(dep.budget, dep.amount))})`}
            value={<span className="payout">{euro(dep.budget)}</span>}
          />
          {dep.reserve > 0 && (
            <Row label={`Rücklagen (${fmtPct(shareOf(dep.reserve, dep.amount))})`} value={euro(dep.reserve)} />
          )}
          {dep.pots.map((p) => (
            <Row key={p.name} label={`${p.name} (${fmtPct(shareOf(p.amount, dep.amount))})`} value={euro(p.amount)} />
          ))}
          <p className="help-text">Beträge als Rechenbeispiel für {euro(dep.amount)} pro Monat.</p>
        </SummaryBlock>
        <SummaryBlock title={`Auszahlung: ${CYCLE_LABEL[data.cycle ?? 'dynamisch']}`} onEdit={() => go('/einrichtung/4')}>
          {parts.map((p) => (
            <Row
              key={p.kind}
              label={`${PART_LABEL[p.kind]} ${isOnTop(p.kind, data.cycle) ? 'zusätzlich ' : ''}${partWhen(p.kind, data)}`}
              value={
                <span className={`amt-${p.kind}`}>{euro(p.max)}</span>
              }
            />
          ))}
          {first && <Row label="Erste Auszahlung" value={fmtDate(first.date)} muted />}
        </SummaryBlock>
        <p className="help-text summary-note">
          Du kannst jederzeit zusätzlich Geld in Vault einzahlen. Es wird nach diesen Regeln aufgeteilt und ab dem nächsten
          Geldeingang am {data.incomeDay}. mit ausgezahlt.
        </p>
        <SummaryBlock title="Vertrauensperson" onEdit={() => go('/einrichtung/6')}>
          <Row label="Freigabe-Links an" value={data.trustedContact} muted />
        </SummaryBlock>
      </div>

      <div className="card">
        <h2>So kommt dein Geld zu Vault</h2>
        <FundingChoice
          debit={data.mandate.active}
          amount={euro(dep.amount)}
          day={data.incomeDay ?? 1}
          onChange={(active) => update({ mandate: { active, from: null } })}
        />
      </div>
    </StepLayout>
  );
}

function SummaryBlock({
  title,
  note,
  onEdit,
  children,
}: {
  title: string;
  /** Erklärender Zusatz zum Titel, normal statt fett */
  note?: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="summary-block">
      <div className="summary-head">
        <h2>
          {title}
          {note && <span className="summary-head-note"> ({note})</span>}
        </h2>
        <button className="adjust-btn" onClick={onEdit} aria-label={`${title} ändern`}>
          <PencilIcon />
          Ändern
        </button>
      </div>
      {children}
    </section>
  );
}
