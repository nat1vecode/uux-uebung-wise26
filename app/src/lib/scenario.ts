import { fixedTotal } from './plan';
import type { SetupData } from './types';

/**
 * Testszenario mit fiktiven Daten (siehe Living Document, Abschnitt "Messung"):
 * Die Testpersonen geben keine eigenen Finanzdaten an.
 */
export const SCENARIO = {
  income: 90_000, // 900 €
  incomeDay: 1,
  fixedCosts: [
    { name: 'Miete', amount: 40_000 },
    { name: 'Strom', amount: 3_000 },
    { name: 'Gas', amount: 2_000 },
    { name: 'Fitnessstudio', amount: 2_500 },
    { name: 'Streaming-Abo', amount: 1_000 },
  ],
  trustedName: 'Lena Schmidt',
  trustedContact: 'lena.schmidt@example.com',
};

export const SCENARIO_FIXED_TOTAL = SCENARIO.fixedCosts.reduce((s, c) => s + c.amount, 0);

export const SCENARIO_TEXT = [
  'Stell dir vor, du studierst und möchtest dein Geld für den Monat besser einteilen. Dafür richtest du die App Vault ein.',
  'Jeden Monat kommen am 1. insgesamt 900 € auf deinem Konto an (von deinen Eltern und aus deinem Minijob).',
  'Davon gehen jeden Monat feste Kosten ab: Miete 400 €, Strom 30 €, Gas 20 €, Fitnessstudio 25 € und ein Streaming-Abo für 10 €.',
  'Als Vertrauensperson möchtest du deine Mitbewohnerin Lena Schmidt einladen (E-Mail: lena.schmidt@example.com).',
  'Aufgabe: Richte Vault so ein, dass es zu deiner Situation passt. Wenn du fertig bist, sag kurz Bescheid.',
];

export interface Criterion {
  label: string;
  ok: boolean;
}

/** Prüft, ob die Einrichtung zum Szenario passt (Grundlage für Z2, Erfolgsquote). */
export function checkScenario(d: SetupData | undefined): Criterion[] {
  if (!d) return [{ label: 'Einrichtung abgeschlossen', ok: false }];
  return [
    { label: 'Einnahmen 900 €', ok: d.income === SCENARIO.income },
    { label: 'Eingangstag 1.', ok: d.incomeDay === SCENARIO.incomeDay },
    { label: 'Fixkosten gesamt 485 €', ok: fixedTotal(d) === SCENARIO_FIXED_TOTAL },
    // Jeder Auszahlungsplan zählt als Erfolg – das Szenario gibt keinen vor.
    { label: 'Auszahlungsplan gewählt (beliebig)', ok: d.cycle != null },
    { label: 'Auszahlungsplan geprüft', ok: d.planChecked },
    {
      label: 'Vertrauensperson eingetragen',
      ok: d.trustedName.trim().length > 0 && d.trustedContact.trim().length > 0,
    },
    { label: 'Einrichtung bestätigt', ok: d.completed },
  ];
}
