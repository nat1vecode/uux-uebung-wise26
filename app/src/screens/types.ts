import type { SetupData } from '../lib/types';

export interface ScreenProps {
  data: SetupData;
  update: (patch: Partial<SetupData>) => void;
  go: (path: string) => void;
  openTestleitung: () => void;
  /** Alle Daten der Web-App löschen (nur Übersicht) */
  resetSetup?: () => void;
}
