import { splitEven } from './money';
import type { CustomPot, Cycle, Schedule, SetupData } from './types';

/** Jeder Eingang wird ab dem Eingangstag auf diese Anzahl Tage verteilt. */
export const PERIOD_DAYS = 30;
/** Anzahl Wochenraten pro Eingang */
export const WEEKLY_PAYOUTS = 4;

export const CYCLE_LABEL: Record<Cycle, string> = {
  dynamisch: 'Dynamisch',
  taeglich: 'Täglich',
  woechentlich: 'Wöchentlich',
  monatlich: 'Monatlich',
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

/** Vorschlag: 10 % des frei verfügbaren Betrags als Rücklage, auf 5 € gerundet. */
export function suggestedReserve(free: number): number {
  if (free <= 0) return 0;
  return Math.round((free * 0.1) / 500) * 500;
}

export function reserveAmount(d: SetupData): number {
  return d.reserveTouched && d.reserve != null ? d.reserve : suggestedReserve(freeAmount(d));
}

export function potAmount(pot: CustomPot, free: number): number {
  if (pot.value == null) return 0;
  return pot.mode === 'betrag' ? pot.value : Math.round((free * pot.value) / 100);
}

export function validPots(d: SetupData) {
  return d.customPots.filter((p) => p.name.trim() && p.value != null && p.value > 0);
}

export function potsTotal(d: SetupData): number {
  const free = freeAmount(d);
  return validPots(d).reduce((sum, p) => sum + potAmount(p, free), 0);
}

/** Alltagsbudget pro Monat: wird gesperrt und in Raten ausgezahlt. */
export function dailyBudget(d: SetupData): number {
  return freeAmount(d) - reserveAmount(d) - potsTotal(d);
}

export function scheduleSum(s: Schedule): number {
  return s.dailyPct + s.weeklyPct + s.monthlyPct;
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

/** Rechnet feste Tages- und Wochenraten in Anteile um; die Monatsrate ist der Rest. */
export function scheduleFromRates(budget: number, s: Schedule, dayCents: number, weekCents: number): Schedule {
  if (budget <= 0) return s;
  const dailyPct = ((dayCents * PERIOD_DAYS) / budget) * 100;
  const weeklyPct = ((weekCents * WEEKLY_PAYOUTS) / budget) * 100;
  return { ...s, dailyPct, weeklyPct, monthlyPct: 100 - dailyPct - weeklyPct };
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

/** Nächster Monatstag ab (einschließlich) start. */
function nextMonthDay(start: Date, day: number): Date {
  const thisMonth = dateForDay(start.getFullYear(), start.getMonth(), day);
  return thisMonth >= start ? thisMonth : dateForDay(start.getFullYear(), start.getMonth() + 1, day);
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
  pots: { name: string; amount: number }[];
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
    pots: validPots(d).map((p) => ({ name: p.name.trim(), amount: potAmount(p, free) })),
    extra: false,
  };
}

/** Zusätzlicher Eingang: wird im selben Verhältnis wie der Monatsplan auf die Töpfe aufgeteilt. */
export function extraDeposit(d: SetupData, date: Date, amount: number): Deposit {
  const base = regularDeposit(d, date);
  const ratio = base.amount > 0 ? amount / base.amount : 0;
  const reserve = Math.round(base.reserve * ratio);
  const pots = base.pots.map((p) => ({ name: p.name, amount: Math.round(p.amount * ratio) }));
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
    case 'monatlich':
      add([dep.date], dep.budget, 'monat');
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
      add([nextMonthDay(dep.date, s.monthDay)], monthly, 'monat');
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
  return d.cycle === 'monatlich' ? 'am Tag des Eingangs' : `am ${d.schedule.monthDay}. des Monats`;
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
