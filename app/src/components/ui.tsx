import { useEffect, useRef, useState, type ReactNode } from 'react';
import { centsToInput, parseEuro } from '../lib/money';

export const TOTAL_STEPS = 7;

// ---------------------------------------------------------------- Logo

/** Logo; fünfmaliges schnelles Antippen öffnet die Testleitung. */
export function Logo({ onSecret, small = false }: { onSecret?: () => void; small?: boolean }) {
  const taps = useRef<number[]>([]);
  const handle = () => {
    if (!onSecret) return;
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      onSecret();
    }
  };
  return (
    <div className={`logo ${small ? 'logo-small' : ''}`} onClick={handle} aria-label="Vault">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--brand)" />
        <circle cx="32" cy="32" r="15" fill="none" stroke="var(--accent)" strokeWidth="5" />
        <circle cx="32" cy="32" r="4" fill="var(--accent)" />
      </svg>
      <span>Vault</span>
    </div>
  );
}

// ---------------------------------------------------------------- Layout

interface StepLayoutProps {
  step: number;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  onBack: () => void;
  primary: { label: string; onClick: () => void; disabled?: boolean };
  secondary?: { label: string; onClick: () => void };
  hint?: ReactNode;
  /** Wird direkt über dem Hauptbutton angezeigt (z. B. Bestätigungs-Checkbox). */
  footerExtra?: ReactNode;
}

export function StepLayout({ step, title, lead, children, onBack, primary, secondary, hint, footerExtra }: StepLayoutProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [step]);

  return (
    <div className="screen">
      <header className="step-header">
        <button className="icon-btn" onClick={onBack} aria-label="Zurück">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="progress" aria-label={`Schritt ${step} von ${TOTAL_STEPS}`}>
          <div className="progress-label">
            Schritt {step} von {TOTAL_STEPS}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
          </div>
        </div>
      </header>

      <main className="content">
        <h1 ref={headingRef} tabIndex={-1}>
          {title}
        </h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </main>

      <footer className="action-bar">
        {hint && <div className="action-hint">{hint}</div>}
        {footerExtra}
        <button className="btn btn-primary" onClick={primary.onClick} disabled={primary.disabled}>
          {primary.label}
        </button>
        {secondary && (
          <button className="btn btn-ghost" onClick={secondary.onClick}>
            {secondary.label}
          </button>
        )}
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------- Eingaben

interface MoneyInputProps {
  value: number | null;
  onChange: (cents: number | null) => void;
  label?: string;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
  compact?: boolean;
}

/** Betragsfeld mit Komma-Eingabe und €-Suffix. */
export function MoneyInput({ value, onChange, label, placeholder = '0', autoFocus, id, compact }: MoneyInputProps) {
  const [text, setText] = useState(() => centsToInput(value));
  const lastEmitted = useRef<number | null>(value);

  // Externe Änderungen (z. B. Vorschlag übernommen) übernehmen, ohne die Eingabe beim Tippen zu stören.
  useEffect(() => {
    if (value !== lastEmitted.current) {
      setText(centsToInput(value));
      lastEmitted.current = value;
    }
  }, [value]);

  const invalid = text.trim() !== '' && parseEuro(text) == null;

  return (
    <div className={`field ${compact ? 'field-compact' : ''}`}>
      {label && <label htmlFor={id}>{label}</label>}
      <div className={`money-input ${invalid ? 'invalid' : ''}`}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          autoFocus={autoFocus}
          aria-invalid={invalid}
          onChange={(e) => {
            setText(e.target.value);
            const cents = parseEuro(e.target.value);
            lastEmitted.current = cents;
            onChange(cents);
          }}
        />
        <span className="suffix">€</span>
      </div>
      {invalid && !compact && <div className="error">Bitte einen Betrag wie 12,50 eingeben.</div>}
    </div>
  );
}

export function Info({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="info">
      <summary>{title}</summary>
      <div className="info-body">{children}</div>
    </details>
  );
}

export function Row({ label, value, strong, muted }: { label: ReactNode; value: ReactNode; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`row ${strong ? 'row-strong' : ''} ${muted ? 'row-muted' : ''}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function LockIcon() {
  return (
    <svg className="inline-icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function KeyIcon() {
  return (
    <svg className="inline-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="8" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 12h9M18 12v3M21 12v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
