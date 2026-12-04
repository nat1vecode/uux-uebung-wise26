export type Cycle = 'dynamisch' | 'taeglich' | 'woechentlich';

export const CYCLES: Cycle[] = ['dynamisch', 'taeglich', 'woechentlich'];

/** Einstellungen für den dynamischen Plan und den Auszahlungstag der wöchentlichen Raten. */
export interface Schedule {
  /**
   * Anteile des Alltagsbudgets in Prozent (Summe 100). Nur Prozent, damit die Regeln für jeden
   * eingezahlten Betrag gelten. Wochen- und Monatsrate kommen zusätzlich zur Tagesrate.
   */
  dailyPct: number;
  weeklyPct: number;
  monthlyPct: number;
  /** Wochentag der Wochenraten, 0 = Sonntag … 6 = Samstag */
  weekday: number;
  /** Monatsrate so viele Tage nach jedem Geldeingang (0–29), unabhängig von weiteren Einzahlungen */
  monthOffset: number;
}

export const defaultSchedule: Schedule = {
  dailyPct: 60,
  weeklyPct: 20,
  monthlyPct: 20,
  weekday: 5,
  monthOffset: 14,
};

/** Zusätzliche Einzahlung nach der Einrichtung (z. B. Geldgeschenk). */
export interface ExtraDeposit {
  id: string;
  /** Datum als YYYY-MM-DD */
  date: string;
  /** Cent */
  amount: number;
  /** Aufteilung zum Zeitpunkt der Einzahlung – spätere Änderungen an den Töpfen gelten erst für neue Einzahlungen */
  pots?: Pot[];
}

/**
 * Vorzeitige Auszahlung aus einem gesperrten Topf. Die Vertrauensperson bekommt einen Link per Mail/SMS
 * und erteilt darüber die Freigabe; danach wird der Betrag ausgezahlt.
 */
export interface Release {
  id: string;
  potId: string;
  /** Name des Topfs beim Anfragen (bleibt lesbar, falls der Topf später umbenannt wird) */
  potName: string;
  /** Cent */
  amount: number;
  reason: string;
  /** YYYY-MM-DD */
  requestedAt: string;
  status: 'angefragt' | 'freigegeben';
  /** YYYY-MM-DD, Tag der Freigabe und Auszahlung */
  releasedAt?: string;
}

export interface FixedCost {
  id: string;
  name: string;
  /** Cent */
  amount: number | null;
}

export type PotKind = 'budget' | 'reserve' | 'custom';

/**
 * Topf, in den jede Einzahlung anteilig fließt. Alltagsbudget und Rücklagen sind voreingestellt,
 * lassen sich aber wie eigene Töpfe entfernen. Nur Prozent – so gilt die Aufteilung für jeden Betrag.
 */
export interface Pot {
  id: string;
  kind: PotKind;
  name: string;
  /** Anteil am frei verfügbaren Betrag in Prozent (5er-Schritte) */
  pct: number;
  /** Eigene Farbe des Topfs (Balken, Punkt, Regler); bleibt beim Entfernen anderer Töpfe gleich */
  color: string;
}

export const BUDGET_COLOR = '#22a874';
export const RESERVE_COLOR = '#3d86f0';
/**
 * Farben für eigene Töpfe in fester Reihenfolge (nie zyklisch). Zusammen mit Grün und Blau
 * geprüft (dataviz-Validator, dunkel auf #141416): Helligkeitsband, Sättigung,
 * Farbsehschwäche ΔE ≥ 10, Normalsicht ΔE ≥ 15, Kontrast ≥ 3:1.
 */
export const CUSTOM_POT_COLORS = ['#e8702a', '#8f6ff0', '#c4960e', '#e0508c', '#6a9f26'];

/** Frühere (helle) Topf-Farben → gleiche Farbe im dunklen Design, für gespeicherte Stände */
export const LEGACY_POT_COLORS: Record<string, string> = {
  '#1f8a70': BUDGET_COLOR,
  '#3d6fb6': RESERVE_COLOR,
  '#c77d2e': '#e8702a',
  '#7b5cc4': '#8f6ff0',
  '#a8901a': '#c4960e',
  '#c2477f': '#e0508c',
  '#6b7f1f': '#6a9f26',
};
/** Höchstens so viele eigene Töpfe, wie es unterscheidbare Farben gibt */
export const MAX_CUSTOM_POTS = CUSTOM_POT_COLORS.length;

export const PRESET_POTS: Pot[] = [
  { id: 'budget', kind: 'budget', name: 'Alltagsbudget', pct: 90, color: BUDGET_COLOR },
  { id: 'reserve', kind: 'reserve', name: 'Rücklagen', pct: 10, color: RESERVE_COLOR },
];

/** Erste noch freie Farbe für einen neuen eigenen Topf. */
export function nextPotColor(pots: Pot[]): string {
  return CUSTOM_POT_COLORS.find((c) => !pots.some((p) => p.color === c)) ?? CUSTOM_POT_COLORS[0];
}

export interface SetupData {
  /** Monatliche Einnahmen in Cent (Task 1.1) */
  income: number | null;
  /** Tag des Monats, an dem das Geld eingeht (Task 1.1) */
  incomeDay: number | null;
  /** Task 1.2 */
  fixedCosts: FixedCost[];
  /** Aufteilung des frei verfügbaren Betrags auf Töpfe (Task 1.3) */
  pots: Pot[];
  /** Task 1.4 – dynamisch ist vorausgewählt */
  cycle: Cycle | null;
  schedule: Schedule;
  /** Task 1.5 abgeschlossen */
  planChecked: boolean;
  /** Task 1.6: E-Mail-Adresse oder Handynummer der Vertrauensperson (Freigaben kommen per Link) */
  trustedContact: string;
  /** Task 1.7 */
  lockAccepted: boolean;
  completed: boolean;
  /** Tag der abgeschlossenen Einrichtung (YYYY-MM-DD); ab da laufen die Lastschriften */
  setupDate: string | null;
  /**
   * SEPA-Lastschriftmandat: Vault zieht am Geldeingangstag ein. Ohne Mandat überweist man selbst.
   * `from` = erster Geldeingang, ab dem die letzte Änderung gilt (null = seit der Einrichtung).
   */
  mandate: { active: boolean; from: string | null };
  /** Angepasster Lastschriftbetrag: gilt ab dem Geldeingang `from` (YYYY-MM-DD); null = Einnahmen − Fixkosten */
  standingOrder: { amount: number; from: string } | null;
  /** Einzahlungen nach der Einrichtung (Übersicht) */
  extraDeposits: ExtraDeposit[];
  /** Angefragte und erteilte Freigaben gesperrter Töpfe */
  releases: Release[];
}

export const emptySetup: SetupData = {
  income: null,
  incomeDay: null,
  fixedCosts: [],
  pots: PRESET_POTS,
  cycle: 'dynamisch',
  schedule: defaultSchedule,
  planChecked: false,
  trustedContact: '',
  lockAccepted: false,
  completed: false,
  setupDate: null,
  mandate: { active: true, from: null },
  standingOrder: null,
  extraDeposits: [],
  releases: [],
};

let idCounter = 0;
export function newId(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter}`;
}
