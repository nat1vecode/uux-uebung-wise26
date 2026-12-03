import { useSyncExternalStore } from 'react';
import { checkScenario } from './scenario';
import { loadJson, saveJson } from './storage';
import { susScore } from './sus';
import type { SetupData } from './types';

/**
 * Protokoll für die Usability-Tests (Testleitung).
 * Wird nur im localStorage des Testgeräts gespeichert und per Export ausgelesen.
 */

export interface StepEvent {
  screen: string;
  type: 'enter' | 'back';
  t: number;
}

export type SuccessOverride = 'auto' | 'erfolg' | 'misserfolg';

export interface Session {
  id: string;
  participant: string;
  createdAt: number;
  /** "Einrichtung starten" angetippt – Beginn Time on Task (Z1) */
  startedAt?: number;
  /** Auszahlungsplan bestätigt (Task 1.5) – Ende Time on Task (Z1) */
  planCheckedAt?: number;
  /** Einrichtung bestätigt (Task 1.7) */
  completedAt?: number;
  events: StepEvent[];
  backCount: number;
  helpGiven: boolean;
  aborted: boolean;
  successOverride: SuccessOverride;
  notes: string;
  setup?: SetupData;
  sus?: number[];
  susScore?: number;
  closed: boolean;
}

interface TestState {
  sessions: Session[];
  activeId: string | null;
}

const KEY = 'vault-testleitung-v1';
let state: TestState = loadJson<TestState>(KEY, { sessions: [], activeId: null });
const listeners = new Set<() => void>();

function emit(next: TestState) {
  state = next;
  saveJson(KEY, state);
  listeners.forEach((l) => l());
}

function updateActive(fn: (s: Session) => Session) {
  if (!state.activeId) return;
  emit({
    ...state,
    sessions: state.sessions.map((s) => (s.id === state.activeId ? fn(s) : s)),
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTestLog(): TestState {
  return useSyncExternalStore(subscribe, () => state);
}

export function activeSession(): Session | undefined {
  return state.sessions.find((s) => s.id === state.activeId);
}

export function nextParticipantId(): string {
  const n = state.sessions.length + 1;
  return `T${String(n).padStart(2, '0')}`;
}

export const testlog = {
  startSession(participant: string) {
    const session: Session = {
      id: `${Date.now().toString(36)}`,
      participant: participant.trim() || nextParticipantId(),
      createdAt: Date.now(),
      events: [],
      backCount: 0,
      helpGiven: false,
      aborted: false,
      successOverride: 'auto',
      notes: '',
      closed: false,
    };
    emit({ sessions: [...state.sessions, session], activeId: session.id });
  },
  endSession() {
    updateActive((s) => ({ ...s, closed: true }));
    emit({ ...state, activeId: null });
  },
  resume(id: string) {
    emit({
      sessions: state.sessions.map((s) => (s.id === id ? { ...s, closed: false } : s)),
      activeId: id,
    });
  },
  logEvent(screen: string, type: StepEvent['type']) {
    updateActive((s) => ({
      ...s,
      events: [...s.events, { screen, type, t: Date.now() }],
      backCount: s.backCount + (type === 'back' ? 1 : 0),
    }));
  },
  markStart() {
    updateActive((s) => (s.startedAt ? s : { ...s, startedAt: Date.now() }));
  },
  markPlanChecked() {
    updateActive((s) => (s.planCheckedAt ? s : { ...s, planCheckedAt: Date.now() }));
  },
  markCompleted(setup: SetupData) {
    updateActive((s) => ({ ...s, completedAt: s.completedAt ?? Date.now(), setup }));
  },
  update(patch: Partial<Pick<Session, 'helpGiven' | 'aborted' | 'notes' | 'successOverride'>>) {
    updateActive((s) => ({ ...s, ...patch }));
  },
  saveSus(answers: number[]) {
    updateActive((s) => ({ ...s, sus: answers, susScore: susScore(answers) }));
  },
  deleteSession(id: string) {
    emit({
      sessions: state.sessions.filter((s) => s.id !== id),
      activeId: state.activeId === id ? null : state.activeId,
    });
  },
  clearAll() {
    emit({ sessions: [], activeId: null });
  },
};

// ---------------------------------------------------------------- Auswertung

/** Z1: Zeit vom Öffnen der Einrichtung bis zum Bestätigen des Auszahlungsplans (Sekunden). */
export function z1Seconds(s: Session): number | null {
  if (!s.startedAt || !s.planCheckedAt) return null;
  return Math.round((s.planCheckedAt - s.startedAt) / 1000);
}

export function totalSeconds(s: Session): number | null {
  if (!s.startedAt || !s.completedAt) return null;
  return Math.round((s.completedAt - s.startedAt) / 1000);
}

export function scenarioMatch(s: Session): boolean {
  return checkScenario(s.setup).every((c) => c.ok);
}

/** Z2: Erfolg = vollständig, passend zum Szenario, ohne Hilfe, ohne Abbruch. Testleitung kann überschreiben. */
export function isSuccess(s: Session): boolean {
  if (s.successOverride === 'erfolg') return true;
  if (s.successOverride === 'misserfolg') return false;
  return !!s.completedAt && scenarioMatch(s) && !s.helpGiven && !s.aborted;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function toCsv(sessions: Session[]): string {
  const header = [
    'teilnehmer',
    'datum',
    'z1_sekunden',
    'gesamt_sekunden',
    'zurueck_schritte',
    'szenario_erfuellt',
    'hilfe',
    'abbruch',
    'erfolg_override',
    'erfolg_z2',
    ...Array.from({ length: 10 }, (_, i) => `sus_${i + 1}`),
    'sus_wert',
    'notizen',
  ];
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = sessions.map((s) => [
    s.participant,
    new Date(s.createdAt).toISOString(),
    z1Seconds(s),
    totalSeconds(s),
    s.backCount,
    s.setup ? (scenarioMatch(s) ? 'ja' : 'nein') : '',
    s.helpGiven ? 'ja' : 'nein',
    s.aborted ? 'ja' : 'nein',
    s.successOverride,
    isSuccess(s) ? 'ja' : 'nein',
    ...Array.from({ length: 10 }, (_, i) => s.sus?.[i] ?? ''),
    s.susScore ?? '',
    s.notes,
  ]);
  // Semikolon als Trenner, damit Excel mit deutscher Ländereinstellung die Datei direkt öffnet.
  return [header, ...rows].map((r) => r.map(esc).join(';')).join('\n');
}
