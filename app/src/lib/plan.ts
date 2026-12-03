import { splitEven } from './money';
import {
  BUDGET_COLOR,
  LEGACY_POT_COLORS,
  nextPotColor,
  PRESET_POTS,
  RESERVE_COLOR,
  type Cycle,
  type Pot,
  type PotKind,
  type Schedule,
  type SetupData,
} from './types';

/** Jeder Eingang wird ab dem Eingangstag auf diese Anzahl Tage verteilt. */
export const PERIOD_DAYS = 30;
/** Anzahl Wochenraten pro Eingang */
export const WEEKLY_PAYOUTS = 4;

export const CYCLE_LABEL: Record<Cycle, string> = {
  dynamisch: 'Dynamisch',
  taeglich: 'Täglich',
  woechentlich: 'Wöchentlich',
};

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

// ---------------------------------------------------------------- Beträge

/** Gültige Fixkosten-Zeilen (Name und Betrag ausgefüllt). */
export function validFixedCosts(d: SetupData) {
  return d.fixedCosts.filter((c) => c.name.trim() && c.amount != null && c.amount > 0);
}

export function fixedTotal(d: SetupData): number {
  return validFixedCosts(d).reduce((sum, c) => sum + (c.amount ?? 0), 0);
}

/** Frei verfügbarer Betrag nach Fixkosten – das, was Vault verwaltet (Task 1.3). */
export function freeAmount(d: SetupData): number {
  return (d.income ?? 0) - fixedTotal(d);
}

/** Schrittweite der Topf-Regler in Prozent */
export const POT_PCT_STEP = 1;
/** So viel bleibt mindestens im Alltagsbudget, damit immer etwas ausgezahlt wird. */
export const MIN_BUDGET_PCT = 5;

const KIND_ORDER: PotKind[] = ['budget', 'reserve', 'custom'];

/**
 * Das Alltagsbudget ist der Ausgleichstopf: Es bekommt immer, was die anderen Töpfe übrig lassen.
 * So ergibt die Aufteilung stets genau 100 %. Fehlt es (alte Daten), wird es wieder angelegt.
 */
export function withBudgetRest(pots: Pot[]): Pot[] {
  let list = pots.some((p) => p.kind === 'budget') ? pots : [PRESET_POTS[0], ...pots];
  list = withColors(list);
  const others = list.filter((p) => p.kind !== 'budget').reduce((s, p) => s + p.pct, 0);
  return list
    .map((p) => (p.kind === 'budget' ? { ...p, pct: Math.max(0, 100 - others) } : p))
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

/** Vergibt fehlende Farben (ältere Stände): feste Farben für Voreinstellungen, freie für eigene Töpfe. */
function withColors(pots: Pot[]): Pot[] {
  const result: Pot[] = [];
  for (const p of pots) {
    if (p.color && LEGACY_POT_COLORS[p.color]) result.push({ ...p, color: LEGACY_POT_COLORS[p.color] });
    else if (p.color) result.push(p);
    else if (p.kind === 'budget') result.push({ ...p, color: BUDGET_COLOR });
    else if (p.kind === 'reserve') result.push({ ...p, color: RESERVE_COLOR });
    else result.push({ ...p, color: nextPotColor([...result, ...pots.filter((q) => q.color)]) });
  }
  return result;
}

/** Höchster Anteil, den ein Nicht-Alltagsbudget-Topf haben darf, ohne das Alltagsbudget unter das Minimum zu drücken. */
export function maxPotPct(pots: Pot[], id: string): number {
  const others = pots.filter((p) => p.kind !== 'budget' && p.id !== id).reduce((s, p) => s + p.pct, 0);
  return Math.max(0, 100 - MIN_BUDGET_PCT - others);
}

/** Betrag in Cent für einen Prozentanteil. */
export function pctOf(total: number, pct: number): number {
  return Math.round((total * pct) / 100);
}

export function hasPot(d: SetupData, kind: PotKind): boolean {
  return d.pots.some((p) => p.kind === kind);
}

/** Summe der Anteile einer Topfart (0, wenn der Topf entfernt wurde). */
export function potPct(d: SetupData, kind: PotKind): number {
  return d.pots.filter((p) => p.kind === kind).reduce((s, p) => s + p.pct, 0);
}

export function potsPctSum(d: SetupData): number {
  return d.pots.reduce((s, p) => s + p.pct, 0);
}

export function potsSumOk(d: SetupData): boolean {
  return Math.abs(potsPctSum(d) - 100) < 0.01;
}

export function reserveAmount(d: SetupData): number {
  return pctOf(freeAmount(d), potPct(d, 'reserve'));
}

/** Eigene Töpfe mit Namen und Anteil > 0. */
export function validPots(d: SetupData) {
  return d.pots.filter((p) => p.kind === 'custom' && p.name.trim() && p.pct > 0);
}

export function potsTotal(d: SetupData): number {
  const free = freeAmount(d);
  return validPots(d).reduce((sum, p) => sum + pctOf(free, p.pct), 0);
}

/** Alltagsbudget pro Monat: wird gesperrt und in Raten ausgezahlt. Bei 100 % bekommt es den Rundungsrest. */
export function dailyBudget(d: SetupData): number {
  const pct = potPct(d, 'budget');
  if (pct <= 0) return 0;
  return potsSumOk(d) ? freeAmount(d) - reserveAmount(d) - potsTotal(d) : pctOf(freeAmount(d), pct);
}

export function scheduleSum(s: Schedule): number {
  return s.dailyPct + s.weeklyPct + s.monthlyPct;
}

/** So viel bleibt mindestens für die Tagesrate. */
export const MIN_DAILY_PCT = 5;

/**
 * Die Tagesrate ist der Ausgleich: Sie bekommt, was Wochen- und Monatsrate übrig lassen.
 * Ältere Werte (z. B. aus festen Beträgen) werden dabei auf ganze Prozent gerundet.
 */
export function withDailyRest(s: Schedule): Schedule {
  const snap = (p: number) => Math.max(0, Math.round(p / POT_PCT_STEP) * POT_PCT_STEP);
  let weeklyPct = snap(s.weeklyPct);
  let monthlyPct = snap(s.monthlyPct);
  // Bei Altdaten über dem Limit zuerst die Monatsrate kürzen
  monthlyPct = Math.min(monthlyPct, 100 - MIN_DAILY_PCT - Math.min(weeklyPct, 100 - MIN_DAILY_PCT));
  weeklyPct = Math.min(weeklyPct, 100 - MIN_DAILY_PCT - monthlyPct);
  return { ...s, weeklyPct, monthlyPct, dailyPct: 100 - weeklyPct - monthlyPct };
}

/** Höchster Anteil für Wochen- bzw. Monatsrate, ohne die Tagesrate unter das Minimum zu drücken. */
export function maxRatePct(s: Schedule, key: 'weeklyPct' | 'monthlyPct' | 'dailyPct'): number {
  const other = key === 'weeklyPct' ? s.monthlyPct : s.weeklyPct;
  return Math.max(0, 100 - MIN_DAILY_PCT - other);
}

/** Anteile ergeben 100 % (mit Rundungstoleranz) und keiner ist negativ. */
export function scheduleValid(s: Schedule): boolean {
  return Math.abs(scheduleSum(s) - 100) < 0.01 && [s.dailyPct, s.weeklyPct, s.monthlyPct].every((p) => p >= -0.0001);
}

/** Höhe einer einzelnen Tages-, Wochen- und Monatsrate (Cent) für ein Alltagsbudget. */
export function ratesFor(budget: number, s: Schedule) {
  return {
    tag: Math.round((budget * s.dailyPct) / 100 / PERIOD_DAYS),
    woche: Math.round((budget * s.weeklyPct) / 100 / WEEKLY_PAYOUTS),
    monat: Math.round((budget * s.monthlyPct) / 100),
  };
}

/** Anteil am eingezahlten Betrag in Prozent, für die Anzeige der Regeln. */
export function shareOf(part: number, total: number): number {
  return total > 0 ? (part / total) * 100 : 0;
}

const pctFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
export const fmtPct = (p: number) => `${pctFormat.format(Math.abs(p) < 0.05 ? 0 : p)} %`;

// ---------------------------------------------------------------- Datum

export function stripTime(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function dateForDay(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

export function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

export function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function fromIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Nächster Eingangstag nach heute (heute selbst zählt nicht, da der Dauerauftrag erst eingerichtet wird). */
export function nextIncomeDate(day: number, today = new Date()): Date {
  const t = stripTime(today);
  let candidate = dateForDay(t.getFullYear(), t.getMonth(), day);
  if (candidate <= t) candidate = dateForDay(t.getFullYear(), t.getMonth() + 1, day);
  return candidate;
}

/** Die ersten n Termine mit diesem Wochentag ab (einschließlich) start. */
function nextWeekdays(start: Date, weekday: number, n: number): Date[] {
  const offset = (weekday - start.getDay() + 7) % 7;
  return Array.from({ length: n }, (_, i) => addDays(start, offset + i * 7));
}

// ---------------------------------------------------------------- Eingänge und Auszahlungen

export type PartKind = 'tag' | 'woche' | 'monat';

export interface PayoutPart {
  kind: PartKind;
  amount: number;
}

export interface Payout {
  date: Date;
  amount: number;
  parts: PayoutPart[];
}

export interface Deposit {
  date: Date;
  /** gesamter Eingang auf dem Vault-Konto */
  amount: number;
  budget: number;
  reserve: number;
  pots: { name: string; amount: number; color: string }[];
  extra: boolean;
}

/** Regulärer monatlicher Eingang per Dauerauftrag (Betrag nach Fixkosten). */
export function regularDeposit(d: SetupData, date: Date): Deposit {
  const free = freeAmount(d);
  return {
    date,
    amount: free,
    budget: dailyBudget(d),
    reserve: reserveAmount(d),
    pots: validPots(d).map((p) => ({ name: p.name.trim(), amount: pctOf(free, p.pct), color: p.color })),
    extra: false,
  };
}

/** Zusätzlicher Eingang: wird im selben Verhältnis wie der Monatsplan auf die Töpfe aufgeteilt. */
export function extraDeposit(d: SetupData, date: Date, amount: number): Deposit {
  const base = regularDeposit(d, date);
  const ratio = base.amount > 0 ? amount / base.amount : 0;
  const reserve = Math.round(base.reserve * ratio);
  const pots = base.pots.map((p) => ({ ...p, amount: Math.round(p.amount * ratio) }));
  const budget = amount - reserve - pots.reduce((s, p) => s + p.amount, 0);
  return { date, amount, budget, reserve, pots, extra: true };
}

/** Auszahlungen eines einzelnen Eingangs, verteilt ab Eingangstag. */
export function depositPayouts(dep: Deposit, cycle: Cycle, s: Schedule): Payout[] {
  const result: Payout[] = [];
  const add = (dates: Date[], total: number, kind: PartKind) => {
    if (total <= 0 || dates.length === 0) return;
    splitEven(total, dates.length).forEach((amount, i) => {
      result.push({ date: dates[i], amount, parts: [{ kind, amount }] });
    });
  };
  const days = Array.from({ length: PERIOD_DAYS }, (_, i) => addDays(dep.date, i));
  const weeks = nextWeekdays(dep.date, s.weekday, WEEKLY_PAYOUTS);

  switch (cycle) {
    case 'taeglich':
      add(days, dep.budget, 'tag');
      break;
    case 'woechentlich':
      add(weeks, dep.budget, 'woche');
      break;
    case 'dynamisch': {
      let daily = Math.round((dep.budget * s.dailyPct) / 100);
      const weekly = Math.round((dep.budget * s.weeklyPct) / 100);
      let monthly = dep.budget - daily - weekly;
      // Rundungsrest nicht als Mini-Monatsrate auszahlen, wenn der Monatsanteil 0 % ist
      if (s.monthlyPct < 0.0001) {
        daily += monthly;
        monthly = 0;
      }
      add(days, daily, 'tag');
      add(weeks, weekly, 'woche');
      // Monatsrate relativ zum Eingang dieser Einzahlung, nicht zu einem festen Monatstag
      add([addDays(dep.date, s.monthOffset)], monthly, 'monat');
      break;
    }
  }
  return mergePayouts(result);
}

/** Fasst Auszahlungen am selben Tag zusammen (z. B. Tages- und Wochenrate oder mehrere Eingänge). */
export function mergePayouts(list: Payout[]): Payout[] {
  const byDay = new Map<string, Payout>();
  for (const p of list) {
    const key = toIsoDate(p.date);
    const existing = byDay.get(key);
    if (!existing) {
      byDay.set(key, { date: p.date, amount: p.amount, parts: p.parts.map((x) => ({ ...x })) });
      continue;
    }
    existing.amount += p.amount;
    for (const part of p.parts) {
      const same = existing.parts.find((x) => x.kind === part.kind);
      if (same) same.amount += part.amount;
      else existing.parts.push({ ...part });
    }
  }
  const order: PartKind[] = ['tag', 'woche', 'monat'];
  return [...byDay.values()]
    .map((p) => ({ ...p, parts: p.parts.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export interface Plan {
  deposit: Deposit;
  start: Date;
  end: Date;
  payouts: Payout[];
}

function planFor(deposit: Deposit, cycle: Cycle, s: Schedule): Plan {
  const payouts = depositPayouts(deposit, cycle, s);
  // Ende = letzte tatsächliche Auszahlung (bei wöchentlich z. B. der 4. Freitag)
  const end = payouts.length ? payouts[payouts.length - 1].date : deposit.date;
  return { deposit, start: deposit.date, end, payouts };
}

/** Plan für den ersten regulären Eingang (Task 1.5). */
export function buildPlan(d: SetupData, cycle: Cycle, today = new Date()): Plan {
  return planFor(regularDeposit(d, nextIncomeDate(d.incomeDay ?? 1, today)), cycle, d.schedule);
}

/** Alle bekannten Eingänge: zusätzliche Einzahlungen und die nächsten regulären Eingänge. */
export function knownDeposits(d: SetupData, today = new Date(), regularCount = 2): Deposit[] {
  const first = nextIncomeDate(d.incomeDay ?? 1, today);
  const regular = Array.from({ length: regularCount }, (_, i) =>
    regularDeposit(d, i === 0 ? first : dateForDay(first.getFullYear(), first.getMonth() + i, d.incomeDay ?? 1)),
  );
  const extras = d.extraDeposits.map((e) => extraDeposit(d, fromIsoDate(e.date), e.amount));
  return [...extras, ...regular].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** Alle künftigen Auszahlungen aus allen Eingängen, je Tag zusammengefasst. */
export function upcomingPayouts(d: SetupData, today = new Date(), regularCount = 2): Payout[] {
  const cycle = d.cycle ?? 'dynamisch';
  const t = stripTime(today);
  const all = knownDeposits(d, today, regularCount).flatMap((dep) => depositPayouts(dep, cycle, d.schedule));
  return mergePayouts(all).filter((p) => p.date >= t);
}

export function depositEnd(dep: Deposit, d: SetupData): Date {
  return planFor(dep, d.cycle ?? 'dynamisch', d.schedule).end;
}

// ---------------------------------------------------------------- Zusammenfassung je Ratenart

export interface PartSummary {
  kind: PartKind;
  count: number;
  total: number;
  min: number;
  max: number;
}

export function summarizeParts(payouts: Payout[]): PartSummary[] {
  const map = new Map<PartKind, PartSummary>();
  for (const p of payouts) {
    for (const part of p.parts) {
      const s = map.get(part.kind) ?? { kind: part.kind, count: 0, total: 0, min: Infinity, max: 0 };
      s.count += 1;
      s.total += part.amount;
      s.min = Math.min(s.min, part.amount);
      s.max = Math.max(s.max, part.amount);
      map.set(part.kind, s);
    }
  }
  const order: PartKind[] = ['tag', 'woche', 'monat'];
  return order.filter((k) => map.has(k)).map((k) => map.get(k)!);
}

/** Wann wird diese Ratenart ausgezahlt? (für Beschriftungen) */
export function partWhen(kind: PartKind, d: SetupData): string {
  if (kind === 'tag') return 'jeden Tag';
  if (kind === 'woche') return `jeden ${WEEKDAYS[d.schedule.weekday]}`;
  return monthWhen(d.incomeDay, d.schedule.monthOffset);
}

/**
 * Tag im Monat, an dem die Monatsrate des regulären Gehaltseingangs kommt
 * (Eingangstag aus Schritt 1 + Abstand, z. B. 1. + 14 Tage = 15.).
 */
export function monthPayDay(incomeDay: number | null, offset: number, today = new Date()): number {
  return addDays(nextIncomeDate(incomeDay ?? 1, today), offset).getDate();
}

/** "am 15. des Monats" */
export function monthWhen(incomeDay: number | null, offset: number): string {
  return `am ${monthPayDay(incomeDay, offset)}. des Monats`;
}

/** "14 Tage nach Eingang", "1 Tag nach Eingang" bzw. "am Tag des Eingangs" */
export function offsetLabel(offset: number): string {
  if (offset === 0) return 'am Tag des Eingangs';
  return `${offset} ${offset === 1 ? 'Tag' : 'Tage'} nach Eingang`;
}

/**
 * Wählbare Tage für die Monatsrate innerhalb des 30-Tage-Zeitraums, nach Kalendertag sortiert
 * (startet beim 1.). Kommt ein Tag doppelt vor (kurzer Monat), zählt der frühere Termin.
 */
export function monthDayOptions(incomeDay: number | null, today = new Date()): { offset: number; day: number }[] {
  const start = nextIncomeDate(incomeDay ?? 1, today);
  const byDay = new Map<number, number>();
  for (let offset = 0; offset < PERIOD_DAYS; offset++) {
    const day = addDays(start, offset).getDate();
    if (!byDay.has(day)) byDay.set(day, offset);
  }
  return [...byDay.entries()].map(([day, offset]) => ({ day, offset })).sort((a, b) => a.day - b.day);
}

/** Wochen- und Monatsrate kommen beim dynamischen Plan zusätzlich zur Tagesrate. */
export function isOnTop(kind: PartKind, cycle: Cycle | null): boolean {
  return (cycle ?? 'dynamisch') === 'dynamisch' && kind !== 'tag';
}

export const PART_LABEL: Record<PartKind, string> = {
  tag: 'Tagesrate',
  woche: 'Wochenrate',
  monat: 'Monatsrate',
};

// ---------------------------------------------------------------- Formatierung

const longDate = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

export const fmtDate = (d: Date) => longDate.format(d);
export const fmtFullDate = (d: Date) => fullDate.format(d);

export function daysUntil(date: Date, today = new Date()): number {
  return Math.round((stripTime(date).getTime() - stripTime(today).getTime()) / 86_400_000);
}
