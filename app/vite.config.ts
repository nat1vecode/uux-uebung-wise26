import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' -> relative Asset-Pfade, damit der Build auch unter einem
// Unterpfad (Uni-Deployment, GitHub Pages) ohne Anpassung läuft.
export default defineConfig({
  plugins: [react()],
  base: './',
});
