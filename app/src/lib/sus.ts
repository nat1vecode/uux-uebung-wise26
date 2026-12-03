/**
 * System Usability Scale (Brooke, 1996), deutsche Fassung nach Rummel (2016).
 * Skala 1 = "stimme überhaupt nicht zu" bis 5 = "stimme voll zu".
 */
export const SUS_ITEMS = [
  'Ich denke, dass ich das System gerne häufig benutzen würde.',
  'Ich fand das System unnötig komplex.',
  'Ich fand das System einfach zu benutzen.',
  'Ich glaube, ich würde die Hilfe einer technisch versierten Person benötigen, um das System benutzen zu können.',
  'Ich fand, die verschiedenen Funktionen in diesem System waren gut integriert.',
  'Ich denke, das System enthielt zu viele Inkonsistenzen.',
  'Ich kann mir vorstellen, dass die meisten Menschen den Umgang mit diesem System sehr schnell lernen.',
  'Ich fand das System sehr umständlich zu nutzen.',
  'Ich fühlte mich bei der Benutzung des Systems sehr sicher.',
  'Ich musste eine Menge lernen, bevor ich anfangen konnte, das System zu verwenden.',
];

/** SUS-Wert 0–100: ungerade Items (x−1), gerade Items (5−x), Summe × 2,5. */
export function susScore(answers: number[]): number {
  const sum = answers.reduce((acc, x, i) => acc + (i % 2 === 0 ? x - 1 : 5 - x), 0);
  return sum * 2.5;
}
