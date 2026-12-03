import { dailyBudget, freeAmount, scheduleValid } from './plan';
import type { SetupData } from './types';

/** Ist Schritt n (1–7) vollständig ausgefüllt? */
export function stepComplete(n: number, d: SetupData): boolean {
  switch (n) {
    case 1:
      return d.income != null && d.income > 0 && d.incomeDay != null;
    case 2:
      return fixedCostsValid(d) && freeAmount(d) > 0;
    case 3:
      return potsValid(d) && dailyBudget(d) > 0;
    case 4:
      return d.cycle != null && (d.cycle !== 'dynamisch' || scheduleValid(d.schedule));
    case 5:
      return d.planChecked;
    case 6:
      return trustedValid(d);
    case 7:
      return d.completed;
    default:
      return false;
  }
}

/** Höchster Schritt, der aufgerufen werden darf (alle vorherigen sind vollständig). */
export function maxReachableStep(d: SetupData): number {
  let n = 1;
  while (n < 7 && stepComplete(n, d)) n += 1;
  return n;
}

/** Zeilen sind gültig, wenn sie leer oder vollständig sind (Name und Betrag). */
export function fixedCostsValid(d: SetupData): boolean {
  return d.fixedCosts.every((c) => {
    const hasName = c.name.trim().length > 0;
    const hasAmount = c.amount != null && c.amount > 0;
    return hasName === hasAmount;
  });
}

export function potsValid(d: SetupData): boolean {
  return d.customPots.every((p) => {
    const hasName = p.name.trim().length > 0;
    const hasValue = p.value != null && p.value > 0 && (p.mode === 'betrag' || p.value <= 100);
    return hasName === hasValue;
  });
}

export function contactValid(contact: string): boolean {
  const c = contact.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return true;
  return /^\+?[\d\s/()-]{6,}$/.test(c) && c.replace(/\D/g, '').length >= 6;
}

export function trustedValid(d: SetupData): boolean {
  return d.trustedName.trim().length > 0 && contactValid(d.trustedContact);
}
