import type { EverydayMode } from '@/app/api/kai-ai/chat/route';

export interface PillRect {
  id: EverydayMode;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface EngineState {
  dockW: number;
  dockH: number;
  pad: number;
  pills: Record<EverydayMode, PillRect>;
  activeMode: EverydayMode;
  isLight: boolean;
  mouseX: number;
  mouseY: number;
  hoveredMode: EverydayMode | null;
  impulseElapsed: number;
  impulseDuration: number;
  particles: Particle[];
  waveCols: number[];
  waveVel: number[];
  lastTime: number;
  ambientTimer: number;
}

interface Particle {
  kind: 'earth_shard' | 'earth_grain' | 'fire_ember' | 'fire_tongue' | 'water_drop' | 'wind_streak' | 'snow_flake';
  pill: EverydayMode;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  w?: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  alpha: number;
  phase: number;
  settled?: boolean;
  colorIdx?: number;
}

const WAVE_COL_COUNT = 26;

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function createInitialEngineState(
  activeMode: EverydayMode,
  isLight: boolean,
  pad = 8
): EngineState {
  const emptyPill = (id: EverydayMode): PillRect => ({ id, x: pad, y: pad, w: 72, h: 30 });
  return {
    dockW: 340,
    dockH: 40,
    pad,
    pills: {
      ask: emptyPill('ask'),
      dost: emptyPill('dost'),
      study: emptyPill('study'),
      photo: emptyPill('photo'),
      write: emptyPill('write'),
    },
    activeMode,
    isLight,
    mouseX: -999,
    mouseY: -999,
    hoveredMode: null,
    impulseElapsed: 1,
    impulseDuration: 0.65,
    particles: [],
    waveCols: new Array(WAVE_COL_COUNT).fill(0),
    waveVel: new Array(WAVE_COL_COUNT).fill(0),
    lastTime: 0,
    ambientTimer: 0,
  };
}

/**
 * Seeds calm initial ambient particles for whichever elemental tab starts active.
 */
export function seedAmbientHabitat(state: EngineState, mode: EverydayMode) {
  const rect = state.pills[mode];
  if (!rect || rect.w <= 0) return;
  state.particles = state.particles.filter((p) => p.pill !== mode || p.kind === 'earth_grain');

  if (mode === 'ask') {
    const existingGrains = state.particles.filter((p) => p.kind === 'earth_grain');
    if (existingGrains.length < 18) {
      for (let i = existingGrains.length; i < 20; i++) {
        state.particles.push({
          kind: 'earth_grain',
          pill: 'ask',
          x: rect.x + 8 + Math.random() * Math.max(10, rect.w - 16),
          y: rect.y + rect.h - 2.2 - Math.random() * 2.2,
          vx: 0,
          vy: 0,
          size: 1.0 + Math.random() * 1.1,
          rot: Math.random() * Math.PI,
          vrot: 0,
          life: 0,
          maxLife: 999,
          alpha: 0.55 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
          settled: true,
          colorIdx: i % 3,
        });
      }
    }
  } else if (mode === 'write') {
    for (let i = 0; i < 12; i++) {
      state.particles.push({
        kind: 'snow_flake',
        pill: 'write',
        x: rect.x + Math.random() * rect.w,
        y: rect.y + Math.random() * rect.h,
        vx: -8 - Math.random() * 10,
        vy: 12 + Math.random() * 14,
        size: 0.9 + Math.random() * 1.1,
        rot: 0,
        vrot: 0,
        life: Math.random() * 2,
        maxLife: 4 + Math.random() * 2,
        alpha: 0.25 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }
}

/**
 * Triggers the real-life element physics impulse when user clicks a dock tab.
 */
export function triggerElementImpulse(state: EngineState, mode: EverydayMode) {
  state.activeMode = mode;
  state.impulseElapsed = 0;
  state.particles = [];
  const rect = state.pills[mode];
  if (!rect || rect.w <= 0) return;

  if (mode === 'ask') {
    state.impulseDuration = 0.62;
    // Crushed mud/stone shards tumbling & fracturing down into soil grains
    for (let i = 0; i < 28; i++) {
      const rx = rect.x + 8 + Math.random() * Math.max(10, rect.w - 16);
      const ry = rect.y + 6 + Math.random() * Math.max(6, rect.h - 16);
      state.particles.push({
        kind: 'earth_shard',
        pill: 'ask',
        x: rx,
        y: ry,
        vx: (Math.random() - 0.5) * 68,
        vy: -32 + Math.random() * 45,
        size: 1.8 + Math.random() * 2.3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.35,
        alpha: 0.95,
        phase: Math.random() * Math.PI * 2,
        settled: false,
        colorIdx: i % 3,
      });
    }
  } else if (mode === 'study') {
    state.impulseDuration = 0.65;
    // Bottom-up fire surge + buoyant embers rising through Study label
    for (let i = 0; i < 24; i++) {
      state.particles.push({
        kind: 'fire_tongue',
        pill: 'study',
        x: rect.x + 6 + Math.random() * Math.max(8, rect.w - 12),
        y: rect.y + rect.h - 2,
        vx: (Math.random() - 0.5) * 28,
        vy: -42 - Math.random() * 58,
        size: 2.6 + Math.random() * 3.4,
        rot: 0,
        vrot: 0,
        life: Math.random() * 0.12,
        maxLife: 0.42 + Math.random() * 0.25,
        alpha: 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 18; i++) {
      state.particles.push({
        kind: 'fire_ember',
        pill: 'study',
        x: rect.x + 8 + Math.random() * Math.max(10, rect.w - 16),
        y: rect.y + rect.h - 2,
        vx: (Math.random() - 0.5) * 34,
        vy: -26 - Math.random() * 44,
        size: 1.0 + Math.random() * 1.4,
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.45,
        alpha: 0.95,
        phase: Math.random() * Math.PI * 2,
      });
    }
  } else if (mode === 'photo') {
    state.impulseDuration = 0.72;
    // Inject surging water wave impulse from above across all 1D spring columns
    for (let i = 0; i < WAVE_COL_COUNT; i++) {
      const n = i / (WAVE_COL_COUNT - 1);
      state.waveCols[i] = -Math.sin(n * Math.PI) * 10;
      state.waveVel[i] = 95 + Math.sin(n * Math.PI * 2.5) * 45;
    }
    for (let i = 0; i < 11; i++) {
      state.particles.push({
        kind: 'water_drop',
        pill: 'photo',
        x: rect.x + 8 + Math.random() * Math.max(12, rect.w - 16),
        y: rect.y + 2 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 76,
        vy: -22 - Math.random() * 38,
        size: 1.2 + Math.random() * 1.4,
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.3,
        alpha: 0.85,
        phase: Math.random() * Math.PI * 2,
      });
    }
  } else if (mode === 'write') {
    state.impulseDuration = 0.62;
    // Heavy right-to-left laminar sky wind gust + crisp top-down snowfall
    for (let i = 0; i < 16; i++) {
      state.particles.push({
        kind: 'wind_streak',
        pill: 'write',
        x: rect.x + rect.w + Math.random() * 14,
        y: rect.y + 4 + Math.random() * Math.max(8, rect.h - 8),
        vx: -260 - Math.random() * 220,
        vy: (Math.random() - 0.5) * 10,
        size: 1.1 + Math.random() * 1.1,
        w: 14 + Math.random() * 22,
        rot: 0,
        vrot: 0,
        life: Math.random() * 0.08,
        maxLife: 0.36 + Math.random() * 0.22,
        alpha: 0.72,
        phase: Math.random() * Math.PI * 2,
      });
    }
    seedAmbientHabitat(state, 'write');
  }
}

export function stepAndDrawEngine(
  ctx: CanvasRenderingContext2D,
  state: EngineState,
  nowMs: number
) {
  if (!state.lastTime) state.lastTime = nowMs;
  const dt = Math.min(0.033, Math.max(0.001, (nowMs - state.lastTime) / 1000));
  state.lastTime = nowMs;
  state.impulseElapsed += dt;
  state.ambientTimer += dt;

  ctx.clearRect(0, 0, state.dockW + state.pad * 2, state.dockH + state.pad * 2);

  const activePill = state.pills[state.activeMode];
  if (!activePill) return;

  // Ambient spawns matched to active element (calm, readable, minimal)
  if (state.activeMode === 'study' && state.ambientTimer > 0.26) {
    state.ambientTimer = 0;
    const embers = state.particles.filter((p) => p.kind === 'fire_ember');
    if (embers.length < 6) {
      state.particles.push({
        kind: 'fire_ember',
        pill: 'study',
        x: activePill.x + 8 + Math.random() * Math.max(10, activePill.w - 16),
        y: activePill.y + activePill.h - 2,
        vx: (Math.random() - 0.5) * 14,
        vy: -16 - Math.random() * 18,
        size: 0.9 + Math.random() * 0.9,
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.5,
        alpha: 0.65,
        phase: Math.random() * Math.PI * 2,
      });
    }
  } else if (state.activeMode === 'write' && state.ambientTimer > 0.22) {
    state.ambientTimer = 0;
    const flakes = state.particles.filter((p) => p.kind === 'snow_flake');
    if (flakes.length < 13) {
      state.particles.push({
        kind: 'snow_flake',
        pill: 'write',
        x: activePill.x + Math.random() * (activePill.w + 8),
        y: activePill.y + 1,
        vx: -8 - Math.random() * 10,
        vy: 14 + Math.random() * 12,
        size: 0.9 + Math.random() * 1.0,
        rot: 0,
        vrot: 0,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.2,
        alpha: 0.3 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2,
      });
    }
  } else if (state.activeMode === 'photo') {
    // 1D Spring-column shallow-water wave physics (~3Hz natural ripple)
    const restH = 0;
    const stiffness = 280;
    const damp = Math.exp(-4.2 * dt);
    const spread = 0.22;
    for (let i = 0; i < WAVE_COL_COUNT; i++) {
      const accel = -stiffness * (state.waveCols[i] - restH);
      state.waveVel[i] = (state.waveVel[i] + accel * dt) * damp;
      state.waveCols[i] += state.waveVel[i] * dt;
    }
    const leftD = new Array(WAVE_COL_COUNT).fill(0);
    const rightD = new Array(WAVE_COL_COUNT).fill(0);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < WAVE_COL_COUNT; i++) {
        if (i > 0) {
          leftD[i] = spread * (state.waveCols[i] - state.waveCols[i - 1]);
          state.waveVel[i - 1] += leftD[i] * 24 * dt;
        }
        if (i < WAVE_COL_COUNT - 1) {
          rightD[i] = spread * (state.waveCols[i] - state.waveCols[i + 1]);
          state.waveVel[i + 1] += rightD[i] * 24 * dt;
        }
      }
      for (let i = 0; i < WAVE_COL_COUNT; i++) {
        if (i > 0) state.waveCols[i - 1] += leftD[i];
        if (i < WAVE_COL_COUNT - 1) state.waveCols[i + 1] += rightD[i];
      }
    }
    // Gentle ambient surface ripple + pointer disturbance
    if (state.ambientTimer > 0.24) {
      state.ambientTimer = 0;
      const idx = Math.floor(Math.random() * WAVE_COL_COUNT);
      state.waveVel[idx] += (Math.random() - 0.5) * 18;
    }
    if (
      state.hoveredMode === 'photo' &&
      state.mouseX >= activePill.x &&
      state.mouseX <= activePill.x + activePill.w
    ) {
      const col = Math.min(
        WAVE_COL_COUNT - 1,
        Math.max(0, Math.floor(((state.mouseX - activePill.x) / activePill.w) * WAVE_COL_COUNT))
      );
      state.waveVel[col] += 22;
    }

    // Draw smooth clipped waterline inside Photo & Docs pill (crashes from top -> settles bottom)
    ctx.save();
    roundedRectPath(ctx, activePill.x, activePill.y, activePill.w, activePill.h, activePill.h / 2);
    ctx.clip();
    const surgeProgress = Math.min(1, state.impulseElapsed / 0.34);
    const baseWaveY =
      surgeProgress < 1
        ? activePill.y + 4 + surgeProgress * (activePill.h - 8.2)
        : activePill.y + activePill.h - 4.2;

    ctx.beginPath();
    ctx.moveTo(activePill.x, activePill.y + activePill.h + 4);
    for (let i = 0; i < WAVE_COL_COUNT; i++) {
      const cx = activePill.x + (i / (WAVE_COL_COUNT - 1)) * activePill.w;
      const cy =
        baseWaveY +
        state.waveCols[i] * 0.45 +
        Math.sin(nowMs * 0.0032 + i * 0.45) * 0.9;
      if (i === 0) ctx.lineTo(cx, cy);
      else {
        const px = activePill.x + ((i - 1) / (WAVE_COL_COUNT - 1)) * activePill.w;
        const py =
          baseWaveY +
          state.waveCols[i - 1] * 0.45 +
          Math.sin(nowMs * 0.0032 + (i - 1) * 0.45) * 0.9;
        ctx.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2);
      }
    }
    ctx.lineTo(activePill.x + activePill.w, activePill.y + activePill.h + 4);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, baseWaveY - 6, 0, activePill.y + activePill.h);
    if (state.isLight) {
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.14)');
    } else {
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(1, 'rgba(59, 130, 246, 0.08)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = state.isLight ? 'rgba(125, 211, 252, 0.65)' : 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Subtle glowing base edge under Study (Fire)
  if (state.activeMode === 'study') {
    ctx.save();
    roundedRectPath(ctx, activePill.x, activePill.y, activePill.w, activePill.h, activePill.h / 2);
    ctx.clip();
    const heatGrad = ctx.createLinearGradient(0, activePill.y + activePill.h - 10, 0, activePill.y + activePill.h);
    heatGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
    heatGrad.addColorStop(1, state.impulseElapsed < 0.4 ? 'rgba(234, 88, 12, 0.38)' : 'rgba(245, 158, 11, 0.16)');
    ctx.fillStyle = heatGrad;
    ctx.fillRect(activePill.x, activePill.y + activePill.h - 10, activePill.w, 10);
    ctx.restore();
  }

  // Update & draw all active particles
  const earthPalette = state.isLight
    ? ['#78716C', '#57534E', '#A8A29E']
    : ['#A8A29E', '#78716C', '#D6D3D1'];

  const nextParticles: Particle[] = [];
  for (const p of state.particles) {
    p.life += dt;
    if (p.life >= p.maxLife && !p.settled) continue;

    if (p.kind === 'earth_shard' || p.kind === 'earth_grain') {
      const floorY = activePill.y + activePill.h - 2.2;
      if (!p.settled) {
        p.vy += 880 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y >= floorY) {
          p.y = floorY;
          if (Math.abs(p.vy) > 42) {
            p.vy = -p.vy * 0.25;
            p.vx *= 0.6;
            p.size = Math.max(1.0, p.size * 0.72);
          } else {
            p.settled = true;
            p.kind = 'earth_grain';
            p.vx = 0;
            p.vy = 0;
            p.size = 1.0 + Math.random() * 1.0;
            p.maxLife = 999;
          }
        }
      } else {
        // Cursor micro-sand push interaction inside active Ask pill
        const dx = p.x - state.mouseX;
        const dy = p.y - state.mouseY;
        const dist = Math.hypot(dx, dy);
        if (state.hoveredMode === 'ask' && dist < 18 && dist > 0.1) {
          p.vx += (dx / dist) * 18;
          p.vy = -12 - Math.random() * 14;
          p.settled = false;
        }
      }
      if (p.x < activePill.x + 5) p.x = activePill.x + 5;
      if (p.x > activePill.x + activePill.w - 5) p.x = activePill.x + activePill.w - 5;

      if (state.activeMode !== 'ask' && p.settled) continue;

      const fade = p.settled ? p.alpha : Math.max(0, 1 - Math.max(0, p.life - 0.55) / 0.45);
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = earthPalette[p.colorIdx ?? 0];
      if (p.kind === 'earth_shard') {
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.5);
        ctx.lineTo(p.size * 0.8, -p.size * 0.7);
        ctx.lineTo(p.size, p.size * 0.6);
        ctx.lineTo(-p.size * 0.4, p.size * 0.8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      nextParticles.push(p);
    } else if (p.kind === 'fire_tongue' || p.kind === 'fire_ember') {
      const t = p.life / p.maxLife;
      p.x += (p.vx + Math.sin(nowMs * 0.012 + p.phase) * 18) * dt;
      p.y += p.vy * dt;
      p.vy -= 24 * dt;

      ctx.save();
      ctx.globalAlpha = (1 - t) * p.alpha;
      if (p.kind === 'fire_tongue') {
        const r = Math.max(0.6, p.size * (1 - t * 0.7));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.5);
        g.addColorStop(0, t < 0.28 ? '#FEF08A' : '#F59E0B');
        g.addColorStop(0.55, '#EA580C');
        g.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = t < 0.35 ? '#FDE047' : t < 0.7 ? '#F97316' : '#DC2626';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * (1 - t * 0.5)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      nextParticles.push(p);
    } else if (p.kind === 'water_drop') {
      const t = p.life / p.maxLife;
      p.vy += 520 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = (1 - t) * p.alpha;
      ctx.fillStyle = state.isLight ? '#0284C7' : '#7DD3FC';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      nextParticles.push(p);
    } else if (p.kind === 'wind_streak') {
      const t = p.life / p.maxLife;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.sin(t * Math.PI) * p.alpha;
      const len = p.w || 18;
      const wg = ctx.createLinearGradient(p.x, p.y, p.x + len, p.y);
      const streakColor = state.isLight ? '100, 116, 139' : '228, 228, 231';
      wg.addColorStop(0, `rgba(${streakColor}, 0)`);
      wg.addColorStop(0.5, `rgba(${streakColor}, 0.85)`);
      wg.addColorStop(1, `rgba(${streakColor}, 0)`);
      ctx.strokeStyle = wg;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + len, p.y);
      ctx.stroke();
      ctx.restore();
      nextParticles.push(p);
    } else if (p.kind === 'snow_flake') {
      if (state.activeMode !== 'write') continue;
      p.x += (p.vx + Math.sin(nowMs * 0.004 + p.phase) * 5) * dt;
      p.y += p.vy * dt;
      if (p.y > activePill.y + activePill.h - 2) continue;

      const t = p.life / p.maxLife;
      ctx.save();
      roundedRectPath(ctx, activePill.x, activePill.y, activePill.w, activePill.h, activePill.h / 2);
      ctx.clip();
      ctx.globalAlpha = Math.min(1, p.life * 3) * (1 - t * 0.65) * p.alpha;
      ctx.fillStyle = state.isLight ? '#64748B' : '#F4F4F5';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      nextParticles.push(p);
    }
  }
  state.particles = nextParticles;
}
