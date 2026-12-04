import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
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
    // Wortmarke wie im Vault-Projekt (Shrikhand, lokal eingebunden)
    <div className={`wordmark ${small ? 'wordmark-small' : ''}`} onClick={handle}>
      Vault
    </div>
  );
}

// ---------------------------------------------------------------- Beträge

/** Großer Betrag im Neo-Banking-Stil: Euro groß, Cent und Währung kleiner ("26,25 €"). */
export function BigAmount({ text }: { text: string }) {
  const m = text.match(/^(.*?)(,\d+)?(\s*€)$/);
  if (!m) return <>{text}</>;
  return (
    <>
      {m[1]}
      <span className="cents">
        {m[2] ?? ''}
        {m[3]}
      </span>
    </>
  );
}

// ---------------------------------------------------------------- Regler

/** Rastpunkte (in %) – die Linie ist dort unterbrochen und mit einem Punkt markiert */
const DETENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
/** Einrastzone um jeden Zehnerwert (in %). Kleiner als 1, damit z. B. 9 % und 11 % erreichbar bleiben. */
const SNAP_ZONE = 0.75;
/** Maße in px: Griff (muss zu --th im CSS passen), Lücke an jedem Rastpunkt */
const THUMB = 22;
const GAP = 8;
/**
 * Rastpunkte wachsen, wenn sich der Griff nähert: ab GROW_FROM % Abstand, voll groß ab GROW_FULL %
 * (dann berührt der 22-px-Griff den Punkt gerade; näher liegt der Punkt unter dem Griff). 4 px → 7 px.
 */
const GROW_FROM = 8;
const GROW_FULL = 4;
const GROW_MAX = 0.75;

/** So viel größer wird der Griff, wenn er genau auf einer 10-%-Stufe steht */
const THUMB_DETENT_SCALE = 1.3;

/** Größe eines Rastpunkts (Faktor) je nach Abstand des Griffs */
export function tickScale(value: number, detent: number): number {
  const dist = Math.abs(value - detent);
  if (dist >= GROW_FROM) return 1;
  if (dist <= GROW_FULL) return 1 + GROW_MAX;
  return 1 + (GROW_MAX * (GROW_FROM - dist)) / (GROW_FROM - GROW_FULL);
}

/** Stufenloser Rohwert → ganze Prozent; nah an einem Zehnerwert rastet er dort ein. */
export function snapToDetent(raw: number): number {
  const nearest = Math.round(raw / 10) * 10;
  return Math.abs(raw - nearest) <= SNAP_ZONE ? nearest : Math.round(raw);
}

interface DetentSliderProps {
  value: number;
  /** Farbe der Füllung */
  color: string;
  /** Höchster erlaubter Wert; darüber ist die Linie schraffiert. Die Skala bleibt 0–100. */
  max?: number;
  label?: string;
  /** Ohne onChange: reine Anzeige ohne Griff (z. B. für den Rest-Topf) */
  onChange?: (value: number) => void;
}

/**
 * Prozent-Regler 0–100: jeder ganze Prozentwert ist erreichbar, an jedem Zehnerwert rastet er leicht ein.
 * Die Linie ist an den Rastpunkten unterbrochen und dort mit einem Punkt markiert. Beim Ziehen zeigt eine
 * Blase den Wert. Pfeiltasten: ±1 %, Bild↑/↓: ±10 %.
 */
export function DetentSlider({ value, color, max = 100, label, onChange }: DetentSliderProps) {
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [dragging]);

  // Breite messen: Segmente, Punkte und Füllung werden in px gesetzt, damit alles exakt zum Griff passt.
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const set = (v: number) => onChange?.(Math.max(0, Math.min(v, max)));
  /** Mitte des Griffs bei Wert p (0–100), wie beim nativen Range-Input */
  const pos = (p: number) => THUMB / 2 + ((width - THUMB) * p) / 100;
  const fillEnd = pos(value);
  const availEnd = pos(Math.max(value, max));
  const bounds = [0, ...DETENTS, 100];

  return (
    <div
      ref={ref}
      className={`slider ${onChange ? '' : 'slider-static'}`}
      style={{ '--c': color } as CSSProperties}
      aria-hidden={onChange ? undefined : true}
    >
      {width > 0 &&
        bounds.slice(0, -1).map((from, i) => {
          // Segment zwischen zwei Rastpunkten; außen bis an den Rand, innen mit halber Lücke Abstand
          const left = i === 0 ? 0 : pos(from) + GAP / 2;
          const right = i === bounds.length - 2 ? width : pos(bounds[i + 1]) - GAP / 2;
          const w = right - left;
          const fill = Math.max(0, Math.min(w, fillEnd - left));
          const avail = Math.max(0, Math.min(w, availEnd - left));
          return (
            <span
              key={from}
              className="slider-seg"
              style={{ left, width: w, '--avail': `${avail}px` } as CSSProperties}
            >
              {fill > 0 && <span className="slider-fill" style={{ width: fill }} />}
            </span>
          );
        })}
      {width > 0 &&
        DETENTS.map((d) => (
          <span
            key={d}
            className={`slider-tick ${d <= value ? 'on' : ''} ${d > max ? 'off' : ''}`}
            // Nur bei bedienbaren Reglern wächst der Punkt, dem sich der Griff nähert
            style={{ left: pos(d), '--ts': onChange ? tickScale(value, d) : 1 } as CSSProperties}
          />
        ))}
      {onChange && dragging && (
        <span className="slider-bubble" style={{ left: fillEnd }} aria-hidden="true">
          {value} %
        </span>
      )}
      {onChange && (
        <input
          type="range"
          className="slider-input"
          // Griff wird auf einer 10-%-Stufe größer
          style={{ '--thumb-scale': DETENTS.includes(value) ? THUMB_DETENT_SCALE : 1 } as CSSProperties}
          min={0}
          max={100}
          step="any"
          value={value}
          aria-label={label}
          aria-valuetext={`${value} Prozent`}
          onPointerDown={() => setDragging(true)}
          onBlur={() => setDragging(false)}
          onKeyDown={(e) => {
            const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
            if (delta != null) {
              e.preventDefault();
              set(value + delta);
            } else if (e.key === 'Home' || e.key === 'End') {
              e.preventDefault();
              set(e.key === 'Home' ? 0 : max);
            }
          }}
          onChange={(e) => set(snapToDetent(Number(e.target.value)))}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Layout

/**
 * Fortschritt als Bubbles mit dünnen Verbindungslinien. Die Linien halten Abstand zu den Bubbles.
 * Aktueller Schritt: breitere Bubble mit „Schritt X“. Alle Schritte links davon: weiß ausgefüllt.
 */
let lastShownStep: number | null = null;

/** Bubble-Größe in px nach Abstand zum aktuellen Schritt (Index = Abstand; 0 = aktuell, regelt das CSS). */
const BUBBLE_SIZE = [30, 24, 21, 19, 17, 16, 15];

function StepBubbles({ current }: { current: number }) {
  // Jeder Schritt ist ein eigener Bildschirm. Damit die Bubbles trotzdem auf- und zugehen, startet die Anzeige
  // beim zuletzt gezeigten Schritt und wechselt erst nach dem ersten Bild zum aktuellen.
  const [shown, setShown] = useState(() => lastShownStep ?? current);
  useEffect(() => {
    lastShownStep = current;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShown(current));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [current]);

  const steps = Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1);
  return (
    <ol className="steps" aria-label={`Schritt ${current} von ${TOTAL_STEPS}`}>
      {steps.map((n) => {
        const done = n < shown;
        const active = n === shown;
        return (
          <Fragment key={n}>
            {n > 1 && <li className={`step-line ${n <= shown ? 'done' : ''}`} aria-hidden="true" />}
            <li
              className={`step-bubble ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              style={{ '--s': `${BUBBLE_SIZE[Math.abs(n - shown)]}px` } as CSSProperties}
              aria-current={n === current ? 'step' : undefined}
              aria-label={`Schritt ${n}${done ? ', fertig' : ''}`}
            >
              <span className="step-word" aria-hidden="true">
                Schritt&nbsp;
              </span>
              {n}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

interface StepLayoutProps {
  step: number;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  onBack: () => void;
  primary: { label: string; onClick: () => void; disabled?: boolean };
  secondary?: { label: string; onClick: () => void };
  /** Schmaler Stift-Button links neben dem Haupt-Button (z. B. „Plan ändern“); label dient als Bedienhilfe-Name */
  edit?: { label: string; onClick: () => void };
  hint?: ReactNode;
  /** Wird direkt über dem Hauptbutton angezeigt (z. B. Bestätigungs-Checkbox). */
  footerExtra?: ReactNode;
}

export function StepLayout({ step, title, lead, children, onBack, primary, secondary, edit, hint, footerExtra }: StepLayoutProps) {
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
        <StepBubbles current={step} />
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
        <div className="action-row">
          {edit && (
            <button className="btn btn-icon" onClick={edit.onClick} aria-label={edit.label} title={edit.label}>
              <PencilIcon />
            </button>
          )}
          <button className="btn btn-primary" onClick={primary.onClick} disabled={primary.disabled}>
            {primary.label}
          </button>
        </div>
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

/** Ausklappbare Erklärung; fährt wie die Anpassen-Bereiche animiert auf und zu. */
export function Info({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className={`info ${open ? 'open' : ''}`}>
      <button className="info-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
        <svg className="info-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {title}
      </button>
      <Collapse open={open} id={bodyId}>
        <div className="info-body">{children}</div>
      </Collapse>
    </div>
  );
}

/** Stift-Symbol für „Anpassen“ und „Ändern“ */
export function PencilIcon() {
  return (
    <svg className="inline-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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

/** Einfaches Linien-Symbol (24er Raster, Strichstärke 2). */
function StrokeIcon({ d, className = 'inline-icon' }: { d: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Offenes Schloss: Freigabe eines gesperrten Topfs */
export const UnlockIcon = () => <StrokeIcon d="M5 11h14v9H5zM8 11V8a4 4 0 017.7-1.5" />;
/** Person mit Haken: Vertrauensperson mit Freigaberechten */
export const TrustIcon = () => <StrokeIcon d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 016-6h2M15 18l2 2 4-4" />;
export const PlusIcon = () => <StrokeIcon d="M12 5v14M5 12h14" />;
export const ClockIcon = () => <StrokeIcon d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2" />;
/** Pfeil nach unten in eine Ablage: Geld kommt bei dir an */
export const PayoutIcon = () => <StrokeIcon d="M12 4v10M8 10l4 4 4-4M4 16v3h16v-3" />;
export const MailIcon = () => <StrokeIcon d="M3 6h18v12H3zM3 7l9 6 9-6" />;
export const CheckIcon = () => <StrokeIcon d="M5 12l5 5 9-10" />;
/** Pfeil nach rechts: Geld geht auf dein Vault-Konto */
export const ArrowRightIcon = () => <StrokeIcon d="M5 12h14M13 6l6 6-6 6" />;

/** "Anpassen" mit Stift-Icon oben rechts an einer Karte; klappt den Bearbeitungsbereich auf und zu. */
export function AdjustButton({
  open,
  controls,
  ariaLabel,
  onClick,
  className = '',
}: {
  open: boolean;
  controls: string;
  ariaLabel: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      className={`adjust-btn ${className} ${open ? 'active' : ''}`}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <PencilIcon />
      Anpassen
    </button>
  );
}

/** Segment-Tabs innerhalb einer Karte */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div className="seg-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'active' : ''} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Nutzer möchte keine Bewegung (Systemeinstellung). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Fährt seinen Inhalt in der Höhe aus und ein (CSS grid-rows 0fr ↔ 1fr) und blendet ihn dabei ein.
 * Der Inhalt bleibt während des Einfahrens sichtbar und wird danach entfernt.
 */
export function Collapse({ open, id, children }: { open: boolean; id?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);
  // ganz ausgefahren: Inhalt darf überstehen (z. B. Wertblase eines Reglers)
  const [settled, setSettled] = useState(open);

  useEffect(() => {
    setSettled(false);
    if (open) {
      setMounted(true);
      // erst eingeklappt zeichnen, dann ausfahren – sonst gibt es nichts zu animieren
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => {
          setExpanded(true);
          if (prefersReducedMotion()) setSettled(true);
        });
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setExpanded(false);
    if (prefersReducedMotion()) setMounted(false);
    return undefined;
  }, [open]);

  if (!mounted) return null;
  return (
    <div
      id={id}
      className={`collapse ${expanded ? 'open' : ''} ${settled ? 'settled' : ''}`}
      aria-hidden={!open || undefined}
      onTransitionEnd={(e) => {
        if (e.target !== e.currentTarget || e.propertyName !== 'grid-template-rows') return;
        if (open) setSettled(true);
        else setMounted(false);
      }}
    >
      <div className="collapse-inner">{children}</div>
    </div>
  );
}
