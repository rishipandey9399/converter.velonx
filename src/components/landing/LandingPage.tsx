import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import '../../styles/landing.css';
import { ConverterLogo } from '../common/ConverterLogo';
import { PosterCarousel } from './PosterCarousel';
import { createRetroPcScene, type RetroPcSceneController } from './RetroPcScene';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

const HERO_LOOP_VIDEO = '/media/hero-loop.mp4';
const HERO_POSTER_URL = '/media/hero-poster.webp';
const DIVE_VIDEO_URL = '/media/hero-dive.mp4';
const RETURN_VIDEO_URL = '/media/hero-return.mp4';
const CRT_STILL_URL = '/media/crt-stage.webp';

const BOOT_LINES = ['> booting local engine...', '> loading radial donut...', '> ready.'];

const MARQUEE_ITEMS = [
  'PNG TO WEBP',
  'JPEG TO PDF',
  'SVG TO ICO',
  'YAML TO XLSX',
  'MP4 TO GIF',
  'EXPLORER DONUT',
  '35 OFFLINE TOOLS',
];

const PANELS = [
  {
    num: '01',
    word: '43+',
    copy: 'FORMATS CONVERTED LOCALLY\nWITH AUTOMATIC MULTI-STEP ROUTING.',
  },
  {
    num: '02',
    word: 'DONUT',
    copy: 'DROP ANY FILE ANYWHERE.\nPICK OUTPUT FROM THE CURSOR WHEEL.',
  },
  {
    num: '03',
    word: 'WIN',
    copy: 'RIGHT-CLICK IN FILE EXPLORER\nAND SAVE BESIDE THE ORIGINAL.',
  },
  {
    num: '04',
    word: '35',
    copy: 'OFFLINE CODE-SPLIT TOOLS.\nZERO UPLOADS, ZERO DATABASE.',
  },
] as const;

export interface LandingPageProps {
  onOpenApp: () => void;
  onSelectTool: (toolId: string) => void;
  onOpenWindowsModal: () => void;
}

function ArrowRightSvg() {
  return (
    <svg className="p-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

function ArrowDownSvg() {
  return (
    <svg className="p-arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 2v11M4 9l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

function PixelCrtIcon() {
  return (
    <svg
      className="p-about-icon"
      viewBox="0 0 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path d="M1 0h6v1H1zM0 1h1v5H0zM7 1h1v5H7zM1 6h6v1H1zM2 2h1v2H2zM5 2h1v2H5zM2 5h4v1H2z" />
    </svg>
  );
}

function asScrambleVars(vars: {
  text: string;
  chars?: string;
  speed?: number;
  tweenLength?: boolean;
  revealDelay?: number;
  trim?: boolean;
}): ScrambleTextPlugin.Vars {
  return vars as ScrambleTextPlugin.Vars;
}

function splitElementChars(el: HTMLElement): HTMLElement[] {
  const existing = el.querySelectorAll<HTMLElement>('.p-c');
  if (existing.length > 0) {
    return Array.from(existing);
  }

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? '';
      if (!txt) return;
      const frag = document.createDocumentFragment();
      // Preserve whitespace runs and non-whitespace words
      const tokens = txt.split(/(\s+)/);
      for (const tok of tokens) {
        if (!tok) continue;
        if (/^\s+$/.test(tok)) {
          frag.appendChild(document.createTextNode(tok));
        } else {
          const wordSpan = document.createElement('span');
          wordSpan.className = 'p-w';
          for (const ch of tok) {
            const charSpan = document.createElement('span');
            charSpan.className = 'p-c';
            charSpan.setAttribute('data-o', ch);
            charSpan.textContent = ch;
            wordSpan.appendChild(charSpan);
          }
          frag.appendChild(wordSpan);
        }
      }
      node.parentNode?.replaceChild(frag, node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const elNode = node as HTMLElement;
      const tag = elNode.tagName.toLowerCase();
      if (tag === 'svg' || tag === 'br' || elNode.classList.contains('p-w') || elNode.classList.contains('p-c')) {
        return;
      }
      const children = Array.from(elNode.childNodes);
      for (const child of children) {
        walk(child);
      }
    }
  };

  walk(el);
  return Array.from(el.querySelectorAll<HTMLElement>('.p-c'));
}

function easeInOutQuart(x: number): number {
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(v: number): number {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
}

export function LandingPage({ onOpenApp, onSelectTool, onOpenWindowsModal }: LandingPageProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const loaderVisualRef = useRef<HTMLDivElement>(null);
  const loaderPctRef = useRef<HTMLSpanElement>(null);
  const loaderStatusRef = useRef<HTMLDivElement>(null);
  const segRefs = useRef<(HTMLDivElement | null)[]>([]);

  const heroHeaderRef = useRef<HTMLElement>(null);
  const loopLayerRef = useRef<HTMLDivElement>(null);
  const loopVideoRef = useRef<HTMLVideoElement>(null);
  const diveWrapRef = useRef<HTMLDivElement>(null);
  const diveVideoRef = useRef<HTMLVideoElement>(null);
  const returnVideoRef = useRef<HTMLVideoElement>(null);
  const diveShadeRef = useRef<HTMLDivElement>(null);
  const clickLayerRef = useRef<HTMLButtonElement>(null);
  const bootTextRef = useRef<HTMLDivElement>(null);
  const headlineLine1Ref = useRef<HTMLSpanElement>(null);
  const headlineLine2Ref = useRef<HTMLSpanElement>(null);
  const cornerCopyRef = useRef<HTMLDivElement>(null);
  const skipBtnRef = useRef<HTMLButtonElement>(null);
  const hairlineRef = useRef<HTMLDivElement>(null);

  const stageWrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const aboutRef = useRef<HTMLParagraphElement>(null);
  const sceneContainerRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileTrackInnerRef = useRef<HTMLDivElement>(null);

  const marqueeSectionRef = useRef<HTMLElement>(null);
  const marqueeScrubRef = useRef<HTMLDivElement>(null);
  const marqueeGroupRef = useRef<HTMLDivElement>(null);
  const marqueeCloneRef = useRef<HTMLDivElement>(null);

  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorTextRef = useRef<HTMLSpanElement>(null);
  const menuDropdownRef = useRef<HTMLDivElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [bootRendered, setBootRendered] = useState<{ lines: string[]; typing: boolean }>({
    lines: [],
    typing: false,
  });

  // Mutable orchestration refs
  const lenisRef = useRef<Lenis | null>(null);
  const pcSceneRef = useRef<RetroPcSceneController | null>(null);
  const marqueeTweenRef = useRef<gsap.core.Tween | null>(null);
  const reducedMotionRef = useRef(false);
  const motionPausedRef = useRef(false);
  const draggingCarouselRef = useRef(false);
  const heroStateRef = useRef<'loading' | 'idle' | 'diving' | 'done' | 'returning'>('loading');
  const diveDoneAtRef = useRef(0);
  const bootTokenRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const enterHeroRef = useRef<() => void>(() => { });
  const skipIntroRef = useRef<() => void>(() => { });
  const returnToHeroRef = useRef<() => void>(() => { });

  const scheduleTimer = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const decodeElement = useCallback(
    (
      el: HTMLElement | null,
      stagger: number,
      opts?: { duration?: number; revealDelay?: number; fromHidden?: boolean },
    ) => {
      if (!el) return;
      const chars = splitElementChars(el);
      if (!chars.length) return;
      if (reducedMotionRef.current) {
        gsap.set(chars, { opacity: 1 });
        for (const c of chars) {
          c.textContent = c.getAttribute('data-o') ?? c.textContent;
        }
        return;
      }
      if (opts?.fromHidden) {
        gsap.set(chars, { opacity: 0 });
      }
      gsap.killTweensOf(chars);
      gsap.set(chars, { opacity: 1, stagger });
      gsap.to(chars, {
        duration: opts?.duration ?? 0.3,
        stagger,
        scrambleText: asScrambleVars({
          text: '{original}',
          speed: 0,
          chars: '01',
          tweenLength: false,
          revealDelay: opts?.revealDelay ?? 0.2,
          trim: false,
        }),
      });
    },
    [],
  );

  const hoverScramble = useCallback((el: HTMLElement | null) => {
    if (!el || reducedMotionRef.current) return;
    const chars = splitElementChars(el);
    chars.forEach((ch, idx) => {
      const orig = ch.getAttribute('data-o') ?? ch.textContent ?? '';
      scheduleTimer(() => {
        gsap.to(ch, {
          duration: 0.3,
          scrambleText: asScrambleVars({
            text: orig,
            speed: 0,
            chars: '01',
            tweenLength: false,
            revealDelay: 0.2,
            trim: false,
          }),
        });
      }, 20 * idx);
    });
  }, [scheduleTimer]);

  // Synchronize panel restoration before React unmounts DOM nodes
  useLayoutEffect(() => {
    return () => {
      const steps = stepRefs.current;
      const panels = panelRefs.current;
      panels.forEach((panel, i) => {
        const step = steps[i];
        if (panel && step && panel.parentNode !== step) {
          step.appendChild(panel);
        }
      });
    };
  }, []);

  // CRT boot typing effect (cover math pinned onto 1920x1080 CRT rectangle x:658 y:250 w:609 h:508)
  const positionBootText = useCallback(() => {
    const box = bootTextRef.current;
    if (!box) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const s = Math.max(vw / 1920, vh / 1080);
    const ox = (vw - 1920 * s) / 2;
    const oy = (vh - 1080 * s) / 2;
    box.style.left = `${ox + (658 + 82) * s}px`;
    box.style.top = `${oy + (250 + 230) * s}px`;
    box.style.fontSize = `${Math.max(8, 20 * s)}px`;
  }, []);

  const startBootTyping = useCallback(() => {
    const token = ++bootTokenRef.current;
    positionBootText();

    if (reducedMotionRef.current) {
      setBootRendered({ lines: [...BOOT_LINES], typing: false });
      return;
    }

    setBootRendered({ lines: [''], typing: true });
    let lineIdx = 0;
    let charIdx = 0;

    const step = () => {
      if (bootTokenRef.current !== token) return;
      const currentLine = BOOT_LINES[lineIdx];
      if (charIdx <= currentLine.length) {
        const nextLines = BOOT_LINES.slice(0, lineIdx);
        nextLines.push(currentLine.slice(0, charIdx));
        setBootRendered({ lines: nextLines, typing: true });
        charIdx += 1;
        scheduleTimer(step, 34);
      } else if (lineIdx < BOOT_LINES.length - 1) {
        lineIdx += 1;
        charIdx = 0;
        scheduleTimer(step, 260);
      } else {
        setBootRendered({ lines: [...BOOT_LINES], typing: false });
      }
    };

    step();
  }, [positionBootText, scheduleTimer]);

  // Menu dropdown staggered decode when opening
  useEffect(() => {
    if (!menuOpen || !menuDropdownRef.current) return;
    const rows = Array.from(menuDropdownRef.current.querySelectorAll<HTMLElement>('.p-menu-row'));
    const allChars: HTMLElement[] = [];
    rows.forEach((row) => {
      const spans = row.querySelectorAll<HTMLElement>('.p-menu-label, .p-menu-idx');
      spans.forEach((s) => allChars.push(...splitElementChars(s)));
    });
    if (reducedMotionRef.current) {
      gsap.set(allChars, { opacity: 1 });
      return;
    }
    gsap.set(allChars, { opacity: 0 });
    const tId = scheduleTimer(() => {
      allChars.forEach((ch, idx) => {
        const orig = ch.getAttribute('data-o') ?? ch.textContent ?? '';
        scheduleTimer(() => {
          gsap.set(ch, { opacity: 1 });
          gsap.to(ch, {
            duration: 0.3,
            scrambleText: asScrambleVars({
              text: orig,
              speed: 0,
              chars: '01',
              tweenLength: false,
              revealDelay: 0.2,
              trim: false,
            }),
          });
        }, 20 * idx);
      });
    }, 400);
    return () => window.clearTimeout(tId);
  }, [menuOpen, scheduleTimer]);

  // Main GSAP / Lenis / Three.js lifecycle
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    document.documentElement.classList.add('phosphor-lenis');
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);

    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const updateViewportVars = () => {
      root.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
      positionBootText();
    };
    updateViewportVars();

    // Split text on all decoding elements
    const scrambleEls = Array.from(
      root.querySelectorAll<HTMLElement>(
        '[data-transition-scramble], [data-scroll-scramble], [data-decode-hidden]',
      ),
    );
    scrambleEls.forEach((el) => splitElementChars(el));

    // Setup Lenis
    const lenis = new Lenis({ duration: 1 });
    lenisRef.current = lenis;
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    // Custom cursor bubble setup (desktop pointer only)
    const isCoarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    const cursorPos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const mousePos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let cursorTargetEl: HTMLElement | null = null;
    let cursorTickerFn: (() => void) | null = null;

    if (!isCoarsePointer && cursorRef.current) {
      const bubble = cursorRef.current;
      cursorTickerFn = () => {
        if (window.innerWidth <= 990) {
          bubble.removeAttribute('data-visible');
          return;
        }
        const deltaRatio = gsap.ticker.deltaRatio();
        const factor = draggingCarouselRef.current ? 0.75 : 0.15;
        const dt = 1 - Math.pow(1 - factor, deltaRatio);
        cursorPos.x += (mousePos.x - cursorPos.x) * dt;
        cursorPos.y += (mousePos.y - cursorPos.y) * dt;
        bubble.style.transform = `translate3d(${cursorPos.x}px, ${cursorPos.y}px, 0)`;
      };
      gsap.ticker.add(cursorTickerFn);
    }

    const hideCursorBubble = () => {
      cursorTargetEl = null;
      cursorRef.current?.removeAttribute('data-visible');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      mousePos.x = e.clientX;
      mousePos.y = e.clientY;
      if (isCoarsePointer || window.innerWidth <= 990) {
        hideCursorBubble();
        return;
      }
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor-bubble-text]');
      if (target && heroStateRef.current !== 'diving') {
        const txt = target.getAttribute('data-cursor-bubble-text') ?? '';
        if (target !== cursorTargetEl) {
          cursorTargetEl = target;
          cursorRef.current?.setAttribute('data-visible', 'true');
          if (cursorTextRef.current) {
            if (reducedMotionRef.current) {
              cursorTextRef.current.textContent = txt;
            } else {
              gsap.killTweensOf(cursorTextRef.current);
              gsap.to(cursorTextRef.current, {
                duration: 0.8,
                delay: 0.4,
                scrambleText: asScrambleVars({
                  text: txt,
                  speed: 0.8,
                  chars: '01',
                }),
              });
            }
          }
        }
      } else if (cursorTargetEl) {
        hideCursorBubble();
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Setup Three.js Retro PC scene
    const sceneEl = sceneContainerRef.current;
    if (sceneEl) {
      pcSceneRef.current = createRetroPcScene(sceneEl, {
        reducedMotion: reducedMotionRef.current,
        observeTarget: stageRef.current,
      });
    }

    // Complete hero transition into interactive CRT stage
    const finishToStage = (fastAbout: boolean) => {
      heroStateRef.current = 'done';
      diveDoneAtRef.current = performance.now();
      setHeroVisible(false);
      if (heroHeaderRef.current) {
        heroHeaderRef.current.style.display = 'none';
      }
      if (aboutRef.current) {
        if (fastAbout && !reducedMotionRef.current) {
          decodeElement(aboutRef.current, 0.015, {
            duration: 0.15,
            revealDelay: 0.15,
            fromHidden: true,
          });
        } else {
          const chars = splitElementChars(aboutRef.current);
          gsap.set(chars, { opacity: 1 });
          chars.forEach((c) => {
            c.textContent = c.getAttribute('data-o') ?? c.textContent;
          });
        }
      }
      lenis.start();
    };

    const enterHero = () => {
      if (heroStateRef.current !== 'idle') return;
      heroStateRef.current = 'diving';
      hideCursorBubble();
      if (clickLayerRef.current) {
        clickLayerRef.current.style.pointerEvents = 'none';
      }

      if (aboutRef.current) {
        const chars = splitElementChars(aboutRef.current);
        gsap.set(chars, { opacity: 0 });
      }

      if (reducedMotionRef.current) {
        if (aboutRef.current) {
          const chars = splitElementChars(aboutRef.current);
          gsap.set(chars, { opacity: 1 });
        }
        gsap.to(heroHeaderRef.current, {
          autoAlpha: 0,
          duration: 0.6,
          onComplete: () => finishToStage(false),
        });
        return;
      }

      const wrap = diveWrapRef.current;
      const diveVid = diveVideoRef.current;
      const retVid = returnVideoRef.current;
      const shade = diveShadeRef.current;
      const loopVid = loopVideoRef.current;

      if (retVid) retVid.style.display = 'none';
      if (diveVid) {
        diveVid.style.display = 'block';
        diveVid.currentTime = 0;
        void diveVid.play().catch(() => { });
      }
      if (shade) gsap.set(shade, { opacity: 1 });
      if (wrap) {
        gsap.to(wrap, { opacity: 1, duration: 0.45, ease: 'sine.inOut' });
      }
      if (shade) {
        gsap.to(shade, { opacity: 0, duration: 1.8, delay: 0.35, ease: 'sine.inOut' });
      }
      if (bootTextRef.current) {
        gsap.to(bootTextRef.current, { autoAlpha: 0, duration: 0.35 });
      }

      if (headlineLine1Ref.current) {
        gsap.to(headlineLine1Ref.current, { xPercent: -100, duration: 1.5, ease: 'power4.in' });
      }
      if (headlineLine2Ref.current) {
        gsap.to(headlineLine2Ref.current, { xPercent: 100, duration: 1.5, ease: 'power4.in' });
      }
      gsap.to([cornerCopyRef.current, skipBtnRef.current, hairlineRef.current].filter(Boolean), {
        autoAlpha: 0,
        duration: 1.5,
        ease: 'power4.in',
      });

      const hideLoopId = scheduleTimer(() => {
        if (heroStateRef.current !== 'diving') return;
        if (loopLayerRef.current) loopLayerRef.current.style.visibility = 'hidden';
        loopVid?.pause();
      }, 1050);

      const dur = diveVid && Number.isFinite(diveVid.duration) && diveVid.duration > 1 ? diveVid.duration : 6.46;
      const decodeMs = Math.max(800, (dur - 1.0) * 1000);

      let fastForwarded = false;
      const fastForward = () => {
        if (fastForwarded || heroStateRef.current !== 'diving') return;
        if ((diveVid?.currentTime ?? 0) < 3.2) return;
        fastForwarded = true;
        window.removeEventListener('wheel', fastForward);
        window.removeEventListener('touchmove', fastForward);
        if (aboutRef.current) {
          const chars = splitElementChars(aboutRef.current);
          gsap.set(chars, { opacity: 1 });
          chars.forEach((c) => {
            c.textContent = c.getAttribute('data-o') ?? c.textContent;
          });
        }
        gsap.to(heroHeaderRef.current, {
          autoAlpha: 0,
          duration: 0.8,
          ease: 'power2.inOut',
          onComplete: () => finishToStage(false),
        });
      };

      window.addEventListener('wheel', fastForward, { passive: true });
      window.addEventListener('touchmove', fastForward, { passive: true });

      scheduleTimer(() => {
        window.removeEventListener('wheel', fastForward);
        window.removeEventListener('touchmove', fastForward);
        window.clearTimeout(hideLoopId);
        if (fastForwarded || heroStateRef.current !== 'diving') return;

        decodeElement(aboutRef.current, 0.015, {
          duration: 0.15,
          revealDelay: 0.15,
          fromHidden: true,
        });

        gsap.to(heroHeaderRef.current, {
          opacity: 0,
          duration: 2.0,
          delay: 0.5,
          ease: 'none',
          onComplete: () => {
            if (heroStateRef.current === 'diving') {
              finishToStage(false);
            }
          },
        });
        scheduleTimer(() => {
          if (heroStateRef.current === 'diving' || heroStateRef.current === 'done') {
            lenis.start();
          }
        }, 1500);
      }, decodeMs);
    };

    const skipIntro = () => {
      if (heroStateRef.current === 'done' || heroStateRef.current === 'returning') return;
      heroStateRef.current = 'done';
      diveDoneAtRef.current = performance.now();
      hideCursorBubble();
      lenis.start();

      gsap.to(
        [
          loopLayerRef.current,
          headlineLine1Ref.current,
          headlineLine2Ref.current,
          cornerCopyRef.current,
          skipBtnRef.current,
          hairlineRef.current,
          bootTextRef.current,
        ].filter(Boolean),
        { autoAlpha: 0, duration: 1.0, ease: 'power4.inOut' },
      );

      if (aboutRef.current) {
        const chars = splitElementChars(aboutRef.current);
        gsap.set(chars, { opacity: 1 });
        chars.forEach((c) => {
          c.textContent = c.getAttribute('data-o') ?? c.textContent;
        });
        gsap.fromTo(aboutRef.current, { opacity: 0 }, { opacity: 1, duration: 1.0, ease: 'power4.inOut' });
      }

      scheduleTimer(() => {
        setHeroVisible(false);
        if (heroHeaderRef.current) {
          heroHeaderRef.current.style.display = 'none';
        }
        loopVideoRef.current?.pause();
      }, 1000);
    };

    const returnToHero = () => {
      if (heroStateRef.current !== 'done') return;
      heroStateRef.current = 'returning';
      lenis.stop();
      window.scrollTo(0, 0);
      lenis.scrollTo(0, { immediate: true, force: true });

      const header = heroHeaderRef.current;
      const loopLayer = loopLayerRef.current;
      const loopVid = loopVideoRef.current;
      const wrap = diveWrapRef.current;
      const diveVid = diveVideoRef.current;
      const retVid = returnVideoRef.current;
      const shade = diveShadeRef.current;

      setHeroVisible(true);
      if (header) {
        header.style.display = 'block';
        gsap.killTweensOf(header);
        gsap.set(header, { opacity: 0, autoAlpha: 1 });
        gsap.to(header, { opacity: 1, duration: 0.5, ease: 'sine.inOut' });
      }

      if (reducedMotionRef.current) {
        if (loopLayer) gsap.set(loopLayer, { autoAlpha: 1, visibility: 'visible' });
        if (wrap) gsap.set(wrap, { opacity: 0 });
        if (headlineLine1Ref.current) gsap.set(headlineLine1Ref.current, { xPercent: 0, autoAlpha: 1 });
        if (headlineLine2Ref.current) gsap.set(headlineLine2Ref.current, { xPercent: 0, autoAlpha: 1 });
        if (cornerCopyRef.current) gsap.set(cornerCopyRef.current, { autoAlpha: 1 });
        if (skipBtnRef.current) gsap.set(skipBtnRef.current, { autoAlpha: 1 });
        if (hairlineRef.current) gsap.set(hairlineRef.current, { autoAlpha: 1 });
        if (bootTextRef.current) gsap.set(bootTextRef.current, { autoAlpha: 1 });
        if (clickLayerRef.current) clickLayerRef.current.style.pointerEvents = 'auto';
        startBootTyping();
        if (loopVid && !motionPausedRef.current) void loopVid.play().catch(() => { });
        heroStateRef.current = 'idle';
        return;
      }

      if (loopLayer) {
        gsap.set(loopLayer, { autoAlpha: 1, visibility: 'visible' });
      }
      if (loopVid) {
        loopVid.pause();
        loopVid.currentTime = 0;
      }
      if (headlineLine1Ref.current) gsap.set(headlineLine1Ref.current, { xPercent: -100, autoAlpha: 1 });
      if (headlineLine2Ref.current) gsap.set(headlineLine2Ref.current, { xPercent: 100, autoAlpha: 1 });
      if (cornerCopyRef.current) gsap.set(cornerCopyRef.current, { autoAlpha: 0 });
      if (skipBtnRef.current) gsap.set(skipBtnRef.current, { autoAlpha: 0 });
      if (hairlineRef.current) gsap.set(hairlineRef.current, { autoAlpha: 0 });
      if (bootTextRef.current) gsap.set(bootTextRef.current, { autoAlpha: 0 });

      if (wrap) gsap.set(wrap, { opacity: 1 });
      if (diveVid) diveVid.style.display = 'none';
      if (shade) gsap.set(shade, { opacity: 0 });
      if (retVid) {
        retVid.style.display = 'block';
        retVid.currentTime = 0.35;
        retVid.playbackRate = 1.4;
        void retVid.play().catch(() => { });
      }

      const rawDur =
        retVid && Number.isFinite(retVid.duration) && retVid.duration > 1.5 ? retVid.duration : 6.46;
      const rd = Math.max(2.0, (rawDur - 0.35) / 1.4);

      if (shade) {
        gsap.to(shade, {
          opacity: 1,
          duration: 1.6,
          delay: Math.max(0, rd - 1.7),
          ease: 'sine.inOut',
        });
      }

      scheduleTimer(() => {
        if (heroStateRef.current !== 'returning') return;
        if (loopVid && !motionPausedRef.current) {
          void loopVid.play().catch(() => { });
        }
        if (headlineLine1Ref.current) {
          gsap.to(headlineLine1Ref.current, { xPercent: 0, duration: 1.5, ease: 'power4.out' });
        }
        if (headlineLine2Ref.current) {
          gsap.to(headlineLine2Ref.current, { xPercent: 0, duration: 1.5, ease: 'power4.out' });
        }
        gsap.to([cornerCopyRef.current, skipBtnRef.current, hairlineRef.current].filter(Boolean), {
          autoAlpha: 1,
          duration: 0.8,
        });
        decodeElement(cornerCopyRef.current, 0.0125, { fromHidden: true });
        if (bootTextRef.current) {
          gsap.to(bootTextRef.current, { autoAlpha: 1, duration: 0.6 });
        }
        startBootTyping();
        if (clickLayerRef.current) {
          clickLayerRef.current.style.pointerEvents = 'auto';
        }
        heroStateRef.current = 'idle';
      }, Math.max(200, (rd - 0.55) * 1000));

      scheduleTimer(() => {
        if (wrap) {
          gsap.to(wrap, { opacity: 0, duration: 0.45, ease: 'sine.inOut' });
        }
      }, Math.max(300, (rd - 0.45) * 1000));
    };

    enterHeroRef.current = enterHero;
    skipIntroRef.current = skipIntro;
    returnToHeroRef.current = returnToHero;

    // Input listeners for idle hero dive & reversible pull-out at page top
    let touchStartY = 0;
    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? touchStartY;
      const dy = touchStartY - y;
      if (heroStateRef.current === 'idle' && dy > 24) {
        enterHero();
      } else if (
        heroStateRef.current === 'done' &&
        dy < -36 &&
        window.scrollY <= 2 &&
        performance.now() - diveDoneAtRef.current > 700
      ) {
        returnToHero();
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (heroStateRef.current === 'idle' && e.deltaY > 4) {
        enterHero();
      } else if (
        heroStateRef.current === 'done' &&
        e.deltaY < -8 &&
        window.scrollY <= 2 &&
        performance.now() - diveDoneAtRef.current > 700
      ) {
        returnToHero();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (heroStateRef.current === 'idle' && (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ')) {
        enterHero();
      } else if (
        heroStateRef.current === 'done' &&
        (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home') &&
        window.scrollY <= 2 &&
        performance.now() - diveDoneAtRef.current > 700
      ) {
        e.preventDefault();
        returnToHero();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    // Loader timeline (exact original timings)
    const loaderEl = loaderRef.current;
    const loaderVisual = loaderVisualRef.current;
    const loaderPct = loaderPctRef.current;
    const loaderStatus = loaderStatusRef.current;
    const segs = segRefs.current.filter((s): s is HTMLDivElement => s !== null);

    if (reducedMotionRef.current) {
      if (loaderVisual) gsap.set(loaderVisual, { opacity: 1 });
      if (loaderPct) loaderPct.textContent = '100%';
      gsap.set(segs, { opacity: 1 });
      if (loaderStatus) loaderStatus.textContent = 'LOCAL ENGINE READY';
      scheduleTimer(() => {
        if (loaderEl) loaderEl.style.display = 'none';
        heroStateRef.current = 'idle';
        window.scrollTo(0, 0);
        decodeElement(root.querySelector('.p-brand-word'), 0.04);
        decodeElement(root.querySelector('.p-powered-by'), 0.0125);
        decodeElement(root.querySelector('.p-menu-tab-text'), 0.04);
        decodeElement(root.querySelector('.p-nav-cta-text'), 0.03);
        decodeElement(root.querySelector('.p-pill-label'), 0.0125);
        decodeElement(headlineLine1Ref.current, 0.075);
        decodeElement(headlineLine2Ref.current, 0.075);
        decodeElement(cornerCopyRef.current, 0.0125);
        decodeElement(skipBtnRef.current, 0.03);
        startBootTyping();
        scheduleTimer(() => {
          if (heroStateRef.current === 'idle') {
            enterHero();
          }
        }, 600);
      }, 200);
    } else {
      const counter = { val: 0 };
      const tl = gsap.timeline();
      tl.to(loaderVisual, { opacity: 1, duration: 0.5 }, 0)
        .to(
          counter,
          {
            val: 100,
            duration: 2.2,
            snap: { val: 1 },
            ease: 'power1.inOut',
            onUpdate: () => {
              if (loaderPct) loaderPct.textContent = `${Math.round(counter.val)}%`;
            },
          },
          0.3,
        )
        .add(() => {
          gsap.set(segs, { opacity: 1, stagger: 0.075 });
        }, 0.6)
        .to(
          loaderStatus,
          {
            duration: 0.8,
            scrambleText: asScrambleVars({
              text: 'BOOTING LOCAL ENGINE ...',
              speed: 0.8,
            }),
          },
          1.6,
        )
        .to(loaderVisual, { scale: 0.5, duration: 1.4, ease: 'power4.in' }, 2.6)
        .to(
          loaderEl,
          {
            autoAlpha: 0,
            duration: 0.8,
            ease: 'power2.inOut',
            onStart: () => {
              window.scrollTo(0, 0);
            },
            onComplete: () => {
              if (loaderEl) loaderEl.style.display = 'none';
            },
          },
          3.0,
        );

      // Page enter at 3.5s
      scheduleTimer(() => {
        heroStateRef.current = 'idle';
        decodeElement(root.querySelector('.p-brand-word'), 0.04, { fromHidden: true });
        decodeElement(root.querySelector('.p-powered-by'), 0.0125, { fromHidden: true });
        decodeElement(root.querySelector('.p-menu-tab-text'), 0.04, { fromHidden: true });
        decodeElement(root.querySelector('.p-nav-cta-text'), 0.03, { fromHidden: true });
        decodeElement(root.querySelector('.p-pill-label'), 0.0125, { fromHidden: true });
        decodeElement(headlineLine1Ref.current, 0.075, { fromHidden: true });
        decodeElement(headlineLine2Ref.current, 0.075, { fromHidden: true });
        decodeElement(cornerCopyRef.current, 0.0125, { fromHidden: true });
        decodeElement(skipBtnRef.current, 0.03, { fromHidden: true });

        // 0.7s later start typing CRT boot text
        scheduleTimer(() => {
          if (heroStateRef.current === 'idle') {
            startBootTyping();
          }
        }, 700);

        // Automatically dive 4.3s after page enter if visitor hasn't acted yet
        scheduleTimer(() => {
          if (heroStateRef.current === 'idle') {
            enterHero();
          }
        }, 4300);
      }, 3500);
    }

    // Section 2 & 3 ScrollTrigger Choreography (Desktop >= 991px & Mobile <= 990px via matchMedia)
    const mm = gsap.matchMedia();
    const howEl = howRef.current;

    // Track scroll progress P -> 3D computer scene
    const stProgress = ScrollTrigger.create({
      trigger: howEl,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: () => {
        if (!howEl || !pcSceneRef.current) return;
        const p = -howEl.getBoundingClientRect().top / Math.max(1, window.innerHeight);
        pcSceneRef.current.setScrollProgress(p);
      },
    });

    // Desktop >= 991px: slide panel 01 from right + 3D scene from left while about blurs away
    mm.add('(min-width: 991px)', () => {
      const panels = panelRefs.current.filter((p): p is HTMLDivElement => p !== null);
      const steps = stepRefs.current;
      panels.forEach((p, idx) => {
        const s = steps[idx];
        if (s && p.parentNode !== s) s.appendChild(p);
        gsap.set(p, { clearProps: 'transform,opacity' });
      });

      const panel1 = panels[0];
      if (howEl && panel1 && aboutRef.current && sceneContainerRef.current) {
        const entryTl = gsap.timeline({
          scrollTrigger: {
            trigger: howEl,
            start: '0% 0%',
            end: '0% -100%',
            scrub: 0,
          },
        });
        entryTl
          .fromTo(panel1, { xPercent: 110 }, { xPercent: 0, duration: 1, ease: 'power1.out' }, 0)
          .to(
            aboutRef.current,
            { autoAlpha: 0, filter: 'blur(0.5em)', scale: 0.8, duration: 0.75, ease: 'none' },
            0,
          )
          .fromTo(
            sceneContainerRef.current,
            { xPercent: -100 },
            { xPercent: 0, duration: 1, ease: 'power1.out' },
            0,
          );
      }

      // Decode each panel's text once when reaching 90% viewport
      panels.forEach((panel) => {
        const kicker = panel.querySelector<HTMLElement>('.p-panel-kicker');
        const word = panel.querySelector<HTMLElement>('.p-panel-word');
        const copy = panel.querySelector<HTMLElement>('.p-panel-copy');
        ScrollTrigger.create({
          trigger: panel,
          start: '0% 90%',
          once: true,
          onEnter: () => {
            decodeElement(kicker, 0.0125, { fromHidden: true });
            decodeElement(word, 0.1, { fromHidden: true });
            decodeElement(copy, 0.0125, { fromHidden: true });
          },
        });
      });

      pcSceneRef.current?.resize();
    });

    // Tablet & Mobile <= 990px: move panels into bottom track, fixed split horizontal sliding
    mm.add('(max-width: 990px)', () => {
      const panels = panelRefs.current.filter((p): p is HTMLDivElement => p !== null);
      const track = mobileTrackRef.current;
      const trackInner = mobileTrackInnerRef.current;
      if (trackInner) {
        panels.forEach((p) => {
          gsap.set(p, { clearProps: 'transform,opacity' });
          trackInner.appendChild(p);
        });
      }

      let curTrackX = 0;
      let targetTrackX = 0;
      let activeMobilePanel = -1;
      let prevMs = performance.now();

      const decodePanelIdx = (idx: number) => {
        if (idx === activeMobilePanel || idx < 0 || idx >= panels.length) return;
        activeMobilePanel = idx;
        const p = panels[idx];
        decodeElement(p.querySelector<HTMLElement>('.p-panel-kicker'), 0.0125, { fromHidden: true });
        decodeElement(p.querySelector<HTMLElement>('.p-panel-word'), 0.1, { fromHidden: true });
        decodeElement(p.querySelector<HTMLElement>('.p-panel-copy'), 0.0125, { fromHidden: true });
      };

      if (howEl && track && aboutRef.current && sceneContainerRef.current) {
        const entryTl = gsap.timeline({
          scrollTrigger: {
            trigger: howEl,
            start: '0% 0%',
            end: '0% -100%',
            scrub: 0,
            onEnter: () => decodePanelIdx(0),
          },
        });
        entryTl
          .fromTo(track, { yPercent: 100 }, { yPercent: 0, duration: 1, ease: 'power1.out' }, 0)
          .to(
            aboutRef.current,
            { autoAlpha: 0, filter: 'blur(0.5em)', scale: 0.8, duration: 0.75, ease: 'none' },
            0,
          )
          .fromTo(
            sceneContainerRef.current,
            { xPercent: -100 },
            { xPercent: 0, duration: 1, ease: 'power1.out' },
            0,
          );
      }

      const mobileTicker = () => {
        if (!howEl || !trackInner) return;
        const now = performance.now();
        const dt = Math.min(64, now - prevMs);
        prevMs = now;

        const p = -howEl.getBoundingClientRect().top / Math.max(1, window.innerHeight);
        if (p >= 0.3) decodePanelIdx(0);
        const rel = p - 1;
        if (rel <= 0) {
          targetTrackX = 0;
        } else {
          const seg = Math.floor(rel);
          const f = rel - seg;
          const mapped = Math.max(0, Math.min(3, seg + smoothstep((f - 0.18) / 0.64)));
          targetTrackX = mapped;
          const nearest = Math.round(mapped);
          if (nearest >= 0 && nearest <= 3) decodePanelIdx(nearest);
        }

        const k = 1 - Math.pow(0.88, dt / 16.7);
        curTrackX += (targetTrackX - curTrackX) * k;
        trackInner.style.transform = `translate3d(${-curTrackX * 100}%, 0, 0)`;
      };

      gsap.ticker.add(mobileTicker);
      pcSceneRef.current?.resize();

      return () => {
        gsap.ticker.remove(mobileTicker);
        if (trackInner) trackInner.style.transform = '';
      };
    });

    // Credits heading decode & direction-flipping Marquee
    const creditsH2 = root.querySelector<HTMLElement>('.p-credits-h2');
    if (creditsH2) {
      ScrollTrigger.create({
        trigger: creditsH2,
        start: '0% 90%',
        once: true,
        onEnter: () => decodeElement(creditsH2, 0.06, { fromHidden: true }),
      });
    }

    const setupMarquee = () => {
      marqueeTweenRef.current?.kill();
      const group = marqueeGroupRef.current;
      const clone = marqueeCloneRef.current;
      if (!group || !clone) return;
      const groupWidth = Math.max(300, group.offsetWidth);
      const speedMult = window.innerWidth <= 540 ? 0.25 : window.innerWidth <= 1024 ? 0.5 : 1;
      const dur = Math.max(4, 22 * (groupWidth / Math.max(320, window.innerWidth)) * speedMult);

      gsap.set([group, clone], { xPercent: 50 });
      const mTween = gsap.to([group, clone], {
        xPercent: -100,
        repeat: -1,
        ease: 'none',
        duration: dur,
      });
      mTween.totalProgress(0.5);
      if (reducedMotionRef.current || motionPausedRef.current) {
        mTween.pause();
      }
      marqueeTweenRef.current = mTween;
    };
    setupMarquee();

    if (marqueeSectionRef.current) {
      ScrollTrigger.create({
        trigger: marqueeSectionRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onEnter: () => {
          if (!reducedMotionRef.current && !motionPausedRef.current) marqueeTweenRef.current?.play();
        },
        onEnterBack: () => {
          if (!reducedMotionRef.current && !motionPausedRef.current) marqueeTweenRef.current?.play();
        },
        onLeave: () => marqueeTweenRef.current?.pause(),
        onLeaveBack: () => marqueeTweenRef.current?.pause(),
        onUpdate: (self) => {
          if (marqueeTweenRef.current) {
            marqueeTweenRef.current.timeScale(self.direction >= 0 ? 1 : -1);
          }
        },
      });

      if (marqueeScrubRef.current) {
        gsap.fromTo(
          marqueeScrubRef.current,
          { x: '10vw' },
          {
            x: '-10vw',
            ease: 'none',
            scrollTrigger: {
              trigger: marqueeSectionRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0,
            },
          },
        );
      }
    }

    const onResize = () => {
      updateViewportVars();
      pcSceneRef.current?.resize();
      setupMarquee();
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize);

    return () => {
      document.documentElement.classList.remove('phosphor-lenis');
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);

      if (cursorTickerFn) gsap.ticker.remove(cursorTickerFn);
      gsap.ticker.remove(tickerFn);
      marqueeTweenRef.current?.kill();
      stProgress.kill();
      mm.revert();
      ScrollTrigger.getAll().forEach((st) => st.kill());
      gsap.killTweensOf(root.querySelectorAll('*'));
      lenis.destroy();
      pcSceneRef.current?.dispose();
      pcSceneRef.current = null;
    };
  }, [decodeElement, positionBootText, scheduleTimer, startBootTyping]);

  // Toggle WCAG 2.2 Pause/Play for continuous animations > 5s
  const toggleMotionPause = useCallback(() => {
    setMotionPaused((prev) => {
      const next = !prev;
      motionPausedRef.current = next;
      pcSceneRef.current?.setMotionPaused(next);
      if (next) {
        loopVideoRef.current?.pause();
        marqueeTweenRef.current?.pause();
      } else {
        if (heroStateRef.current === 'idle') {
          void loopVideoRef.current?.play().catch(() => { });
        }
        if (!reducedMotionRef.current) {
          marqueeTweenRef.current?.play();
        }
      }
      return next;
    });
  }, []);

  // Anchor smooth navigation
  const scrollToTarget = useCallback((target: number | HTMLElement) => {
    setMenuOpen(false);
    const runScroll = () => {
      const lenis = lenisRef.current;
      if (!lenis) return;
      lenis.start();
      lenis.scrollTo(target, {
        duration: 1,
        easing: easeInOutQuart,
        force: true,
      });
    };

    if (heroStateRef.current === 'loading' || heroStateRef.current === 'idle' || heroStateRef.current === 'diving') {
      skipIntroRef.current();
      scheduleTimer(runScroll, 50);
    } else {
      runScroll();
    }
  }, [scheduleTimer]);

  const handleGoTop = useCallback(() => {
    setMenuOpen(false);
    if (heroStateRef.current === 'done') {
      returnToHeroRef.current();
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleExplorePanel = useCallback(
    (panelIndex: number) => {
      if (panelIndex >= 4) {
        const creditsEl = document.getElementById('toolkit');
        if (creditsEl) scrollToTarget(creditsEl);
        return;
      }
      const howEl = howRef.current;
      if (!howEl) return;
      const howTop = howEl.getBoundingClientRect().top + window.scrollY;
      // Panel 1 starts at howTop + 1 viewport; panel N starts N+1 viewports down
      const targetY = howTop + (panelIndex + 1) * window.innerHeight;
      scrollToTarget(targetY);
    },
    [scrollToTarget],
  );

  // Escape closes menu dropdown
  useEffect(() => {
    if (!menuOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [menuOpen]);

  return (
    <div
      ref={rootRef}
      className="phosphor-landing"
      data-motion-paused={motionPaused ? 'true' : 'false'}
    >
      {/* Fixed Top Navigation */}
      <header className="p-nav" aria-label="Converter Landing Navigation">
        <div className="p-nav-left">
          <button
            type="button"
            className="p-brand-btn"
            data-hover-scramble
            onClick={handleGoTop}
            onMouseEnter={(e) => hoverScramble(e.currentTarget.querySelector('.p-brand-word'))}
          >
            <ConverterLogo variant="mark" size={24} animated decorative className="shrink-0" />
            <span className="p-brand-word" data-transition-scramble>
              CONVERTER
            </span>
          </button>
          <div className="p-powered-by" data-transition-scramble>
            POWERED BY
            <br />
            100% LOCAL BROWSER ENGINE
          </div>
        </div>

        {/* Hanging Center Menu Tab */}
        <div
          className="p-menu-wrap"
          onMouseEnter={() => setMenuOpen(true)}
          onMouseLeave={() => setMenuOpen(false)}
        >
          <button
            type="button"
            className="p-menu-tab"
            aria-expanded={menuOpen}
            aria-controls="p-menu-dropdown"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span className="p-burger" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="p-menu-tab-text" data-transition-scramble>
              MENU
            </span>
          </button>
          <nav
            id="p-menu-dropdown"
            ref={menuDropdownRef}
            className="p-menu-dropdown"
            hidden={!menuOpen}
            aria-label="Landing Sections"
          >
            <button type="button" className="p-menu-row" onClick={handleGoTop}>
              <span className="p-menu-label">/ HOME</span>
              <span className="p-menu-idx">00</span>
            </button>
            <button type="button" className="p-menu-row" onClick={() => handleExplorePanel(0)}>
              <span className="p-menu-label">/ WHAT IT DOES</span>
              <span className="p-menu-idx">01</span>
            </button>
            <button
              type="button"
              className="p-menu-row"
              onClick={() => {
                const el = document.getElementById('toolkit');
                if (el) scrollToTarget(el);
              }}
            >
              <span className="p-menu-label">/ LOCAL TOOLKIT</span>
              <span className="p-menu-idx">02</span>
            </button>
            <button
              type="button"
              className="p-menu-row"
              onClick={() => {
                setMenuOpen(false);
                onOpenApp();
              }}
            >
              <span className="p-menu-label">/ OPEN APP</span>
              <span className="p-menu-idx">03</span>
            </button>
          </nav>
        </div>

        <button
          type="button"
          className="p-nav-cta"
          data-hover-scramble
          onClick={onOpenApp}
          onMouseEnter={(e) => hoverScramble(e.currentTarget.querySelector('.p-nav-cta-text'))}
        >
          <span className="p-nav-cta-text" data-transition-scramble>
            OPEN APP
          </span>
          <ArrowRightSvg />
        </button>
      </header>

      {/* Fixed Bottom Action Pill (includes WCAG 2.2 Pause/Play control) */}
      <div className="p-pill" role="region" aria-label="Quick Launch and Motion Controls">
        <span className="p-pill-label" data-transition-scramble>
          LAUNCH CONVERTER:
        </span>
        <div className="p-pill-actions">
          <button
            type="button"
            className="p-pill-btn"
            aria-label="Open Web App"
            onClick={onOpenApp}
          >
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="9" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="p-pill-btn-text">WEB APP</span>
          </button>

          <button
            type="button"
            className="p-pill-btn"
            aria-label="Install Windows Explorer Donut App"
            onClick={onOpenWindowsModal}
          >
            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path
                d="M2 3.2L8.3 2.3V8.3H2V3.2ZM9.7 2.1L16 1.2V8.3H9.7V2.1ZM2 9.7H8.3V15.7L2 14.8V9.7ZM9.7 9.7H16V16.8L9.7 15.9V9.7Z"
                fill="currentColor"
              />
            </svg>
            <span className="p-pill-btn-text">WINDOWS</span>
          </button>

          <button
            type="button"
            className="p-pill-btn"
            aria-pressed={motionPaused}
            aria-label={motionPaused ? 'Resume ambient animations' : 'Pause ambient animations'}
            onClick={toggleMotionPause}
          >
            {motionPaused ? (
              <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M5 3.5L14.5 9L5 14.5V3.5Z" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <rect x="4.5" y="3.5" width="3" height="11" fill="currentColor" />
                <rect x="10.5" y="3.5" width="3" height="11" fill="currentColor" />
              </svg>
            )}
            <span className="p-pill-btn-text">{motionPaused ? 'PLAY' : 'PAUSE'}</span>
          </button>
        </div>
      </div>

      {/* Custom Cursor Bubble (native cursor always visible) */}
      <div ref={cursorRef} className="p-cursor-bubble" aria-hidden="true">
        <div className="p-cursor-pill">
          <span className="p-cursor-dot" />
          <span ref={cursorTextRef}>CLICK TO ENTER</span>
        </div>
      </div>

      {/* First-Load Boot Loader */}
      <div ref={loaderRef} className="p-loader" role="status" aria-live="polite">
        <div ref={loaderVisualRef} className="p-loader-visual">
          <div className="p-loader-top">
            <span className="inline-flex items-center gap-2">
              <ConverterLogo variant="mark" size={20} decorative className="shrink-0" />
              <span className="p-loader-name">CONVERTER</span>
            </span>
            <span ref={loaderPctRef} className="p-loader-pct">
              0%
            </span>
          </div>
          <div className="p-loader-bar" aria-hidden="true">
            {Array.from({ length: 25 }).map((_, i) => (
              <div
                key={i}
                ref={(el) => {
                  segRefs.current[i] = el;
                }}
                className="p-loader-seg"
              />
            ))}
          </div>
          <div ref={loaderStatusRef} className="p-loader-status">
            BOOTING ...
          </div>
        </div>
      </div>

      {/* Section 1: Fixed CRT-Dive Hero Overlay */}
      <section
        ref={heroHeaderRef}
        className="p-home-header"
        aria-label="Converter Hero"
        style={{ display: heroVisible ? 'block' : 'none' }}
      >
        <div ref={loopLayerRef} className="p-loop-layer">
          <video
            ref={loopVideoRef}
            className="p-video-cover"
            src={HERO_LOOP_VIDEO}
            poster={HERO_POSTER_URL}
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
          />
        </div>

        <div className="p-grain" aria-hidden="true" />

        {/* Aligned CRT Screen Boot Terminal */}
        <div ref={bootTextRef} className="p-crt-boot" aria-hidden="true">
          {bootRendered.lines.map((line, i) => {
            const isLast = i === bootRendered.lines.length - 1;
            const hasPrompt = line.startsWith('>');
            return (
              <div key={i}>
                {hasPrompt ? (
                  <>
                    <span className="p-crt-boot-prompt">&gt;</span>
                    {line.slice(1)}
                  </>
                ) : (
                  line
                )}
                {isLast && <span className="p-crt-boot-caret">_</span>}
              </div>
            );
          })}
        </div>

        {/* Full-screen click layer triggering dive */}
        <button
          ref={clickLayerRef}
          type="button"
          className="p-hero-click"
          data-cursor-bubble-text="Click to enter"
          aria-label="Enter Converter CRT Stage"
          onClick={() => enterHeroRef.current()}
        />

        {/* Dive & Return Video Wrapper */}
        <div ref={diveWrapRef} className="p-dive-wrap" aria-hidden="true">
          <video
            ref={diveVideoRef}
            className="p-video-cover"
            src={DIVE_VIDEO_URL}
            muted
            playsInline
            preload="auto"
          />
          <video
            ref={returnVideoRef}
            className="p-video-cover"
            src={RETURN_VIDEO_URL}
            muted
            playsInline
            preload="auto"
            style={{ display: 'none' }}
          />
          <div ref={diveShadeRef} className="p-dive-shade" />
        </div>

        {/* Crisp Split Headline & Chrome Above Dive Wrapper */}
        <h1 className="p-hero-h1">
          <span ref={headlineLine1Ref} className="p-hero-line" data-transition-scramble>
            CONVERTING
          </span>
          <span ref={headlineLine2Ref} className="p-hero-line" data-transition-scramble>
            EVERYTHING
          </span>
        </h1>

        <div ref={cornerCopyRef} className="p-corner-copy" data-transition-scramble>
          A 100% LOCAL FILE CONVERTER
          <br />
          WITH A CURSOR RADIAL DONUT
          <br />
          AND 35 OFFLINE TOOLS.
        </div>

        <button
          ref={skipBtnRef}
          type="button"
          className="p-skip-btn"
          data-transition-scramble
          data-hover-scramble
          onClick={() => skipIntroRef.current()}
          onMouseEnter={(e) => hoverScramble(e.currentTarget)}
        >
          <span>SKIP INTRO</span>
          <ArrowRightSvg />
        </button>

        <div ref={hairlineRef} className="p-hero-hairline" aria-hidden="true" />
      </section>

      {/* Section 2: Sticky CRT Stage + 3D Computer + 4 Panels */}
      <section ref={stageWrapRef} className="p-stage-wrap" id="offer">
        <div ref={stageRef} className="p-stage">
          <div
            className="p-crt-bg"
            style={{ backgroundImage: `url("${CRT_STILL_URL}")` }}
            aria-hidden="true"
          />
          <div className="p-crt-flicker" aria-hidden="true" />

          <div className="p-about-wrap">
            <p ref={aboutRef} className="p-about" data-decode-hidden>
              <span className="p-about-brand">CONVERTER</span> <ArrowRightSvg /> TURNS LOCAL{' '}
              <PixelCrtIcon /> ENGINE TOOLS <ArrowRightSvg /> INTO INSTANT ZERO-UPLOAD OUTPUT.
            </p>
          </div>

          <div ref={sceneContainerRef} className="p-scene" aria-hidden="true" />

          {/* Mobile Fixed Split Bottom Track */}
          <div ref={mobileTrackRef} className="p-mobile-track">
            <div ref={mobileTrackInnerRef} className="p-mobile-track-inner" />
          </div>
        </div>

        <div className="p-stage-scroll">
          <div className="p-stage-spacer" />
          <div ref={howRef} className="p-how">
            {PANELS.map((panel, i) => (
              <div
                key={panel.num}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className={`p-step${i === 0 ? ' p-step-1' : ''}`}
              >
                <div
                  ref={(el) => {
                    panelRefs.current[i] = el;
                  }}
                  className="p-panel"
                >
                  <div className="p-panel-kicker" data-decode-hidden>
                    / WHAT IT DOES
                  </div>
                  <div className="p-panel-rule-row">
                    <div className="p-panel-rule" />
                    <div className="p-slashes" aria-hidden="true">
                      {[0, 1, 2, 3].map((sIdx) => (
                        <div key={sIdx} className={`p-slash${sIdx <= i ? ' is-active' : ''}`} />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="p-scroll-down"
                    onClick={() => handleExplorePanel(i + 1)}
                  >
                    <span>SCROLL DOWN</span>
                    <ArrowDownSvg />
                  </button>

                  <div className="p-panel-grid-rule" />
                  <div className="p-panel-grid">
                    <div className="p-panel-num">{panel.num}</div>
                    <div>
                      <div className="p-panel-word" data-decode-hidden>
                        {panel.word}
                      </div>
                      <p className="p-panel-copy" data-decode-hidden>
                        {panel.copy.split('\n')[0]}
                        <br />
                        {panel.copy.split('\n')[1]}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Local Toolkit Marquee & 3D Poster Carousel */}
      <section ref={marqueeSectionRef} id="toolkit" className="p-credits">
        <h2 className="p-credits-h2" data-scroll-scramble data-decode-hidden>
          LOCAL TOOLKIT
        </h2>

        <div className="p-marquee-shell">
          <div ref={marqueeScrubRef} className="p-marquee-scrub">
            <div className="p-marquee-track">
              <div ref={marqueeGroupRef} className="p-marquee-group">
                {MARQUEE_ITEMS.map((item) => (
                  <span key={`a-${item}`} className="p-marquee-item">
                    <span>{item}</span>
                    <span className="p-marquee-slash">/</span>
                  </span>
                ))}
              </div>
              <div ref={marqueeCloneRef} className="p-marquee-group" aria-hidden="true">
                {MARQUEE_ITEMS.map((item) => (
                  <span key={`b-${item}`} className="p-marquee-item">
                    <span>{item}</span>
                    <span className="p-marquee-slash">/</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <PosterCarousel
          onOpenApp={onOpenApp}
          onOpenWindowsModal={onOpenWindowsModal}
          onSelectTool={onSelectTool}
          onDragStateChange={(d) => {
            draggingCarouselRef.current = d;
          }}
        />

        <div className="p-toolkit-footer">
          <div>100% BROWSER-LOCAL &middot; NO UPLOADS &middot; NO DATABASE</div>
          <div className="p-toolkit-footer-actions">
            <button type="button" className="p-footer-link" onClick={onOpenApp}>
              <span>OPEN CONVERTER WORKSPACE</span>
              <ArrowRightSvg />
            </button>
            <button type="button" className="p-footer-link" onClick={onOpenWindowsModal}>
              <span>INSTALL WINDOWS DONUT</span>
              <ArrowRightSvg />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
