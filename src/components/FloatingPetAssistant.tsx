import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight, Loader2, Send, X } from 'lucide-react';
import { askHelpDeskPet } from '../services/aiService';
import type {
  AppSettings,
  AppView,
  HelpDeskActionTarget,
  HelpDeskMessage,
  PetColorVariant,
} from '../types/syllabus';
import { PetMascotSvg } from './PetMascotSvg';

interface FloatingPetAssistantProps {
  studentName?: string;
  petColor?: PetColorVariant;
  currentView: AppView;
  activeCourseName?: string;
  activeTopicTitle?: string;
  hasActiveCourse: boolean;
  settings: AppSettings;
  hideOnMobileOverlap?: boolean;
  onExecuteAction: (action: HelpDeskActionTarget) => void;
}

interface Point {
  x: number;
  y: number;
}

const BUDDY_POS_STORAGE_KEY = 'syllabusai_buddy_pos_v1';
const VIEWPORT_MARGIN = 16;
const MOBILE_BREAKPOINT = 640;
const MOBILE_BTN_SIZE = 44;
const DRAG_THRESHOLD_PX = 5;
const DEFAULT_BTN_W = 152;
const DEFAULT_BTN_H = 62;

const QUICK_CHIPS = [
  'Open NotebookLM Studio',
  'How do I add my syllabus?',
  'Check my streak & friends',
  'Where do I add API keys?',
  'Take a quick quiz',
];

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(val, min), max);
}

function getDefaultPosition(btnW: number, btnH: number, isMobile = false): Point {
  if (typeof window === 'undefined') {
    return { x: 1000, y: 700 };
  }
  const offset = isMobile ? 16 : 20;
  return {
    x: Math.max(VIEWPORT_MARGIN, window.innerWidth - btnW - offset),
    y: Math.max(VIEWPORT_MARGIN, window.innerHeight - btnH - offset),
  };
}

function loadSavedPosition(btnW: number, btnH: number, isMobile = false): Point {
  if (isMobile) {
    return getDefaultPosition(btnW, btnH, true);
  }
  try {
    const raw = localStorage.getItem(BUDDY_POS_STORAGE_KEY);
    if (!raw) return getDefaultPosition(btnW, btnH, false);
    const parsed = JSON.parse(raw) as Partial<Point>;
    if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number' || !Number.isFinite(parsed.x) || !Number.isFinite(parsed.y)) {
      return getDefaultPosition(btnW, btnH, false);
    }
    return {
      x: clamp(parsed.x, VIEWPORT_MARGIN, window.innerWidth - btnW - VIEWPORT_MARGIN),
      y: clamp(parsed.y, VIEWPORT_MARGIN, window.innerHeight - btnH - VIEWPORT_MARGIN),
    };
  } catch {
    return getDefaultPosition(btnW, btnH, false);
  }
}

export const FloatingPetAssistant: React.FC<FloatingPetAssistantProps> = ({
  studentName,
  petColor = 'indigo',
  currentView,
  activeCourseName,
  activeTopicTitle,
  hasActiveCourse,
  settings,
  hideOnMobileOverlap = false,
  onExecuteAction,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [messages, setMessages] = useState<HelpDeskMessage[]>(() => [
    {
      id: 'welcome-pet',
      role: 'assistant',
      content: `Hi${studentName ? ` ${studentName}` : ''}! I am your study buddy. Ask me anything in simple English, or tell me where you want to go!`,
      timestamp: Date.now(),
    },
  ]);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const mobileDraggedRef = useRef(false);

  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 800 }
  );
  const isMobile = viewport.w < MOBILE_BREAKPOINT;

  const [btnSize, setBtnSize] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT
      ? { w: MOBILE_BTN_SIZE, h: MOBILE_BTN_SIZE }
      : { w: DEFAULT_BTN_W, h: DEFAULT_BTN_H }
  );
  const [pos, setPos] = useState<Point>(() => {
    const mobileInit = typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT;
    return loadSavedPosition(
      mobileInit ? MOBILE_BTN_SIZE : DEFAULT_BTN_W,
      mobileInit ? MOBILE_BTN_SIZE : DEFAULT_BTN_H,
      mobileInit
    );
  });
  const [isDragging, setIsDragging] = useState(false);
  const [drawerHeight, setDrawerHeight] = useState(430);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    didDrag: boolean;
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    grabOffsetX: 0,
    grabOffsetY: 0,
    didDrag: false,
  });
  const suppressNextClickRef = useRef(false);

  const clampPoint = useCallback(
    (raw: Point, w = btnSize.w, h = btnSize.h, vw = viewport.w, vh = viewport.h): Point => ({
      x: clamp(raw.x, VIEWPORT_MARGIN, vw - w - VIEWPORT_MARGIN),
      y: clamp(raw.y, VIEWPORT_MARGIN, vh - h - VIEWPORT_MARGIN),
    }),
    [btnSize.h, btnSize.w, viewport.h, viewport.w]
  );

  // Measure actual button dimensions on mount or mobile/desktop switch & position appropriately
  useLayoutEffect(() => {
    const el = buttonRef.current;
    if (isMobile) {
      mobileDraggedRef.current = false;
      const mobileSize = { w: MOBILE_BTN_SIZE, h: MOBILE_BTN_SIZE };
      setBtnSize(mobileSize);
      setPos(getDefaultPosition(MOBILE_BTN_SIZE, MOBILE_BTN_SIZE, true));
      return;
    }
    if (!el) return;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (width > 0 && height > 0) {
      const nextSize = { w: width, h: height };
      setBtnSize(nextSize);
      setPos(loadSavedPosition(nextSize.w, nextSize.h, false));
    }
  }, [isMobile]);

  // Measure unscaled drawer height when opened so smart placement never clips or overlaps
  useLayoutEffect(() => {
    if (!isOpen || !drawerRef.current) return;
    const el = drawerRef.current;
    const measure = () => {
      if (el.offsetHeight > 0) {
        setDrawerHeight(el.offsetHeight);
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [isOpen, messages.length, sending]);

  // Auto-hide mobile floating icon when typing in page inputs/textareas/selects
  useEffect(() => {
    if (!isMobile) {
      setIsInputFocused(false);
      return;
    }

    let blurTimer: number | null = null;
    const isExternalInput = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (drawerRef.current?.contains(target)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (isExternalInput(e.target)) {
        setIsInputFocused(true);
      }
    };

    const handleFocusOut = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      blurTimer = window.setTimeout(() => {
        setIsInputFocused(isExternalInput(document.activeElement));
      }, 120);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [isMobile]);

  // Keep button safely clamped inside viewport on window resize
  useEffect(() => {
    const handleResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nextIsMobile = vw < MOBILE_BREAKPOINT;
      setViewport({ w: vw, h: vh });

      if (nextIsMobile) {
        if (!mobileDraggedRef.current) {
          setPos({
            x: Math.max(VIEWPORT_MARGIN, vw - MOBILE_BTN_SIZE - 16),
            y: Math.max(VIEWPORT_MARGIN, vh - MOBILE_BTN_SIZE - 16),
          });
        } else {
          setPos((prev) => ({
            x: clamp(prev.x, VIEWPORT_MARGIN, vw - MOBILE_BTN_SIZE - VIEWPORT_MARGIN),
            y: clamp(prev.y, VIEWPORT_MARGIN, vh - MOBILE_BTN_SIZE - VIEWPORT_MARGIN),
          }));
        }
        return;
      }

      setPos((prev) => {
        const clamped = {
          x: clamp(prev.x, VIEWPORT_MARGIN, vw - btnSize.w - VIEWPORT_MARGIN),
          y: clamp(prev.y, VIEWPORT_MARGIN, vh - btnSize.h - VIEWPORT_MARGIN),
        };
        try {
          if (localStorage.getItem(BUDDY_POS_STORAGE_KEY)) {
            localStorage.setItem(BUDDY_POS_STORAGE_KEY, JSON.stringify(clamped));
          }
        } catch {
          // ignore
        }
        return clamped;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [btnSize.h, btnSize.w]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      grabOffsetX: e.clientX - rect.left,
      grabOffsetY: e.clientY - rect.top,
      didDrag: false,
    };
    suppressNextClickRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic pointer
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.didDrag && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      drag.didDrag = true;
      setIsDragging(true);
    }

    if (drag.didDrag) {
      const next = clampPoint({
        x: e.clientX - drag.grabOffsetX,
        y: e.clientY - drag.grabOffsetY,
      });
      setPos(next);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (drag.didDrag) {
      suppressNextClickRef.current = true;
      const finalPos = clampPoint({
        x: e.clientX - drag.grabOffsetX,
        y: e.clientY - drag.grabOffsetY,
      });
      setPos(finalPos);
      if (isMobile) {
        mobileDraggedRef.current = true;
      } else {
        try {
          localStorage.setItem(BUDDY_POS_STORAGE_KEY, JSON.stringify(finalPos));
        } catch {
          // ignore
        }
      }
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }

    dragStateRef.current.pointerId = null;
    dragStateRef.current.didDrag = false;
    setIsDragging(false);
  };

  const handleButtonClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    setIsOpen((prev) => !prev);
  };

  const handleResetPosition = () => {
    mobileDraggedRef.current = false;
    const resetPos = getDefaultPosition(btnSize.w, btnSize.h, isMobile);
    setPos(resetPos);
    if (!isMobile) {
      try {
        localStorage.removeItem(BUDDY_POS_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  };

  const shouldHideMobile = !isOpen && isMobile && (isInputFocused || hideOnMobileOverlap);

  // Compute smart chat drawer coordinates so it always opens inside viewport bounds
  const drawerW = Math.min(340, Math.max(260, viewport.w - 24));
  const drawerGap = 12;
  const preferRightAlign = pos.x + btnSize.w / 2 > viewport.w / 2;
  const rawDrawerX = preferRightAlign ? pos.x + btnSize.w - drawerW : pos.x;
  const drawerX = clamp(rawDrawerX, 12, viewport.w - drawerW - 12);

  const spaceAbove = pos.y - drawerGap - 12;
  const spaceBelow = viewport.h - (pos.y + btnSize.h + drawerGap) - 12;
  const openAbove = spaceAbove >= drawerHeight || spaceAbove >= spaceBelow;
  const rawDrawerY = openAbove
    ? pos.y - drawerGap - drawerHeight
    : pos.y + btnSize.h + drawerGap;
  const drawerY = clamp(rawDrawerY, 12, Math.max(12, viewport.h - drawerHeight - 12));

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const userMsg: HelpDeskMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const reply = await askHelpDeskPet({
        question: trimmed,
        studentName,
        currentView,
        activeCourseName,
        activeTopicTitle,
        hasActiveCourse,
        geminiApiKey: settings.geminiApiKey,
        demoMode: settings.demoMode,
      });

      const assistantMsg: HelpDeskMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        action: reply.action,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Smart Viewport-Clamped Chat Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={drawerRef}
            initial={{ opacity: 0, scale: 0.94, x: drawerX, y: drawerY + (openAbove ? 10 : -10) }}
            animate={{ opacity: 1, scale: 1, x: drawerX, y: drawerY }}
            exit={{ opacity: 0, scale: 0.94, x: drawerX, y: drawerY + (openAbove ? 10 : -10) }}
            transition={{ duration: isDragging ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="no-print fixed top-0 left-0 z-40 flex max-h-[calc(100vh-100px)] w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9] shadow-2xl dark:border-zinc-800 dark:bg-[#111115]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-300/75 bg-[#e6e9f1]/90 px-4 py-3 dark:border-zinc-800 dark:bg-[#09090b]">
              <div className="flex items-center gap-2.5">
                <PetMascotSvg variant={petColor} size={34} />
                <div>
                  <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    AI Help Desk
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Simple English · Quick Navigation
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Help Desk"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-[#dfe4ed] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="max-h-72 flex-1 space-y-3 overflow-y-auto p-3.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-300/75 bg-[#e8ebf2] text-slate-800 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => {
                        onExecuteAction(msg.action!);
                        setIsOpen(false);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/80 cursor-pointer"
                    >
                      {msg.action.label}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  <span>Thinking...</span>
                </div>
              )}
            </div>

            {/* Quick Suggestion Chips */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-slate-300/60 px-3 py-2 dark:border-zinc-800">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => sendQuestion(chip)}
                  className="shrink-0 rounded-lg border border-slate-300/80 bg-[#e8ebf2] px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300 dark:hover:border-indigo-500/60 whitespace-nowrap cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(input);
              }}
              className="flex items-center gap-2 border-t border-slate-300/75 p-2.5 dark:border-zinc-800"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
                className="flex-1 rounded-xl border border-slate-300/80 bg-[#e8ebf2] px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none dark:border-zinc-800 dark:bg-[#09090b] dark:text-white"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Freely Draggable Floating Ask Buddy Button */}
      <motion.button
        ref={buttonRef}
        type="button"
        initial={false}
        animate={{
          x: pos.x,
          y: pos.y,
          opacity: shouldHideMobile ? 0 : 1,
          scale: shouldHideMobile ? 0.75 : isDragging ? 1.04 : 1,
        }}
        transition={{ duration: isDragging ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
        whileHover={isDragging || shouldHideMobile ? undefined : { scale: 1.05 }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={handleButtonClick}
        onDoubleClick={handleResetPosition}
        aria-hidden={shouldHideMobile}
        tabIndex={shouldHideMobile ? -1 : 0}
        title="Drag to move · Click to open · Double-click to reset corner"
        aria-label={isOpen ? 'Close AI Help Desk' : 'Open AI Help Desk'}
        className={`no-print fixed top-0 left-0 z-40 group flex h-11 w-11 touch-none select-none items-center justify-center rounded-full border border-slate-300/80 bg-[#f5f6f9]/95 p-0 shadow-lg backdrop-blur-md transition-colors hover:border-indigo-300 sm:h-auto sm:w-auto sm:justify-start sm:gap-2.5 sm:rounded-2xl sm:p-2 sm:pr-3.5 dark:border-zinc-700 dark:bg-[#111115]/95 dark:hover:border-indigo-500/70 ${
          isDragging ? 'cursor-grabbing shadow-2xl ring-2 ring-indigo-500/35' : 'cursor-grab'
        } ${shouldHideMobile ? 'pointer-events-none' : ''}`}
      >
        <PetMascotSvg
          variant={petColor}
          size={isMobile ? 28 : 44}
          animated={!isOpen && !isDragging && !shouldHideMobile}
        />
        <div className="hidden text-left sm:block">
          <p className="font-display text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
            Ask Buddy
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            AI Help Desk
          </p>
        </div>
      </motion.button>
    </>
  );
};
