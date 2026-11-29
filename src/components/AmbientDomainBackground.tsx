import React, { useEffect, useRef } from 'react';

export type RouteKey = 'home' | 'research' | 'publications' | 'teaching' | 'updates';

interface Props {
  routeKey: RouteKey;
}

/**
 * Full-viewport ambient background canvas sitting behind separated floating cards (z-0, pointer-events-none).
 * Clearly visible in the open bands between cards as the reader scrolls through sections.
 */
export default function AmbientDomainBackground({ routeKey }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const seedOffset =
      routeKey === 'home'
        ? 11
        : routeKey === 'research'
          ? 37
          : routeKey === 'publications'
            ? 73
            : routeKey === 'teaching'
              ? 91
              : 109;
    const rand = (i: number) => {
      const x = Math.sin((i + seedOffset) * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    const nodeCount = width < 768 ? 38 : 74;
    const nodes = Array.from({ length: nodeCount }, (_, i) => ({
      bx: rand(i * 3 + 1),
      by: rand(i * 3 + 2),
      r: 2.1 + rand(i * 5) * 2.5,
      kind: i % 5 === 0 ? 'accent' : i % 3 === 0 ? 'teal' : 'blue',
      layer: i % 4,
    }));

    let scrollY = window.scrollY;
    let targetScrollY = window.scrollY;
    let scrollVelocity = 0;

    const onScroll = () => {
      targetScrollY = window.scrollY;
    };

    let rafId: number | null = null;
    let startTs = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - startTs) * 0.001;
      const prevScroll = scrollY;
      scrollY += (targetScrollY - scrollY) * 0.1;
      scrollVelocity = Math.min(35, Math.abs(scrollY - prevScroll));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollNorm = Math.min(1, Math.max(0, scrollY / maxScroll));

      const isDark = document.documentElement.dataset.theme === 'dark';
      ctx.clearRect(0, 0, width, height);

      if (routeKey === 'research') {
        const step = 64;
        const offsetY = -(scrollY * 0.18) % step;
        ctx.strokeStyle = isDark ? 'rgba(116, 174, 247, 0.065)' : 'rgba(11, 78, 162, 0.075)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < width; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        for (let y = offsetY; y < height; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();
      } else if (routeKey === 'teaching') {
        const lineStep = 52;
        const offsetY = -(scrollY * 0.14) % lineStep;
        ctx.strokeStyle = isDark ? 'rgba(78, 196, 180, 0.06)' : 'rgba(15, 118, 110, 0.065)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let y = offsetY; y < height; y += lineStep) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.stroke();
      }

      const pts = nodes.map((n, idx) => {
        const driftX = reducedMotion ? 0 : Math.sin(t * 0.32 + idx) * 16;
        const driftY = reducedMotion ? 0 : Math.cos(t * 0.26 + idx * 0.7) * 14;

        let x = n.bx * width + driftX;
        let y = ((n.by * height - scrollY * (0.15 + n.layer * 0.06)) % height + height) % height + driftY;

        if (routeKey === 'publications') {
          x = ((n.bx * width + scrollNorm * (n.layer % 2 === 0 ? 120 : -120)) % width + width) % width;
        }
        return { x, y, ...n };
      });

      const linkDist = routeKey === 'home' ? 175 : routeKey === 'research' ? 160 : 155;
      const boost = Math.min(0.12, scrollVelocity * 0.005);

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > linkDist) continue;
          const alpha = (1 - dist / linkDist) * ((isDark ? 0.26 : 0.22) + boost);

          ctx.strokeStyle =
            a.kind === 'accent' || b.kind === 'accent'
              ? isDark
                ? `rgba(217, 119, 87, ${alpha.toFixed(3)})`
                : `rgba(182, 84, 55, ${alpha.toFixed(3)})`
              : a.kind === 'teal'
                ? isDark
                  ? `rgba(78, 196, 180, ${alpha.toFixed(3)})`
                  : `rgba(15, 118, 110, ${alpha.toFixed(3)})`
                : isDark
                  ? `rgba(116, 174, 247, ${alpha.toFixed(3)})`
                  : `rgba(11, 78, 162, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          if (routeKey === 'publications') {
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5 - 20;
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
          } else {
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
          ctx.stroke();
        }
      }

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        ctx.fillStyle =
          p.kind === 'accent'
            ? isDark
              ? 'rgba(217, 119, 87, 0.48)'
              : 'rgba(182, 84, 55, 0.42)'
            : p.kind === 'teal'
              ? isDark
                ? 'rgba(78, 196, 180, 0.44)'
                : 'rgba(15, 118, 110, 0.40)'
              : isDark
                ? 'rgba(116, 174, 247, 0.40)'
                : 'rgba(11, 78, 162, 0.36)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        if (routeKey === 'updates' && i % 6 === 0) {
          const pulseR = 6 + ((t * 14 + i * 7 + scrollNorm * 40) % 28);
          const pulseAlpha = Math.max(0, (1 - pulseR / 34) * (isDark ? 0.26 : 0.22));
          ctx.strokeStyle = isDark
            ? `rgba(116, 174, 247, ${pulseAlpha.toFixed(3)})`
            : `rgba(11, 78, 162, ${pulseAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (!reducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    const onVisibility = () => {
      if (!document.hidden && !reducedMotion && rafId === null) {
        startTs = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const themeObs = new MutationObserver(() => {
      if (reducedMotion || document.hidden) drawFrame(performance.now());
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      themeObs.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [routeKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="ambient-bg-canvas fixed inset-0 z-0 pointer-events-none"
    />
  );
}
