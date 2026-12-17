import React, { useEffect, useRef } from 'react';

export type MLTopologyMode = 'raw' | 'clusters' | 'network' | 'spiral';

interface MLParticleBackgroundProps {
  mode: MLTopologyMode;
  theme: 'light' | 'dark';
  variant?: 'hero' | 'ambient' | 'onboarding';
  onPointerCoords?: (coords: { x: number; y: number } | null) => void;
  onParticleCountChange?: (count: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
  depth: number;
  isHub: boolean;
  tone: 'bright' | 'mid' | 'accent';
}

interface NetworkNode {
  x: number;
  y: number;
  layer: number;
}

function gaussianRandom(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function getResponsiveParticleCount(width: number): number {
  if (width < 640) return 460;
  if (width < 1024) return 920;
  return 1550;
}

export const MLParticleBackground: React.FC<MLParticleBackgroundProps> = ({
  mode,
  theme,
  variant = 'hero',
  onPointerCoords,
  onParticleCountChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<MLTopologyMode>(mode);
  const themeRef = useRef<'light' | 'dark'>(theme);
  const variantRef = useRef<'hero' | 'ambient' | 'onboarding'>(variant);
  const darkMixRef = useRef<number>(theme === 'dark' ? 1 : 0);

  const particlesRef = useRef<Particle[]>([]);
  const networkNodesRef = useRef<NetworkNode[]>([]);
  const networkEdgesRef = useRef<Array<[number, number]>>([]);
  const clusterCentersRef = useRef<Array<{ x: number; y: number; r: number }>>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 1200, h: 800 });

  modeRef.current = mode;
  themeRef.current = theme;
  variantRef.current = variant;

  const computeTargets = (
    targetMode: MLTopologyMode,
    width: number,
    height: number,
    particles: Particle[]
  ) => {
    const isDesktopHero = variantRef.current === 'hero' && width >= 1024;
    const isOnboarding = variantRef.current === 'onboarding';
    const cx = isDesktopHero ? width * 0.66 : width * 0.5;
    const cy = variantRef.current === 'hero' ? Math.min(height * 0.44, 380) : height * 0.5;
    const spanX = isDesktopHero
      ? Math.min(width * 0.38, 520)
      : isOnboarding
      ? Math.min(width * 0.48, 560)
      : Math.min(width * 0.46, 360);
    const spanY = variantRef.current === 'hero'
      ? Math.min(height * 0.34, 280)
      : isOnboarding
      ? Math.min(height * 0.42, 340)
      : Math.min(height * 0.36, 260);

    networkNodesRef.current = [];
    networkEdgesRef.current = [];
    clusterCentersRef.current = [];

    if (targetMode === 'raw') {
      particles.forEach((p, idx) => {
        if (idx % 6 === 0) {
          // Sparse full-viewport ambient distribution
          p.tx = Math.random() * width;
          p.ty = Math.random() * height;
          p.isHub = false;
        } else {
          // Structured Gaussian manifold with gentle wave drift
          const gx = gaussianRandom() * spanX * 0.62;
          const gy = gaussianRandom() * spanY * 0.52 + Math.sin(gx * 0.012) * 32;
          p.tx = cx + gx;
          p.ty = cy + gy;
          p.isHub = idx % 85 === 0;
        }
      });
      return;
    }

    if (targetMode === 'clusters') {
      const offsets = [
        { dx: -0.68, dy: -0.45, r: 0.24 },
        { dx: 0.58, dy: -0.52, r: 0.22 },
        { dx: -0.08, dy: 0.02, r: 0.27 },
        { dx: -0.55, dy: 0.56, r: 0.21 },
        { dx: 0.65, dy: 0.48, r: 0.25 },
      ];
      const centers = offsets.map((o) => ({
        x: cx + o.dx * spanX,
        y: cy + o.dy * spanY,
        r: Math.min(spanX, spanY) * o.r,
      }));
      clusterCentersRef.current = centers;

      particles.forEach((p, idx) => {
        if (idx % 9 === 0) {
          // Inter-cluster sparse outliers
          p.tx = Math.random() * width;
          p.ty = Math.random() * height;
          p.isHub = false;
        } else {
          const cluster = centers[idx % centers.length];
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.abs(gaussianRandom()) * cluster.r;
          p.tx = cluster.x + Math.cos(angle) * dist;
          p.ty = cluster.y + Math.sin(angle) * dist;
          p.isHub = idx < centers.length;
        }
      });
      return;
    }

    if (targetMode === 'network') {
      const layers = [4, 7, 9, 6, 3];
      const nodes: NetworkNode[] = [];
      const edges: Array<[number, number]> = [];
      const layerSpacing = (spanX * 1.65) / (layers.length - 1);
      const startX = cx - spanX * 0.82;

      let prevStart = 0;
      let prevCount = 0;

      layers.forEach((count, lIdx) => {
        const lx = startX + lIdx * layerSpacing;
        const vSpan = spanY * (0.45 + (count / 9) * 1.1);
        const currentStart = nodes.length;

        for (let i = 0; i < count; i++) {
          const ny =
            count === 1 ? cy : cy - vSpan / 2 + (i / (count - 1)) * vSpan;
          nodes.push({ x: lx, y: ny, layer: lIdx });

          if (lIdx > 0) {
            for (let j = 0; j < prevCount; j++) {
              // Connect selectively for a crisp scientific neural graph
              if ((i + j + lIdx) % 2 === 0 || Math.abs(i / count - j / prevCount) < 0.34) {
                edges.push([prevStart + j, currentStart + i]);
              }
            }
          }
        }
        prevStart = currentStart;
        prevCount = count;
      });

      networkNodesRef.current = nodes;
      networkEdgesRef.current = edges;

      particles.forEach((p, idx) => {
        if (idx % 12 === 0) {
          p.tx = Math.random() * width;
          p.ty = Math.random() * height;
          p.isHub = false;
        } else if (idx % 5 === 0 && edges.length > 0) {
          // Place subtle signal points along synaptic edges
          const [aIdx, bIdx] = edges[idx % edges.length];
          const a = nodes[aIdx];
          const b = nodes[bIdx];
          const t = 0.15 + Math.random() * 0.7;
          p.tx = a.x + (b.x - a.x) * t + gaussianRandom() * 3;
          p.ty = a.y + (b.y - a.y) * t + gaussianRandom() * 3;
          p.isHub = false;
        } else {
          const node = nodes[idx % nodes.length];
          const radius = 14 + Math.abs(gaussianRandom()) * 7;
          const angle = Math.random() * Math.PI * 2;
          p.tx = node.x + Math.cos(angle) * Math.random() * radius;
          p.ty = node.y + Math.sin(angle) * Math.random() * radius;
          p.isHub = idx < nodes.length;
        }
      });
      return;
    }

    // 'spiral' manifold
    const arms = 3;
    const maxRadius = Math.min(spanX, spanY) * 1.15;
    particles.forEach((p, idx) => {
      if (idx % 10 === 0) {
        p.tx = Math.random() * width;
        p.ty = Math.random() * height;
        p.isHub = false;
      } else {
        const arm = idx % arms;
        const t = Math.pow(Math.random(), 0.78);
        const theta = t * Math.PI * 3.1 + (arm * Math.PI * 2) / arms;
        const r = t * maxRadius;
        const spread = (6 + t * 18) * gaussianRandom();
        p.tx = cx + Math.cos(theta) * r + Math.cos(theta + 1.57) * spread * 0.55;
        p.ty = cy + Math.sin(theta) * r + Math.sin(theta + 1.57) * spread * 0.55;
        p.isHub = idx % 120 === 0;
      }
    });
  };

  // Recompute target topology whenever mode changes
  useEffect(() => {
    const { w, h } = sizeRef.current;
    if (particlesRef.current.length > 0) {
      computeTargets(mode, w, h, particlesRef.current);
    }
  }, [mode, variant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const initParticles = (width: number, height: number) => {
      const targetCount = getResponsiveParticleCount(width);
      onParticleCountChange?.(targetCount);

      const nextParticles: Particle[] = [];
      for (let i = 0; i < targetCount; i++) {
        const roll = Math.random();
        const tone: Particle['tone'] =
          roll > 0.86 ? 'accent' : roll > 0.42 ? 'bright' : 'mid';
        nextParticles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 0,
          vy: 0,
          tx: Math.random() * width,
          ty: Math.random() * height,
          size: 0.65 + Math.random() * 1.45,
          alpha: 0.16 + Math.random() * 0.62,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.8,
          depth: 0.35 + Math.random() * 0.85,
          isHub: false,
          tone,
        });
      }
      particlesRef.current = nextParticles;
      computeTargets(modeRef.current, width, height, nextParticles);
      // Snap initially so the canvas looks crisp on frame 1
      nextParticles.forEach((p) => {
        p.x = p.tx;
        p.y = p.ty;
      });
    };

    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const prevCount = particlesRef.current.length;
      const nextCount = getResponsiveParticleCount(width);
      sizeRef.current = { w: width, h: height };

      if (prevCount === 0 || Math.abs(prevCount - nextCount) > 150) {
        initParticles(width, height);
      } else {
        computeTargets(modeRef.current, width, height, particlesRef.current);
      }
    };

    handleResize();

    const pointer = {
      rawX: sizeRef.current.w * 0.65,
      rawY: sizeRef.current.h * 0.45,
      smoothX: sizeRef.current.w * 0.65,
      smoothY: sizeRef.current.h * 0.45,
      active: false,
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.rawX = e.clientX;
      pointer.rawY = e.clientY;
      pointer.active = true;
      onPointerCoords?.({
        x: Number(((e.clientX / Math.max(1, sizeRef.current.w)) * 2 - 1).toFixed(2)),
        y: Number((1 - (e.clientY / Math.max(1, sizeRef.current.h)) * 2).toFixed(2)),
      });
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      onPointerCoords?.(null);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      const { w, h } = sizeRef.current;
      const elapsed = (now - startTime) * 0.001;
      const targetMix = themeRef.current === 'dark' ? 1 : 0;
      const currentMode = modeRef.current;

      // Smoothly interpolate theme mix (0 = Light Mode, 1 = Dark Mode)
      if (prefersReducedMotion || Math.abs(targetMix - darkMixRef.current) < 0.002) {
        darkMixRef.current = targetMix;
      } else {
        darkMixRef.current += (targetMix - darkMixRef.current) * 0.14;
      }

      const t = darkMixRef.current;
      const lerpNum = (a: number, b: number) => a + (b - a) * t;
      const lerpInt = (a: number, b: number) => Math.round(a + (b - a) * t);

      ctx.clearRect(0, 0, w, h);

      // Smooth pointer parallax state
      pointer.smoothX += (pointer.rawX - pointer.smoothX) * 0.07;
      pointer.smoothY += (pointer.rawY - pointer.smoothY) * 0.07;
      const nx = (pointer.smoothX / Math.max(1, w) - 0.5) * 2;
      const ny = (pointer.smoothY / Math.max(1, h) - 0.5) * 2;

      const isDesktopHero = variantRef.current === 'hero' && w >= 1024;
      const focalX = (isDesktopHero ? w * 0.66 : w * 0.5) + nx * 8;
      const focalY =
        (variantRef.current === 'hero' ? Math.min(h * 0.44, 380) : h * 0.5) + ny * 6;

      // Subtle geometric contour rings behind topology
      const ringRGB = lerpInt(9, 255);
      const ringAlpha = lerpNum(0.14, 0.042);
      const axisAlpha = lerpNum(0.11, 0.034);

      ctx.save();
      ctx.strokeStyle = `rgba(${ringRGB}, ${ringRGB}, ${lerpInt(11, 255)}, ${ringAlpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      const ringRadii = [110, 210, 320];
      for (let i = 0; i < ringRadii.length; i++) {
        ctx.beginPath();
        ctx.setLineDash(i === 1 ? [4, 6] : []);
        ctx.arc(focalX, focalY, ringRadii[i], 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Faint axis crosshairs through focal center
      ctx.strokeStyle = `rgba(${ringRGB}, ${ringRGB}, ${lerpInt(11, 255)}, ${axisAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(focalX - 360, focalY);
      ctx.lineTo(focalX + 360, focalY);
      ctx.moveTo(focalX, focalY - 260);
      ctx.lineTo(focalX, focalY + 260);
      ctx.stroke();
      ctx.restore();

      // Draw topological guide lines for Clusters or Neural Network
      if (currentMode === 'clusters' && clusterCentersRef.current.length > 0) {
        const cR = lerpInt(17, 161);
        const cG = lerpInt(24, 161);
        const cB = lerpInt(39, 170);
        const cA = lerpNum(0.20, 0.09);
        ctx.save();
        ctx.strokeStyle = `rgba(${cR}, ${cG}, ${cB}, ${cA.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        for (const c of clusterCentersRef.current) {
          const cxOffset = c.x + nx * 10;
          const cyOffset = c.y + ny * 8;
          ctx.beginPath();
          ctx.arc(cxOffset, cyOffset, c.r * 1.15, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (
        currentMode === 'network' &&
        networkNodesRef.current.length > 0
      ) {
        const eR = lerpInt(9, 228);
        const eG = lerpInt(9, 228);
        const eB = lerpInt(11, 231);
        const eA = lerpNum(0.16, 0.068);
        ctx.save();
        ctx.strokeStyle = `rgba(${eR}, ${eG}, ${eB}, ${eA.toFixed(3)})`;
        ctx.lineWidth = lerpNum(0.95, 0.85);
        const nodes = networkNodesRef.current;
        for (const [aIdx, bIdx] of networkEdgesRef.current) {
          const a = nodes[aIdx];
          const b = nodes[bIdx];
          if (!a || !b) continue;
          ctx.beginPath();
          ctx.moveTo(a.x + nx * 11, a.y + ny * 9);
          ctx.lineTo(b.x + nx * 11, b.y + ny * 9);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Pre-compute interpolated frame palette once per frame (zero inner-loop overhead)
      const brightR = lerpInt(9, 250);
      const brightG = lerpInt(9, 250);
      const brightB = lerpInt(11, 250);

      const midR = lerpInt(17, 161);
      const midG = lerpInt(24, 161);
      const midB = lerpInt(39, 170);

      const accentR = lerpInt(24, 165);
      const accentG = lerpInt(24, 180);
      const accentB = lerpInt(36, 252);

      const variantScale = variantRef.current === 'ambient' ? 0.78 : 1;
      const brightAlphaScale = lerpNum(0.96, 1.0) * variantScale;
      const midAlphaScale = lerpNum(0.78, 0.82) * variantScale;
      const accentAlphaScale = lerpNum(0.98, 1.0) * variantScale;
      const radiusScale = lerpNum(1.08, 1.0);

      const hubFillR = lerpInt(9, 129);
      const hubFillG = lerpInt(9, 140);
      const hubFillB = lerpInt(11, 248);
      const hubFillAlphaBase = lerpNum(0.13, 0.13) * variantScale;
      const hubStrokeAlphaBase = lerpNum(0.34, 0.22) * variantScale;

      // Update & draw particles
      const particles = particlesRef.current;
      const spring = prefersReducedMotion ? 0.16 : 0.068;
      const damping = 0.78;
      const swirlAngle = currentMode === 'spiral' && !prefersReducedMotion ? elapsed * 0.09 : 0;
      const cosSwirl = Math.cos(swirlAngle);
      const sinSwirl = Math.sin(swirlAngle);

      const cursorNearPoints: Array<{ x: number; y: number }> = [];
      const collectCursorEdges =
        variantRef.current === 'onboarding' && pointer.active && !prefersReducedMotion;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        let targetX = p.tx;
        let targetY = p.ty;

        if (swirlAngle !== 0 && i % 10 !== 0) {
          const dx = targetX - focalX;
          const dy = targetY - focalY;
          targetX = focalX + dx * cosSwirl - dy * sinSwirl;
          targetY = focalY + dx * sinSwirl + dy * cosSwirl;
        }

        // Gentle ambient floating motion
        const driftX = prefersReducedMotion
          ? 0
          : Math.sin(elapsed * p.speed + p.phase) * 3.8;
        const driftY = prefersReducedMotion
          ? 0
          : Math.cos(elapsed * p.speed * 0.85 + p.phase) * 3.8;

        const goalX = targetX + driftX;
        const goalY = targetY + driftY;

        p.vx = (p.vx + (goalX - p.x) * spring) * damping;
        p.vy = (p.vy + (goalY - p.y) * spring) * damping;
        p.x += p.vx;
        p.y += p.vy;

        // Parallax projection
        let drawX = p.x + nx * p.depth * 18;
        let drawY = p.y + ny * p.depth * 14;

        // Smooth pointer repulsion + subtle swirl wake
        if (pointer.active && !prefersReducedMotion) {
          const pdx = drawX - pointer.smoothX;
          const pdy = drawY - pointer.smoothY;
          const distSq = pdx * pdx + pdy * pdy;
          const radius = 140;
          if (distSq < radius * radius && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const strength = 1 - dist / radius;
            const push = strength * strength * 30;
            drawX += (pdx / dist) * push - (pdy / dist) * strength * 5;
            drawY += (pdy / dist) * push + (pdx / dist) * strength * 5;
          }
          if (collectCursorEdges && cursorNearPoints.length < 34 && distSq < 155 * 155 && i % 3 === 0) {
            cursorNearPoints.push({ x: drawX, y: drawY });
          }
        }

        if (p.tone === 'accent') {
          const a = Math.min(0.94, p.alpha * accentAlphaScale);
          ctx.fillStyle = `rgba(${accentR}, ${accentG}, ${accentB}, ${a.toFixed(3)})`;
        } else if (p.tone === 'bright') {
          const a = Math.min(0.92, p.alpha * brightAlphaScale);
          ctx.fillStyle = `rgba(${brightR}, ${brightG}, ${brightB}, ${a.toFixed(3)})`;
        } else {
          const a = Math.min(0.86, p.alpha * midAlphaScale);
          ctx.fillStyle = `rgba(${midR}, ${midG}, ${midB}, ${a.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.size * radiusScale, 0, Math.PI * 2);
        ctx.fill();

        // Crisp subtle accent halo on select hub nodes
        if (p.isHub) {
          const pulse = 0.75 + 0.25 * Math.sin(elapsed * 2.1 + p.phase);
          const hubRadius = p.size * 3.8;
          ctx.beginPath();
          ctx.arc(drawX, drawY, hubRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${hubFillR}, ${hubFillG}, ${hubFillB}, ${(hubFillAlphaBase * pulse).toFixed(3)})`;
          ctx.fill();
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = `rgba(${hubFillR}, ${hubFillG}, ${hubFillB}, ${(hubStrokeAlphaBase * pulse).toFixed(3)})`;
          ctx.stroke();
        }
      }

      // Subtle cursor-proximity connecting edges in onboarding backdrop
      if (collectCursorEdges && cursorNearPoints.length > 1) {
        const edgeR = lerpInt(30, 165);
        const edgeG = lerpInt(41, 180);
        const edgeB = lerpInt(59, 252);
        const maxAlpha = lerpNum(0.22, 0.24);
        ctx.save();
        ctx.lineWidth = 0.85;
        for (let a = 0; a < cursorNearPoints.length; a++) {
          for (let b = a + 1; b < cursorNearPoints.length; b++) {
            const dx = cursorNearPoints[a].x - cursorNearPoints[b].x;
            const dy = cursorNearPoints[a].y - cursorNearPoints[b].y;
            const dSq = dx * dx + dy * dy;
            if (dSq < 88 * 88) {
              const alpha = (1 - Math.sqrt(dSq) / 88) * maxAlpha;
              ctx.strokeStyle = `rgba(${edgeR}, ${edgeG}, ${edgeB}, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(cursorNearPoints[a].x, cursorNearPoints[a].y);
              ctx.lineTo(cursorNearPoints[b].x, cursorNearPoints[b].y);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [onParticleCountChange, onPointerCoords]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle geometric coordinate grid layers cross-fading smoothly on theme toggle */}
      <div
        className={`ml-tech-grid-light absolute inset-0 transition-opacity duration-300 ${
          theme === 'dark' ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <div
        className={`ml-tech-grid-on-dark absolute inset-0 transition-opacity duration-300 ${
          theme === 'dark' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Atmospheric vignette for foreground legibility */}
      <div
        className={`ml-hero-vignette-light absolute inset-0 transition-opacity duration-300 ${
          theme === 'dark' ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <div
        className={`ml-hero-vignette-dark absolute inset-0 transition-opacity duration-300 ${
          theme === 'dark' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      <canvas ref={canvasRef} className="relative z-10 block h-full w-full" />
    </div>
  );
};
