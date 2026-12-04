import { useCallback, useEffect, useRef, useState } from 'react';
import { toIsoDate, withBudgetRest, withDailyRest } from './lib/plan';
import { maxReachableStep } from './lib/progress';
import { loadJson, saveJson } from './lib/storage';
import { testlog } from './lib/testlog';
import { CYCLES, defaultSchedule, emptySetup, PRESET_POTS, type SetupData } from './lib/types';
import { Dashboard, Done, PlanView } from './screens/AfterSetup';
import {
  StepConfirm,
  StepCycle,
  StepFixed,
  StepIncome,
  StepPlan,
  StepSplit,
  StepTrusted,
} from './screens/SetupSteps';
import { Sus, Thanks } from './screens/Sus';
import { Testleitung } from './screens/Testleitung';
import type { ScreenProps } from './screens/types';
import { Welcome } from './screens/Welcome';

const SETUP_KEY = 'vault-setup-v2';
const STEPS = [StepIncome, StepFixed, StepSplit, StepCycle, StepPlan, StepTrusted, StepConfirm];

// Hash-Routing: funktioniert ohne Server-Konfiguration auf jedem statischen Hosting.
function currentPath(): string {
  const p = window.location.hash.replace(/^#/, '');
  return p || '/';
}

function stepOf(path: string): number | null {
  const m = /^\/einrichtung\/(\d)$/.exec(path);
  return m ? Number(m[1]) : null;
}

/** Leitet auf einen erlaubten Pfad um, falls ein Schritt übersprungen würde (z. B. nach Neuladen). */
function guard(path: string, data: SetupData): string {
  const step = stepOf(path);
  if (step != null) {
    if (data.completed) return '/fertig';
    const max = maxReachableStep(data);
    return step > max ? `/einrichtung/${max}` : path;
  }
  if (path === '/fertig' || path === '/uebersicht' || path === '/plan') {
    return data.completed ? path : '/';
  }
  if (path === '/' && data.completed) return '/uebersicht';
  return path;
}

/** Gespeicherte Daten laden; nicht mehr angebotene Pläne (früher "monatlich") werden zu "dynamisch". */
function loadSetup(): SetupData {
  const d = { ...emptySetup, ...loadJson(SETUP_KEY, emptySetup) };
  if (!d.cycle || !CYCLES.includes(d.cycle)) d.cycle = 'dynamisch';
  d.schedule = withDailyRest({ ...defaultSchedule, ...d.schedule });
  // Ältere Stände (Rücklage als Betrag, eigene Töpfe mit festen Beträgen) auf die Prozent-Töpfe zurücksetzen
  d.pots = Array.isArray(d.pots) ? withBudgetRest(d.pots) : PRESET_POTS;
  if (!Array.isArray(d.releases)) d.releases = [];
  if (d.standingOrder === undefined) d.standingOrder = null;
  if (!d.mandate) d.mandate = { active: true, from: null };
  if (d.completed && !d.setupDate) d.setupDate = toIsoDate(new Date());
  return d;
}

export default function App() {
  const [data, setData] = useState<SetupData>(loadSetup);
  const [path, setPath] = useState(currentPath);
  const prevPath = useRef<string | null>(null);

  useEffect(() => saveJson(SETUP_KEY, data), [data]);

  useEffect(() => {
    const onHash = () => setPath(currentPath());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((p: string) => {
    window.location.hash = p;
  }, []);

  const update = useCallback((patch: Partial<SetupData>) => setData((d) => ({ ...d, ...patch })), []);

  const resetSetup = useCallback(() => {
    setData(emptySetup);
    saveJson(SETUP_KEY, emptySetup);
  }, []);

  const openTestleitung = useCallback(() => go('/testleitung'), [go]);

  // Ungültige Pfade korrigieren
  const target = guard(path, data);
  useEffect(() => {
    if (target !== path) window.location.replace(`#${target}`);
  }, [target, path]);

  // Bildschirmwechsel protokollieren (nur in aktiver Testsitzung)
  useEffect(() => {
    if (target !== path || path === '/testleitung') return;
    const prev = prevPath.current;
    prevPath.current = path;
    if (prev === path) return;
    const from = prev ? stepOf(prev) : null;
    const to = stepOf(path);
    const isBack = (from != null && to != null && to < from) || (from === 1 && path === '/');
    testlog.logEvent(path, isBack ? 'back' : 'enter');
  }, [path, target]);

  const props: ScreenProps = { data, update, go, openTestleitung };

  if (path === '/testleitung') {
    return <Testleitung {...props} resetSetup={resetSetup} />;
  }
  if (target !== path) return null;

  const step = stepOf(path);
  if (step != null) {
    const Step = STEPS[step - 1];
    return Step ? <Step {...props} /> : <Welcome {...props} />;
  }
  switch (path) {
    case '/fertig':
      return <Done {...props} />;
    case '/uebersicht':
      return <Dashboard {...props} resetSetup={resetSetup} />;
    case '/plan':
      return <PlanView {...props} />;
    case '/sus':
      return <Sus {...props} />;
    case '/danke':
      return <Thanks {...props} />;
    default:
      return <Welcome {...props} />;
  }
}
