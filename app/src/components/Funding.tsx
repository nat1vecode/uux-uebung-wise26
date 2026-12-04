import { Collapse, Row, Tabs } from './ui';

export type FundingMode = 'lastschrift' | 'selbst';

/** Auswahl: Vault zieht per SEPA-Lastschrift ein oder man überweist selbst. */
export function FundingTabs({ value, onChange }: { value: FundingMode; onChange: (m: FundingMode) => void }) {
  return (
    <Tabs
      label="So kommt dein Geld zu Vault"
      value={value}
      onChange={onChange}
      tabs={[
        { id: 'lastschrift', label: 'SEPA-Lastschrift' },
        { id: 'selbst', label: 'Selbst überweisen' },
      ]}
    />
  );
}

/** Auswahl mit kurzer Erklärung je Variante (Schritt 7). */
export function FundingChoice({
  debit,
  amount,
  day,
  onChange,
}: {
  debit: boolean;
  amount: string;
  day: number;
  onChange: (debit: boolean) => void;
}) {
  return (
    <>
      <FundingTabs value={debit ? 'lastschrift' : 'selbst'} onChange={(m) => onChange(m === 'lastschrift')} />
      <Collapse open={debit}>
        <p className="help-text funding-text">
          Vault zieht {amount} jeden Monat am {day}. per SEPA-Lastschrift von deinem Girokonto ein. Das Mandat kannst du
          jederzeit beenden.
        </p>
      </Collapse>
      <Collapse open={!debit}>
        <p className="help-text funding-text">
          Kein Mandat: Du überweist selbst auf dein Vault-Einzahlkonto, zum Beispiel per Dauerauftrag. Was bis zum {day}.
          eingeht, wird ab da ausgezahlt.
        </p>
      </Collapse>
    </>
  );
}

/** Kontodaten für eigene Überweisungen (Platzhalter-IBAN im Prototyp). */
export function DepositAccountRows() {
  return (
    <>
      <Row label="Empfänger" value="Vault Einzahlkonto" />
      <Row label="IBAN" value={<span className="mono">DE00 0000 0000 0000 0000 01</span>} />
      <Row label="Verwendungszweck" value="Einzahlung" />
    </>
  );
}
