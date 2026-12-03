import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from './ui';

/** Farben der Töpfe und des Akzents, dazu Weiß – passt zum dunklen Design. */
const COLORS = ['#22a874', '#3d86f0', '#e8702a', '#8f6ff0', '#c4960e', '#e0508c', '#8b9cff', '#ffffff'];
const COUNT = 140;
const DURATION = 4200; // ms

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  color: string;
  /** Flattern: Phase und Tempo der scheinbaren Drehung um die Längsachse */
  tilt: number;
  vt: number;
}

/**
 * Einmaliger Konfetti-Regen über den ganzen Bildschirm (Canvas, ohne Bibliothek).
 * Zwei Schübe von links und rechts unten, danach fällt alles langsam und flatternd nach unten.
 * Bei „Bewegung reduzieren“ passiert nichts.
 */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || prefersReducedMotion()) return;

    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);

    const W = window.innerWidth;
    const H = window.innerHeight;
    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const pieces: Piece[] = Array.from({ length: COUNT }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = fromLeft ? rand(-80, -50) : rand(-130, -100); // Grad, nach oben
      const speed = rand(9, 16);
      return {
        x: fromLeft ? rand(-10, W * 0.15) : rand(W * 0.85, W + 10),
        y: H * rand(0.55, 0.75),
        vx: Math.cos((angle * Math.PI) / 180) * speed,
        vy: Math.sin((angle * Math.PI) / 180) * speed,
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.2, 0.2),
        w: rand(6, 10),
        h: rand(3, 5),
        color: COLORS[i % COLORS.length],
        tilt: rand(0, Math.PI * 2),
        vt: rand(0.08, 0.2),
      };
    });

    let frame = 0;
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      const dt = Math.min(2, (now - last) / 16.7); // in 60-fps-Bildern
      last = now;
      const t = now - start;
      const fade = t > DURATION - 900 ? Math.max(0, (DURATION - t) / 900) : 1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = fade;
      for (const p of pieces) {
        p.vy += 0.32 * dt; // Schwerkraft
        p.vx *= 0.985 ** dt; // Luftwiderstand
        p.vy = Math.min(p.vy, 3.2); // langsames Herabsegeln
        p.x += (p.vx + Math.sin(p.tilt) * 0.6) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.tilt += p.vt * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.tilt)); // flattert
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (t < DURATION) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
