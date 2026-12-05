import { useCallback, useEffect, useRef, useState } from 'react';

export interface ShowcasePoster {
  id: string;
  title: string;
  tag: string;
  imageUrl: string;
  alt: string;
  action: 'app' | 'windows' | { toolId: string };
}

const SHOWCASE_POSTERS: readonly ShowcasePoster[] = [
  {
    id: 'graph-router',
    title: '43+ FORMATS',
    tag: 'DIJKSTRA ROUTER',
    imageUrl: '/media/posters/formats-graph.webp',
    alt: '43+ Formats automatic multi-step Dijkstra conversion routing diagram',
    action: 'app',
  },
  {
    id: 'radial-donut',
    title: 'RADIAL DONUT',
    tag: '2-SIDED CURSOR WHEEL',
    imageUrl: '/media/posters/radial-donut.webp',
    alt: 'Radial Donut cursor-following file conversion menu',
    action: 'app',
  },
  {
    id: 'windows-explorer',
    title: 'EXPLORER APP',
    tag: 'RIGHT-CLICK & CTRL+ALT+C',
    imageUrl: '/media/posters/explorer-app.webp',
    alt: 'Windows File Explorer right-click integration and Donut overlay saving beside original files',
    action: 'windows',
  },
  {
    id: 'offline-suite',
    title: '35 UTILITIES',
    tag: 'OFFLINE DEV & MEDIA',
    imageUrl: '/media/posters/offline-suite.webp',
    alt: '35 offline developer, image, security, and data utility tools',
    action: 'app',
  },
  {
    id: 'pdf-images',
    title: 'IMAGE & PDF',
    tag: 'RESILIENT ENGINE',
    imageUrl: '/media/posters/image-pdf.webp',
    alt: 'Resilient image and PDF document conversion pipeline',
    action: { toolId: 'pdf-tools' },
  },
  {
    id: 'zero-upload',
    title: 'ZERO UPLOADS',
    tag: '100% LOCAL MEMORY',
    imageUrl: '/media/posters/zero-uploads.webp',
    alt: '100% browser-local execution with zero uploads and zero database',
    action: { toolId: 'file-inspector' },
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function mapPiecewise(x: number, domain: [number, number, number], range: [number, number, number]): number {
  if (x <= domain[0]) return range[0];
  if (x >= domain[2]) return range[2];
  if (x <= domain[1]) {
    const t = (x - domain[0]) / (domain[1] - domain[0]);
    return range[0] + (range[1] - range[0]) * t;
  }
  const t = (x - domain[1]) / (domain[2] - domain[1]);
  return range[1] + (range[2] - range[1]) * t;
}

interface PosterCarouselProps {
  onOpenApp: () => void;
  onOpenWindowsModal: () => void;
  onSelectTool: (toolId: string) => void;
  onDragStateChange: (dragging: boolean) => void;
}

export function PosterCarousel({
  onOpenApp,
  onOpenWindowsModal,
  onSelectTool,
  onDragStateChange,
}: PosterCarouselProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [selectedIndex, setSelectedIndex] = useState(1);
  const selectedRef = useRef(1);

  // Spring physics state (mirrors Flickity selectedAttraction: 0.015, friction: 0.25)
  const simRef = useRef({
    x: 0,
    velocity: 0,
    dragging: false,
    pointerId: -1,
    startX: 0,
    lastX: 0,
    dragOffset: 0,
    hasMoved: false,
    lastDragEndAt: 0,
    targets: [] as number[],
    stepWidth: 640,
  });

  const wheelLockUntilRef = useRef(0);
  const wheelQueuedDirRef = useRef<1 | -1 | 0>(0);
  const wheelQueueTimerRef = useRef<number | null>(null);

  const launchPoster = useCallback(
    (poster: ShowcasePoster) => {
      if (poster.action === 'app') {
        onOpenApp();
      } else if (poster.action === 'windows') {
        onOpenWindowsModal();
      } else {
        onSelectTool(poster.action.toolId);
      }
    },
    [onOpenApp, onOpenWindowsModal, onSelectTool],
  );

  const measureSlides = useCallback((snapToSelected: boolean) => {
    const root = rootRef.current;
    if (!root) return;
    const W = window.innerWidth;
    const isSmall = W <= 560;
    const isTablet = W <= 990;
    const cardW = W * (isSmall ? 0.7 : isTablet ? 0.66 : 0.427);
    const gap = W * 0.028; // 1.4vw side margins * 2
    const stride = cardW + gap;

    const targets: number[] = [];
    for (let i = 0; i < SHOWCASE_POSTERS.length; i++) {
      // Position of each slide's center in slider space
      targets.push(i * stride);
    }

    simRef.current.targets = targets;
    simRef.current.stepWidth = stride;

    cardRefs.current.forEach((el, i) => {
      if (!el) return;
      el.style.left = `${targets[i] - cardW / 2}px`;
    });

    if (snapToSelected) {
      simRef.current.x = -targets[selectedRef.current];
      simRef.current.velocity = 0;
    }
  }, []);

  const selectIndex = useCallback((nextIdx: number) => {
    const clamped = clamp(nextIdx, 0, SHOWCASE_POSTERS.length - 1);
    selectedRef.current = clamped;
    setSelectedIndex(clamped);
  }, []);

  // Physics + 3D perspective transformer loop
  useEffect(() => {
    measureSlides(true);

    let rafId = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const sim = simRef.current;
      const targets = sim.targets;
      if (!targets.length) return;

      const W = Math.max(320, window.innerWidth);
      const halfW = W * 0.5;
      const targetX = -targets[selectedRef.current];

      if (!sim.dragging) {
        const force = (targetX - sim.x) * 0.015;
        sim.velocity = (sim.velocity + force) * (1 - 0.25);
        sim.x += sim.velocity;
        if (Math.abs(targetX - sim.x) < 0.08 && Math.abs(sim.velocity) < 0.08) {
          sim.x = targetX;
          sim.velocity = 0;
        }
      }

      if (sliderRef.current) {
        sliderRef.current.style.transform = `translate3d(${halfW + sim.x}px, 0, 0)`;
      }

      // Transformer: offset from viewport center -> scale [0.5, 1, 0.5] and rotateY [-45, 0, 45]
      for (let i = 0; i < targets.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const offsetFromCenter = targets[i] + sim.x;
        const s = mapPiecewise(offsetFromCenter, [-W, 0, W], [0.5, 1, 0.5]);
        const r = mapPiecewise(offsetFromCenter, [-W, 0, W], [-45, 0, 45]);
        card.style.transform = `scale(${s.toFixed(4)}) perspective(${W}px) rotateY(${r.toFixed(2)}deg)`;
        card.style.zIndex = `${Math.round(s * 10)}`;
      }
    };

    rafId = requestAnimationFrame(tick);

    const onResize = () => measureSlides(true);
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      if (wheelQueueTimerRef.current !== null) {
        window.clearTimeout(wheelQueueTimerRef.current);
      }
    };
  }, [measureSlides]);

  // Wheel over posters: max 1 switch per 500ms, 1 queued step, passthrough at ends
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const stepBy = (dir: 1 | -1): boolean => {
      const next = selectedRef.current + dir;
      if (next < 0 || next >= SHOWCASE_POSTERS.length) {
        return false;
      }
      selectIndex(next);
      return true;
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 2 && Math.abs(e.deltaX) < 2) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;

      const dir: 1 | -1 = delta > 0 ? 1 : -1;
      const cur = selectedRef.current;
      // At ends, let wheel pass through to the page
      if ((dir < 0 && cur === 0) || (dir > 0 && cur === SHOWCASE_POSTERS.length - 1)) {
        return;
      }

      e.preventDefault();
      const now = performance.now();
      if (now < wheelLockUntilRef.current) {
        // Queue at most one extra step while mid-switch
        wheelQueuedDirRef.current = dir;
        if (wheelQueueTimerRef.current === null) {
          const wait = Math.max(0, wheelLockUntilRef.current - now);
          wheelQueueTimerRef.current = window.setTimeout(() => {
            wheelQueueTimerRef.current = null;
            const q = wheelQueuedDirRef.current;
            wheelQueuedDirRef.current = 0;
            if (q !== 0) {
              stepBy(q);
              wheelLockUntilRef.current = performance.now() + 500;
            }
          }, wait);
        }
        return;
      }

      if (stepBy(dir)) {
        wheelLockUntilRef.current = now + 500;
      }
    };

    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [selectIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const sim = simRef.current;
    sim.pointerId = e.pointerId;
    sim.startX = e.clientX;
    sim.lastX = e.clientX;
    sim.dragOffset = sim.x;
    sim.hasMoved = false;
    sim.velocity = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sim = simRef.current;
    if (sim.pointerId !== e.pointerId) return;
    const dxTotal = e.clientX - sim.startX;
    if (!sim.hasMoved && Math.abs(dxTotal) >= 10) {
      sim.hasMoved = true;
      sim.dragging = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      onDragStateChange(true);
    }
    if (sim.dragging) {
      const frameDx = e.clientX - sim.lastX;
      sim.velocity = frameDx;
      sim.x = sim.dragOffset + dxTotal;
    }
    sim.lastX = e.clientX;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const sim = simRef.current;
    if (sim.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragging = sim.dragging;
    sim.pointerId = -1;
    sim.dragging = false;
    sim.hasMoved = false;
    if (wasDragging) {
      onDragStateChange(false);
      // Snap to nearest slide accounting for resting momentum
      const projected = sim.x + sim.velocity * 12;
      let bestIdx = selectedRef.current;
      let bestDist = Infinity;
      for (let i = 0; i < sim.targets.length; i++) {
        const d = Math.abs(-sim.targets[i] - projected);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      selectIndex(bestIdx);
      sim.lastDragEndAt = Date.now();
    }
  };

  return (
    <div
      ref={rootRef}
      className="p-carousel"
      data-cursor-bubble-text="Drag"
      tabIndex={0}
      role="region"
      aria-label="Converter Toolkit Showcase Carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          selectIndex(selectedRef.current + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          selectIndex(selectedRef.current - 1);
        }
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="p-carousel-viewport">
        <div ref={sliderRef} className="p-carousel-slider">
          {SHOWCASE_POSTERS.map((poster, i) => {
            const isSelected = i === selectedIndex;
            return (
              <div
                key={poster.id}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className={`p-card${isSelected ? ' is-selected' : ''}`}
                onClick={() => {
                  if (Date.now() - simRef.current.lastDragEndAt < 80) return;
                  if (isSelected) {
                    launchPoster(poster);
                  } else {
                    selectIndex(i);
                  }
                }}
              >
                <div className="p-card-poster">
                  <img
                    src={poster.imageUrl}
                    alt={poster.alt}
                    className="p-card-img"
                    draggable={false}
                  />
                  <span className="p-card-badge">{poster.tag}</span>
                </div>
                <div className="p-card-meta">
                  <span>{poster.title}</span>
                  <button
                    type="button"
                    className="p-card-action"
                    tabIndex={isSelected ? 0 : -1}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      launchPoster(poster);
                    }}
                  >
                    <span>OPEN</span>
                    <svg className="p-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M2 8h11M9 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="square"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
