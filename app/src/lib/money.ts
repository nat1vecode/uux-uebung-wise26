// Alle Beträge werden intern in Cent (Ganzzahl) gespeichert,
// damit beim Aufteilen keine Rundungsfehler entstehen.

const euroFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

export function euro(cents: number): string {
  return euroFormat.format(cents / 100);
}

/** Liest Eingaben wie "12", "12,5", "12,50", "1.250", "1.250,00" oder "12.50". */
export function parseEuro(input: string): number | null {
  let s = input.trim().replace(/\s|€/g, '');
  if (!s) return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export function centsToInput(cents: number | null): string {
  if (cents == null) return '';
  if (cents % 100 === 0) return String(cents / 100);
  return (cents / 100).toFixed(2).replace('.', ',');
}

/** Teilt einen Betrag in n Raten, deren Summe exakt dem Betrag entspricht. */
export function splitEven(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}
