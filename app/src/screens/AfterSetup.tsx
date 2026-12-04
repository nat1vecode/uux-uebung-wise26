import { useState, type ReactNode } from 'react';
import { Confetti } from '../components/Confetti';
import { DepositAccountRows, FundingTabs, type FundingMode } from '../components/Funding';
import {
  AdjustButton,
  ArrowRightIcon,
  BigAmount,
  ClockIcon,
  Collapse,
  Logo,
  MoneyInput,
  PayoutIcon,
  Row,
  Tabs,
  TrustIcon,
  UnlockIcon,
} from '../components/ui';
import { euro } from '../lib/money';
import {
  allPayouts,
  buildPlan,
  daysUntil,
  fmtDate,
  fmtFullDate,
  fmtPct,
  freeAmount,
  hasDebit,
  fromIsoDate,
  isOnTop,
  isPaid,
  isReceived,
  knownDeposits,
  maxPotPct,
  nextIncomeDate,
  PART_LABEL,
  partWhen,
  payoutStartFor,
  pendingRelease,
  potBalances,
  standingAmount,
  stripTime,
  toIsoDate,
  withBudgetRest,
  type Deposit,
} from '../lib/plan';
import { PRESET_POTS, newId, nextPotColor, MAX_CUSTOM_POTS, type Pot, type SetupData } from '../lib/types';
import { PotEditor } from './SetupSteps';
import type { ScreenProps } from './types';

const isEmail = (contact: string) => contact.includes('@');

// ================================================================ Abschluss

export function Done({ data, go }: ScreenProps) {
  const plan = buildPlan(data, data.cycle ?? 'dynamisch');
  const day = data.incomeDay ?? 1;
  const debit = data.mandate.active;
  return (
    <div className="screen">
      <Confetti />
      <main className="content">
        <div className="success-badge" aria-hidden="true">
          🎉
        </div>
        <h1 className="center">Vault ist eingerichtet!</h1>
        <p className="lead center">
          Deine Vertrauensperson ({data.trustedContact.trim()}) bekommt eine kurze Info. Freigaben erteilt sie später per Link.
        </p>

        {debit ? (
          <div className="card">
            <h2>So kommt dein Geld zu Vault</h2>
            <p className="help-text">
              Vault zieht jeden Monat am {day}. den Betrag per SEPA-Lastschrift von deinem Girokonto ein und zahlt ihn bis zum
              nächsten Geldeingang aus. Ändern kannst du das in den Zahlungseinstellungen.
            </p>
            <Row label="Betrag" value={euro(plan.deposit.amount)} strong />
            <Row label="Einzug" value={`monatlich am ${day}.`} />
            <Row label="Erste Lastschrift" value={fmtFullDate(plan.start)} />
            <p className="muted small">Prototyp: Es wird kein Geld bewegt.</p>
          </div>
        ) : (
          <div className="card">
            <h2>Letzter Schritt: Geld überweisen</h2>
            <p className="help-text">
              Überweise dein Geld auf dein Einzahlkonto, zum Beispiel per Dauerauftrag in deiner Banking-App. Was bis zum{' '}
              {day}. eingeht, zahlt Vault ab da bis zum nächsten Geldeingang aus.
            </p>
            <DepositAccountRows />
            <Row label="Empfohlener Betrag" value={euro(plan.deposit.amount)} strong />
            <p className="muted small">
              Der Betrag ist das, was nach deinen Fixkosten übrig bleibt. Prototyp: Es wird kein Geld bewegt.
            </p>
          </div>
        )}
      </main>
      <footer className="action-bar">
        <button className="btn btn-primary" onClick={() => go('/uebersicht')}>
          Zur Übersicht
        </button>
      </footer>
    </div>
  );
}

// ================================================================ Bausteine der Übersicht

/** Zeile wie in einer Umsatzliste: rundes Symbol, Titel mit Unterzeile, Betrag mit Status rechts. */
function TxRow({
  icon,
  title,
  sub,
  amount,
  amountClass = '',
  status,
  muted = false,
}: {
  icon: ReactNode;
  title: ReactNode;
  sub: ReactNode;
  amount: string;
  amountClass?: string;
  status?: 'ausgezahlt' | 'ausstehend';
  muted?: boolean;
}) {
  return (
    <div className={`tx-row ${muted ? 'tx-muted' : ''}`}>
      <span className="tx-icon">{icon}</span>
      <span className="tx-text">
        <strong>{title}</strong>
        <span>{sub}</span>
      </span>
      <span className="tx-right">
        <span className={`tx-amount ${amountClass}`}>{amount}</span>
        {status && (
          <span className={`tx-status tx-status-${status}`}>{status === 'ausgezahlt' ? 'Ausgezahlt' : 'Ausstehend'}</span>
        )}
      </span>
    </div>
  );
}

interface PayoutEntry {
  key: string;
  date: Date;
  amount: number;
  title: string;
  paid: boolean;
  early: boolean;
}

/** Reguläre Auszahlungen und freigegebene vorzeitige Auszahlungen, nach Datum sortiert. */
function payoutEntries(data: SetupData, today: Date): PayoutEntry[] {
  const regular: PayoutEntry[] = allPayouts(data, today).map((p) => ({
    key: toIsoDate(p.date),
    date: p.date,
    amount: p.amount,
    title: p.parts.map((x) => PART_LABEL[x.kind]).join(' + '),
    paid: isPaid(p, today),
    early: false,
  }));
  const early: PayoutEntry[] = data.releases
    .filter((r) => r.status === 'freigegeben' && r.releasedAt)
    .map((r) => ({
      key: r.id,
      date: fromIsoDate(r.releasedAt!),
      amount: r.amount,
      title: `Vorzeitig aus ${r.potName}`,
      paid: true,
      early: true,
    }));
  return [...regular, ...early].sort((a, b) => a.date.getTime() - b.date.getTime());
}

function dayLabel(date: Date, today: Date): string {
  const n = daysUntil(date, today);
  if (n === 0) return 'Heute';
  if (n === 1) return 'Morgen';
  if (n === -1) return 'Gestern';
  return fmtDate(date);
}

function PayoutRow({ entry, today }: { entry: PayoutEntry; today: Date }) {
  return (
    <TxRow
      icon={entry.early ? <UnlockIcon /> : <PayoutIcon />}
      title={entry.title}
      sub={dayLabel(entry.date, today)}
      amount={`+${euro(entry.amount)}`}
      amountClass={entry.paid ? 'payout' : 'tx-amount-pending'}
      status={entry.paid ? 'ausgezahlt' : 'ausstehend'}
      muted={!entry.paid}
    />
  );
}

function ReceivedRow({ dep }: { dep: Deposit }) {
  return (
    <TxRow
      icon={<ArrowRightIcon />}
      title={dep.extra ? 'Überweisung' : 'SEPA-Lastschrift'}
      sub={fmtDate(dep.date)}
      amount={`+${euro(dep.amount)}`}
    />
  );
}

function PlannedRow({ dep }: { dep: Deposit }) {
  return (
    <TxRow
      icon={<ClockIcon />}
      title="SEPA-Lastschrift"
      sub={`Wird am ${fmtDate(dep.date)} eingezogen`}
      amount={euro(dep.amount)}
      amountClass="tx-amount-pending"
      muted
    />
  );
}

// ================================================================ 3.4 Übersicht

type DepositTab = 'eingegangen' | 'geplant';

export function Dashboard({ data, update, go, openTestleitung, resetSetup }: ScreenProps) {
  const today = stripTime(new Date());
  const entries = payoutEntries(data, today);
  const upcoming = entries.filter((e) => !e.paid);
  const next = upcoming[0];
  const nextParts = next ? allPayouts(data, today).find((p) => toIsoDate(p.date) === toIsoDate(next.date))?.parts : undefined;
  const inDays = next ? daysUntil(next.date, today) : 0;
  // Auszahlungen: die letzten zwei erfolgten und die nächsten drei
  const shown = [...entries.filter((e) => e.paid).slice(-2), ...upcoming.slice(0, 3)];

  const deposits = knownDeposits(data, today);
  const received = deposits.filter((d) => isReceived(d, today)).reverse();
  const planned = deposits.filter((d) => !isReceived(d, today));

  const [notice, setNotice] = useState<string | null>(null);
  const [depositTab, setDepositTab] = useState<DepositTab>(received.length > 0 ? 'eingegangen' : 'geplant');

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
                {fmtDate(next.date)} · {inDays === 1 ? 'morgen' : `in ${inDays} Tagen`}
              </div>
              {nextParts && nextParts.length > 1 && (
                <div className="hero-parts">
                  {nextParts.map((p, i) => (
                    <span key={p.kind}>
                      {i > 0 ? ' + ' : ''}
                      {PART_LABEL[p.kind]} <span className={`amt-${p.kind}`}>{euro(p.amount)}</span>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {notice && (
          <div className="notice notice-ok" role="status">
            <span className="check-ok">✓</span>
            <span>{notice}</span>
          </div>
        )}

        <section className="card list-card">
          <h2>Auszahlungen</h2>
          {shown.length === 0 && <p className="help-text">Noch keine Auszahlungen geplant.</p>}
          {shown.map((e) => (
            <PayoutRow key={e.key} entry={e} today={today} />
          ))}
          <button className="see-all" onClick={() => go('/plan')}>
            Alle anzeigen
          </button>
        </section>

        <section className="card list-card">
          <h2>Eingänge</h2>
          <Tabs
            label="Eingänge"
            value={depositTab}
            onChange={setDepositTab}
            tabs={[
              { id: 'eingegangen', label: 'Eingegangen' },
              { id: 'geplant', label: 'Geplant' },
            ]}
          />
          {depositTab === 'eingegangen' ? (
            received.length > 0 ? (
              received.map((dep, i) => <ReceivedRow key={`${toIsoDate(dep.date)}-${i}`} dep={dep} />)
            ) : (
              <p className="help-text tab-empty">
                {planned[0]
                  ? `Noch nichts eingegangen. Die erste Lastschrift wird am ${fmtDate(planned[0].date)} eingezogen.`
                  : 'Noch nichts eingegangen. Überweise Geld auf dein Einzahlkonto (siehe Zahlungseinstellungen).'}
              </p>
            )
          ) : planned.length > 0 ? (
            planned.map((dep) => <PlannedRow key={toIsoDate(dep.date)} dep={dep} />)
          ) : (
            <p className="help-text tab-empty">Keine Lastschrift geplant: Du überweist selbst.</p>
          )}
        </section>

        <PotsCard data={data} update={update} today={today} onNotice={setNotice} />

        <RulesCard data={data} />

        <PaymentSettingsCard data={data} update={update} today={today} />

        <section className="card trusted-card">
          <span className="tx-icon">
            <TrustIcon />
          </span>
          <div>
            <strong>{data.trustedContact}</strong>
            <span className="muted small">Vertrauensperson · gibt gesperrte Töpfe per Link frei</span>
          </div>
        </section>

        <ResetZone
          onReset={() => {
            resetSetup?.();
            go('/');
          }}
        />
      </main>
    </div>
  );
}

// ================================================================ Töpfe: anpassen und vorzeitig freigeben

/** Gesperrte Töpfe mit Guthaben. „Anpassen“ gilt für alle Töpfe; erst dort gibt es auch „Freigabe anfordern“. */
function PotsCard({
  data,
  update,
  today,
  onNotice,
}: {
  data: SetupData;
  update: (patch: Partial<SetupData>) => void;
  today: Date;
  onNotice: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const balances = potBalances(data, today);
  const locked = data.pots.filter((p) => p.kind !== 'budget');
  const customCount = data.pots.filter((p) => p.kind === 'custom').length;
  const missingReserve = !data.pots.some((p) => p.kind === 'reserve');
  const setPots = (next: Pot[]) => update({ pots: withBudgetRest(next) });

  return (
    <section className="card list-card">
      <div className="card-head">
        <h2>Deine Töpfe</h2>
        <AdjustButton open={editing} controls="pots-edit" ariaLabel="Töpfe anpassen" onClick={() => setEditing((e) => !e)} />
      </div>
      <p className="help-text">Gesperrt, bis deine Vertrauensperson eine Freigabe erteilt.</p>
      {locked.length === 0 && <p className="help-text">Keine gesperrten Töpfe: Alles geht in dein Alltagsbudget.</p>}
      <div id="pots-edit">
        {locked.map((pot) => (
          <PotRow
            key={pot.id}
            pot={pot}
            data={data}
            balance={balances.get(pot.id) ?? 0}
            editing={editing}
            today={today}
            setPots={setPots}
            update={update}
            onNotice={onNotice}
          />
        ))}
        <Collapse open={editing}>
          <div className="pot-actions">
            {missingReserve && (
              <button
                className="btn btn-outline"
                onClick={() => setPots([...data.pots, { ...PRESET_POTS[1], pct: Math.min(10, maxPotPct(data.pots, 'reserve')) }])}
              >
                + Rücklagen wieder hinzufügen
              </button>
            )}
            {customCount < MAX_CUSTOM_POTS && (
              <button
                className="btn btn-outline"
                onClick={() => setPots([...data.pots, { id: newId(), kind: 'custom', name: '', pct: 0, color: nextPotColor(data.pots) }])}
              >
                + Eigenen Topf anlegen
              </button>
            )}
            <p className="help-text">Änderungen an den Anteilen gelten ab der nächsten Einzahlung.</p>
          </div>
        </Collapse>
      </div>
    </section>
  );
}

function PotRow({
  pot,
  data,
  balance,
  editing,
  today,
  setPots,
  update,
  onNotice,
}: {
  pot: Pot;
  data: SetupData;
  balance: number;
  editing: boolean;
  today: Date;
  setPots: (pots: Pot[]) => void;
  update: (patch: Partial<SetupData>) => void;
  onNotice: (text: string) => void;
}) {
  const name = pot.name.trim() || 'Eigener Topf';
  const pending = pendingRelease(data, pot.id);
  const [requesting, setRequesting] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const tooMuch = amount != null && amount > balance;
  const canRemove = balance <= 0 && !pending;

  const sendRequest = () => {
    if (!amount || amount <= 0 || tooMuch) return;
    update({
      releases: [
        ...data.releases,
        { id: newId(), potId: pot.id, potName: name, amount, reason: reason.trim(), requestedAt: toIsoDate(today), status: 'angefragt' },
      ],
    });
    setRequesting(false);
    setAmount(null);
    setReason('');
  };
  const approve = () => {
    if (!pending) return;
    update({
      releases: data.releases.map((r) => (r.id === pending.id ? { ...r, status: 'freigegeben', releasedAt: toIsoDate(today) } : r)),
    });
    onNotice(`${euro(pending.amount)} aus ${pending.potName} wurden freigegeben und an dich ausgezahlt.`);
  };
  const withdraw = () => {
    if (pending) update({ releases: data.releases.filter((r) => r.id !== pending.id) });
  };

  return (
    <div className="pot-card">
      {/* Lesen: Name, Status, Guthaben */}
      <Collapse open={!editing}>
        <div className="pot-card-head">
          <span className="pot-dot" style={{ background: pot.color }} />
          <div className="pot-text">
            <strong>{name}</strong>
            <span>{pending ? 'Freigabe angefragt' : 'gesperrt'}</span>
          </div>
          <span className="pot-balance">{euro(balance)}</span>
        </div>
      </Collapse>

      {/* Anpassen: Anteil, Name, Entfernen und Freigabe anfordern */}
      <Collapse open={editing}>
        <div className="pot-card-panel">
          <PotEditor
            pot={pot}
            max={maxPotPct(data.pots, pot.id)}
            footNote={`Guthaben ${euro(balance)}`}
            onChange={(patch) => setPots(data.pots.map((p) => (p.id === pot.id ? { ...p, ...patch } : p)))}
            onRemove={canRemove ? () => setPots(data.pots.filter((p) => p.id !== pot.id)) : undefined}
          />
          {balance > 0 && !pending && (
            <button
              className={`adjust-btn release-btn ${requesting ? 'active' : ''}`}
              aria-expanded={requesting}
              aria-controls={`pot-release-${pot.id}`}
              onClick={() => {
                setRequesting((r) => !r);
                setAmount((a) => a ?? balance);
              }}
            >
              <UnlockIcon />
              Freigabe anfordern
            </button>
          )}
          <Collapse open={requesting && !pending} id={`pot-release-${pot.id}`}>
            <div className="pot-card-panel">
              <MoneyInput id={`release-${pot.id}`} label={`Betrag (höchstens ${euro(balance)})`} value={amount} onChange={setAmount} />
              {tooMuch && <div className="error">In {name} sind nur {euro(balance)}.</div>}
              <div className="field">
                <label htmlFor={`reason-${pot.id}`}>Grund (optional)</label>
                <input
                  id={`reason-${pot.id}`}
                  className="text-input"
                  type="text"
                  placeholder="z. B. Waschmaschine kaputt"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <p className="help-text">
                Deine Vertrauensperson bekommt einen Link per {isEmail(data.trustedContact) ? 'Mail' : 'SMS'} an{' '}
                {data.trustedContact}. Stimmt sie zu, wird der Betrag auf dein Girokonto ausgezahlt.
              </p>
              <div className="button-row">
                <button className="btn btn-ghost" onClick={() => setRequesting(false)}>
                  Abbrechen
                </button>
                <button className="btn btn-primary" disabled={!amount || amount <= 0 || tooMuch} onClick={sendRequest}>
                  Anfrage senden
                </button>
              </div>
            </div>
          </Collapse>
          {!canRemove && <p className="help-text">Entfernen geht erst, wenn der Topf leer ist.</p>}
        </div>
      </Collapse>

      {pending && (
        <div className="release-pending" role="status">
          <ClockIcon />
          <div>
            <strong>Freigabe über {euro(pending.amount)} angefragt</strong>
            <span>
              Link per {isEmail(data.trustedContact) ? 'Mail' : 'SMS'} an {data.trustedContact} gesendet. Wartet auf
              Zustimmung.
            </span>
            <div className="release-pending-actions">
              <button className="btn-chip" onClick={approve}>
                Demo: Freigabe erteilen
              </button>
              <button className="btn-chip btn-chip-ghost" onClick={withdraw}>
                Anfrage zurückziehen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ================================================================ Zahlungseinstellungen: Lastschrift, Geldeingangstag, Einzahlkonto

function PaymentSettingsCard({
  data,
  update,
  today,
}: {
  data: SetupData;
  update: (patch: Partial<SetupData>) => void;
  today: Date;
}) {
  const day = data.incomeDay ?? 1;
  const nextFor = (d: number) => nextIncomeDate(d, today);
  const currentMode: FundingMode = hasDebit(data, nextFor(day)) ? 'lastschrift' : 'selbst';
  const currentAmount = standingAmount(data, nextFor(day));
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<FundingMode>(currentMode);
  const [amount, setAmount] = useState<number | null>(currentAmount);
  const [incomeDay, setIncomeDay] = useState(day);
  const [depositAmount, setDepositAmount] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const debit = mode === 'lastschrift';
  const changed = mode !== currentMode || incomeDay !== day || (debit && amount !== currentAmount);
  const valid = !debit || (amount != null && amount > 0);
  // Ab hier gilt die Änderung; eigene Überweisungen werden ab dem nächsten Geldeingangstag ausgezahlt
  const from = nextFor(incomeDay);
  const transferStart = payoutStartFor(day, today);

  const toggle = () => {
    // Beim Öffnen immer mit den gespeicherten Werten beginnen
    setMode(currentMode);
    setAmount(currentAmount);
    setIncomeDay(day);
    setEditing((e) => !e);
  };

  const save = () => {
    if (!valid || !changed) return;
    const patch: Partial<SetupData> = { incomeDay };
    if (mode !== currentMode) patch.mandate = { active: debit, from: toIsoDate(from) };
    if (debit) patch.standingOrder = amount === freeAmount(data) ? null : { amount: amount!, from: toIsoDate(from) };
    update(patch);
    setEditing(false);
    setNotice(
      debit
        ? `Gespeichert. Ab ${fmtFullDate(from)} zieht Vault ${euro(amount!)} per SEPA-Lastschrift ein.`
        : `Gespeichert. Ab ${fmtFullDate(from)} zieht Vault nichts mehr ein. Du überweist selbst auf dein Einzahlkonto.`,
    );
  };

  const simulateDeposit = () => {
    if (!depositAmount || depositAmount <= 0) return;
    // Aufteilung merken: spätere Änderungen an den Töpfen gelten erst für neue Einzahlungen
    update({
      extraDeposits: [...data.extraDeposits, { id: newId(), date: toIsoDate(today), amount: depositAmount, pots: data.pots }],
    });
    setNotice(`${euro(depositAmount)} sind eingegangen und werden ab ${fmtFullDate(transferStart)} ausgezahlt.`);
    setDepositAmount(null);
  };

  return (
    <section className="card list-card">
      <div className="card-head">
        <h2>Zahlungseinstellungen</h2>
        <AdjustButton open={editing} controls="payment-edit" ariaLabel="Zahlungseinstellungen anpassen" onClick={toggle} />
      </div>

      <div id="payment-edit">
        <Collapse open={!editing}>
          <Row label="Einzahlung" value={currentMode === 'lastschrift' ? 'SEPA-Lastschrift' : 'Selbst überweisen'} />
          {currentMode === 'lastschrift' && <Row label="Betrag pro Monat" value={euro(currentAmount)} />}
          <Row label="Geldeingangstag" value={`am ${day}. des Monats`} />
          <p className="help-text">
            {currentMode === 'lastschrift'
              ? `Nächste Lastschrift am ${fmtFullDate(nextFor(day))}. Ab da gilt dein Auszahlungsplan bis zum nächsten Geldeingang.`
              : `Was bis zum Geldeingangstag eingeht, wird ab da bis zum nächsten Geldeingang ausgezahlt.`}
          </p>
        </Collapse>
        <Collapse open={editing}>
          <div className="payment-editor">
            <FundingTabs value={mode} onChange={setMode} />
            <Collapse open={debit}>
              <div className="payment-editor">
                <MoneyInput id="soAmount" label="Betrag pro Monat" value={amount} onChange={setAmount} />
                {amount !== freeAmount(data) && (
                  <button className="btn btn-link" onClick={() => setAmount(freeAmount(data))}>
                    Empfehlung übernehmen: {euro(freeAmount(data))} (Einnahmen − Fixkosten)
                  </button>
                )}
              </div>
            </Collapse>
            <div className="field">
              <label htmlFor="soDay">Geldeingangstag</label>
              <select id="soDay" value={incomeDay} onChange={(e) => setIncomeDay(Number(e.target.value))}>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    am {d}. des Monats
                  </option>
                ))}
              </select>
            </div>
            <p className="help-text">
              {debit
                ? `Gilt ab dem Geldeingang am ${fmtFullDate(from)}. Vault zieht den Betrag per SEPA-Lastschrift von deinem Girokonto ein.`
                : `Gilt ab dem Geldeingang am ${fmtFullDate(from)}. Vault zieht nichts ein, du überweist selbst, zum Beispiel per Dauerauftrag in deiner Banking-App.`}
            </p>
            <button className="btn btn-primary" disabled={!changed || !valid} onClick={save}>
              Änderungen speichern
            </button>
          </div>
        </Collapse>
      </div>

      <h3 className="card-subhead">Einzahlkonto</h3>
      <p className="help-text">
        {currentMode === 'lastschrift'
          ? 'Du kannst jederzeit zusätzlich Geld überweisen. '
          : 'Hierhin überweist du dein Geld. '}
        Es wird nach deinen Regeln aufgeteilt und ab dem Geldeingang am {fmtFullDate(transferStart)} ausgezahlt.
      </p>
      <DepositAccountRows />
      <div className="demo-box">
        <MoneyInput id="deposit" label="Prototyp: Überweisung simulieren" value={depositAmount} onChange={setDepositAmount} />
        <button className="btn btn-outline" disabled={!depositAmount} onClick={simulateDeposit}>
          Überweisung simulieren
        </button>
      </div>

      {notice && (
        <div className="notice notice-ok" role="status">
          <span className="check-ok">✓</span>
          <span>{notice}</span>
        </div>
      )}
    </section>
  );
}

/** App-Daten zurücksetzen, mit Rückfrage */
function ResetZone({ onReset }: { onReset: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="reset-zone">
      <Collapse open={!open}>
        <button className="btn btn-ghost btn-danger-text" onClick={() => setOpen(true)} aria-expanded={open}>
          App-Daten zurücksetzen
        </button>
      </Collapse>
      <Collapse open={open}>
        <section className="card reset-card">
          <strong>Alle Daten löschen?</strong>
          <p className="help-text">
            Einrichtung, Einzahlungen und Freigaben werden auf diesem Gerät gelöscht. Danach startest du von vorn.
          </p>
          <div className="button-row">
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>
              Abbrechen
            </button>
            <button className="btn btn-danger" onClick={onReset}>
              Zurücksetzen
            </button>
          </div>
        </section>
      </Collapse>
    </div>
  );
}

// ================================================================ Alle Auszahlungen (nur lesen)

export function PlanView({ data, go }: ScreenProps) {
  const today = stripTime(new Date());
  const entries = payoutEntries(data, today);
  const pending = entries.filter((e) => !e.paid);
  const paid = entries.filter((e) => e.paid).reverse();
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
          Aus allen bisherigen Eingängen und den nächsten zwei Daueraufträgen. Jeder Plan gilt vom Geldeingang am{' '}
          {data.incomeDay}. bis zum nächsten.
        </p>
        {pending.length > 0 && (
          <section className="card list-card">
            <h2>Ausstehend</h2>
            {pending.map((e) => (
              <PayoutRow key={e.key} entry={e} today={today} />
            ))}
          </section>
        )}
        {paid.length > 0 && (
          <section className="card list-card">
            <h2>Ausgezahlt</h2>
            {paid.map((e) => (
              <PayoutRow key={e.key} entry={e} today={today} />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}

// ================================================================ Regeln (betragsunabhängig)

/** Zeigt die Auszahlungsregeln des Alltagsbudgets als Anteile – sie gelten für jeden eingezahlten Betrag. */
function RulesCard({ data }: { data: SetupData }) {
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
      <h2>So bekommst du dein Alltagsbudget</h2>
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
        Anteile deines Alltagsbudgets. Gilt jeweils vom Geldeingang am {data.incomeDay}. bis zum nächsten.
      </p>
    </section>
  );
}
