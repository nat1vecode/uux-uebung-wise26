import type { SetupData } from '../lib/types';

export interface ScreenProps {
  data: SetupData;
  update: (patch: Partial<SetupData>) => void;
  go: (path: string) => void;
  openTestleitung: () => void;
}
