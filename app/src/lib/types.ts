export type Cycle = 'dynamisch' | 'taeglich' | 'woechentlich' | 'monatlich';

/** Einstellungen für den dynamischen Plan und den Auszahlungstag der wöchentlichen Raten. */
export interface Schedule {
  /**
   * Eingabeart beim Anpassen. Gespeichert werden immer Anteile, damit die Regeln für jeden
   * eingezahlten Betrag gelten; feste Beträge werden anhand des Rechenbeispiels umgerechnet.
   */
  mode: 'betrag' | 'prozent';
  /** Anteile des Alltagsbudgets in Prozent (Summe 100, Kommazahlen erlaubt) */
  dailyPct: number;
  weeklyPct: number;
  monthlyPct: number;
  /** Wochentag der Wochenraten, 0 = Sonntag … 6 = Samstag */
  weekday: number;
  /** Tag im Monat für die Monatsrate (1–28) */
  monthDay: number;
}

export const defaultSchedule: Schedule = {
  mode: 'betrag',
  dailyPct: 60,
  weeklyPct: 20,
  monthlyPct: 20,
  weekday: 5,
  monthDay: 15,
};

/** Zusätzliche Einzahlung nach der Einrichtung (z. B. Geldgeschenk). */
export interface ExtraDeposit {
  id: string;
  /** Datum als YYYY-MM-DD */
  date: string;
  /** Cent */
  amount: number;
}

export interface FixedCost {
  id: string;
  name: string;
  /** Cent */
  amount: number | null;
}

export interface CustomPot {
  id: string;
  name: string;
  mode: 'betrag' | 'prozent';
  /** Cent bei mode 'betrag', Prozent (z. B. 10) bei mode 'prozent' */
  value: number | null;
}

export interface SetupData {
  /** Monatliche Einnahmen in Cent (Task 1.1) */
  income: number | null;
  /** Tag des Monats, an dem das Geld eingeht (Task 1.1) */
  incomeDay: number | null;
  /** Task 1.2 */
  fixedCosts: FixedCost[];
  /** Rücklagen pro Monat in Cent; nur gültig, wenn reserveTouched (sonst Vorschlag) */
  reserve: number | null;
  reserveTouched: boolean;
  /** Optionale eigene Töpfe (Task 1.3/1.4) */
  customPots: CustomPot[];
  /** Task 1.4 */
  cycle: Cycle | null;
  schedule: Schedule;
  /** Task 1.5 abgeschlossen */
  planChecked: boolean;
  /** Task 1.6 */
  trustedName: string;
  trustedContact: string;
  /** Task 1.7 */
  lockAccepted: boolean;
  completed: boolean;
  /** Einzahlungen nach der Einrichtung (Übersicht) */
  extraDeposits: ExtraDeposit[];
}

export const emptySetup: SetupData = {
  income: null,
  incomeDay: null,
  fixedCosts: [],
  reserve: null,
  reserveTouched: false,
  customPots: [],
  cycle: null,
  schedule: defaultSchedule,
  planChecked: false,
  trustedName: '',
  trustedContact: '',
  lockAccepted: false,
  completed: false,
  extraDeposits: [],
};

let idCounter = 0;
export function newId(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}
