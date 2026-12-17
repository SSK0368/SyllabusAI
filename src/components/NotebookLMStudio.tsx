import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Film,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Presentation,
  Printer,
  RefreshCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { db } from '../lib/db';
import {
  downloadPdfPackHtml,
  downloadPdfPackMarkdown,
  downloadPptMarkdown,
  downloadPptxDeck,
} from '../lib/notebookExporters';
import { findRelevantReferenceChunks } from '../lib/pdfExtractor';
import { buildSyllabusParts } from '../lib/syllabusParts';
import {
  generateNotebookDeepVideo,
  generateNotebookPdfPack,
  generateNotebookPptDeck,
} from '../services/aiService';
import type {
  AppSettings,
  CourseSyllabus,
  DeepVideoChapter,
  NotebookLMPartCache,
  NotebookLMStudioOutputType,
  SyllabusPart,
} from '../types/syllabus';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NotebookLMStudioProps {
  course: CourseSyllabus;
  settings: AppSettings;
  onOpenSettings: () => void;
  onEnableDemoMode: () => void;
  onDeepVideoProgressChanged: () => void;
  onActivityLogged: () => void;
}

function formatMinuteStamp(totalMinutes: number): string {
  const mins = Math.max(0, Math.floor(totalMinutes));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0) {
    return `${hrs}:${String(rem).padStart(2, '0')}:00`;
  }
  return `${String(mins).padStart(2, '0')}:00`;
}

export const NotebookLMStudio: React.FC<NotebookLMStudioProps> = ({
  course,
  settings,
  onOpenSettings,
  onEnableDemoMode,
  onDeepVideoProgressChanged,
  onActivityLogged,
}) => {
  const parts = useMemo(() => buildSyllabusParts(course), [course]);
  const [selectedPartId, setSelectedPartId] = useState<string>(() => parts[0]?.id ?? 'all');
  const [outputMode, setOutputMode] = useState<NotebookLMStudioOutputType>('video');
  const [showSyllabusScope, setShowSyllabusScope] = useState(false);

  const [cacheByPart, setCacheByPart] = useState<Record<string, NotebookLMPartCache>>({});
  const [loadingMode, setLoadingMode] = useState<NotebookLMStudioOutputType | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);

  // Deep Video Player states
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [chapterSubTab, setChapterSubTab] = useState<'walkthrough' | 'mermaid' | 'script'>('walkthrough');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<1 | 1.25 | 1.5>(1);
  const [audioMuted, setAudioMuted] = useState(false);
  const [elapsedRatio, setElapsedRatio] = useState(0);

  // PPT Presenter states
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isPresenterFullscreen, setIsPresenterFullscreen] = useState(false);

  // PDF Revision checklist local state
  const [checkedRevisionItems, setCheckedRevisionItems] = useState<Record<number, boolean>>({});

  const timerRef = useRef<number | null>(null);
  const playbackSessionRef = useRef<number>(0);

  const activePart: SyllabusPart = useMemo(
    () => parts.find((p) => p.id === selectedPartId) ?? parts[0],
    [parts, selectedPartId]
  );

  // Reset part selection only when switching courses (not when topic.completed toggles)
  useEffect(() => {
    const initialParts = buildSyllabusParts(course);
    setSelectedPartId(initialParts[0]?.id ?? 'all');
    setActiveChapterIdx(0);
    setActiveSlideIdx(0);
    setErrorMsg(null);
    setNeedsKey(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // Load all cached NotebookLM outputs for this course from IndexedDB
  useEffect(() => {
    db.notebooklm
      .where('courseId')
      .equals(course.id)
      .toArray()
      .then((rows) => {
        const map: Record<string, NotebookLMPartCache> = {};
        for (const r of rows) {
          map[r.partId] = r;
        }
        setCacheByPart(map);
      });
  }, [course.id]);

  // Cleanup Web Speech & playback timer on unmount or chapter/part switch
  const stopPlayback = useCallback(() => {
    playbackSessionRef.current += 1;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  useEffect(() => {
    stopPlayback();
    setElapsedRatio(0);
    setActiveChapterIdx(0);
    setActiveSlideIdx(0);
    setCheckedRevisionItems({});
    setErrorMsg(null);
    setNeedsKey(false);
  }, [activePart?.id, stopPlayback]);

  const currentCache: NotebookLMPartCache | undefined = activePart
    ? cacheByPart[activePart.id]
    : undefined;

  const collectRelevantRefChunks = useCallback(
    (part: SyllabusPart) => {
      if (!course.referenceChunks || course.referenceChunks.length === 0) return [];
      const combinedQuery = part.topics.map((t) => t.title).join(' ');
      const combinedSubs = part.topics.flatMap((t) => t.subtopics).slice(0, 12);
      return findRelevantReferenceChunks(course.referenceChunks, combinedQuery, combinedSubs, 6);
    },
    [course.referenceChunks]
  );

  const generateOutput = useCallback(
    async (mode: NotebookLMStudioOutputType, forceRegenerate = false) => {
      if (!activePart) return;
      const cacheKey = `${course.id}::${activePart.id}`;
      const existing = cacheByPart[activePart.id];

      if (!forceRegenerate) {
        if (mode === 'video' && existing?.deepVideo) return;
        if (mode === 'pdf' && existing?.pdfPack) return;
        if (mode === 'ppt' && existing?.pptDeck) return;
      }

      setErrorMsg(null);
      setNeedsKey(false);
      setLoadingMode(mode);

      const useDemo = settings.demoMode || Boolean(course.isDemo && !settings.geminiApiKey);
      const refChunks = collectRelevantRefChunks(activePart);

      try {
        const baseRecord: NotebookLMPartCache = existing ?? {
          id: cacheKey,
          courseId: course.id,
          partId: activePart.id,
          partTitle: `${activePart.label}: ${activePart.title}`,
          watchedChapterIds: [],
          updatedAt: Date.now(),
        };

        let nextRecord: NotebookLMPartCache = { ...baseRecord, updatedAt: Date.now() };

        if (mode === 'video') {
          const deepVideo = await generateNotebookDeepVideo({
            course,
            part: activePart,
            referenceChunks: refChunks,
            geminiApiKey: settings.geminiApiKey,
            demoMode: useDemo,
          });
          nextRecord = { ...nextRecord, deepVideo };
          setActiveChapterIdx(0);
        } else if (mode === 'pdf') {
          const pdfPack = await generateNotebookPdfPack({
            course,
            part: activePart,
            referenceChunks: refChunks,
            geminiApiKey: settings.geminiApiKey,
            demoMode: useDemo,
          });
          nextRecord = { ...nextRecord, pdfPack };
        } else if (mode === 'ppt') {
          const pptDeck = await generateNotebookPptDeck({
            course,
            part: activePart,
            referenceChunks: refChunks,
            geminiApiKey: settings.geminiApiKey,
            demoMode: useDemo,
          });
          nextRecord = { ...nextRecord, pptDeck };
          setActiveSlideIdx(0);
        }

        await db.notebooklm.put(nextRecord);
        setCacheByPart((prev) => ({ ...prev, [activePart.id]: nextRecord }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to generate NotebookLM output.';
        if (msg === 'MISSING_API_KEY') {
          setNeedsKey(true);
          setErrorMsg(
            'No Gemini API key is active yet. Add one in Settings or enable Demo Mode to generate NotebookLM studio outputs.'
          );
        } else {
          setErrorMsg(msg);
        }
      } finally {
        setLoadingMode(null);
      }
    },
    [
      activePart,
      cacheByPart,
      collectRelevantRefChunks,
      course,
      settings.demoMode,
      settings.geminiApiKey,
    ]
  );

  // Auto-generate when switching into a cached or Demo-ready tab if missing
  useEffect(() => {
    if (!activePart) return;
    const existing = cacheByPart[activePart.id];
    const hasOutput =
      (outputMode === 'video' && Boolean(existing?.deepVideo)) ||
      (outputMode === 'pdf' && Boolean(existing?.pdfPack)) ||
      (outputMode === 'ppt' && Boolean(existing?.pptDeck));

    if (!hasOutput && !loadingMode && !errorMsg) {
      // Auto-trigger immediately if Demo Mode or key is present so studio opens ready to explore
      const canAutoGenerate =
        settings.demoMode || Boolean(course.isDemo) || Boolean(settings.geminiApiKey.trim());
      if (canAutoGenerate) {
        generateOutput(outputMode, false);
      }
    }
  }, [
    activePart,
    cacheByPart,
    course.isDemo,
    errorMsg,
    generateOutput,
    loadingMode,
    outputMode,
    settings.demoMode,
    settings.geminiApiKey,
  ]);

  const toggleChapterWatched = useCallback(
    async (chapterId: string, forceState?: boolean) => {
      if (!activePart) return;
      const existing = cacheByPart[activePart.id];
      if (!existing) return;

      const watchedSet = new Set(existing.watchedChapterIds ?? []);
      const currentlyWatched = watchedSet.has(chapterId);
      const nextWatchedState = forceState !== undefined ? forceState : !currentlyWatched;

      if (nextWatchedState === currentlyWatched) return;

      if (nextWatchedState) {
        watchedSet.add(chapterId);
      } else {
        watchedSet.delete(chapterId);
      }

      const updated: NotebookLMPartCache = {
        ...existing,
        watchedChapterIds: Array.from(watchedSet),
        updatedAt: Date.now(),
      };

      setCacheByPart((prev) => ({ ...prev, [activePart.id]: updated }));
      await db.notebooklm.put(updated);
      onDeepVideoProgressChanged();
      if (nextWatchedState) {
        onActivityLogged();
      }
    },
    [activePart, cacheByPart, onActivityLogged, onDeepVideoProgressChanged]
  );

  const deepVideo = currentCache?.deepVideo;
  const pdfPack = currentCache?.pdfPack;
  const pptDeck = currentCache?.pptDeck;
  const watchedChapterSet = useMemo(
    () => new Set(currentCache?.watchedChapterIds ?? []),
    [currentCache?.watchedChapterIds]
  );

  const activeChapter: DeepVideoChapter | undefined =
    deepVideo?.chapters[activeChapterIdx] ?? deepVideo?.chapters[0];

  // Chapter start timestamps
  const chapterOffsets = useMemo(() => {
    if (!deepVideo) return [];
    let running = 0;
    return deepVideo.chapters.map((ch) => {
      const start = running;
      running += ch.durationMinutes;
      return start;
    });
  }, [deepVideo]);

  useEffect(() => {
    if (isSpeaking && elapsedRatio >= 1 && activeChapter) {
      stopPlayback();
      void toggleChapterWatched(activeChapter.id, true);
    }
  }, [isSpeaking, elapsedRatio, activeChapter, stopPlayback, toggleChapterWatched]);

  const handlePlayPauseChapter = () => {
    if (!activeChapter) return;
    if (isSpeaking) {
      stopPlayback();
      return;
    }

    const sessionId = playbackSessionRef.current + 1;
    playbackSessionRef.current = sessionId;
    setIsSpeaking(true);
    setElapsedRatio((prev) => (prev >= 0.98 ? 0 : prev));

    // Pure interval state update; completion side effects run in useEffect above
    timerRef.current = window.setInterval(() => {
      setElapsedRatio((prev) => Math.min(1, prev + 0.012 * speechRate));
    }, 350);

    if (!audioMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        `${activeChapter.title}. ${activeChapter.narrationScript}`
      );
      utterance.rate = speechRate;
      utterance.onend = () => {
        if (playbackSessionRef.current !== sessionId) return;
        stopPlayback();
        setElapsedRatio(1);
        void toggleChapterWatched(activeChapter.id, true);
      };
      utterance.onerror = () => {
        // Keep visual progress running if speechSynthesis is blocked in headless/sandbox environments
      };
      window.speechSynthesis.speak(utterance);
    }
  };

  // Keyboard navigation for PPT Presenter
  useEffect(() => {
    if (outputMode !== 'ppt' || !pptDeck) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setActiveSlideIdx((idx) => Math.min(pptDeck.slides.length - 1, idx + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIdx((idx) => Math.max(0, idx - 1));
      } else if (e.key === 'Escape' && isPresenterFullscreen) {
        setIsPresenterFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [outputMode, pptDeck, isPresenterFullscreen]);

  const activeSlide = pptDeck?.slides[activeSlideIdx] ?? pptDeck?.slides[0];

  const outputTabs: {
    id: NotebookLMStudioOutputType;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    ready: boolean;
  }[] = [
    {
      id: 'video',
      label: 'Deep Video Explainer',
      subtitle: deepVideo ? `${deepVideo.totalMinutes} min · ${deepVideo.chapters.length} ch` : 'Long-form chapters',
      icon: Film,
      ready: Boolean(deepVideo),
    },
    {
      id: 'pdf',
      label: 'PDF Study Pack',
      subtitle: pdfPack ? `${pdfPack.sections.length} sections` : 'Print & export pack',
      icon: FileText,
      ready: Boolean(pdfPack),
    },
    {
      id: 'ppt',
      label: 'PPT Slide Deck',
      subtitle: pptDeck ? `${pptDeck.slides.length} slides` : 'Slides + speaker notes',
      icon: Presentation,
      ready: Boolean(pptDeck),
    },
  ];

  return (
    <div className="mx-auto max-w-5xl pb-16">
      {/* Studio Header & Syllabus Part Selector */}
      <div className="no-print rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-5 shadow-sm dark:border-zinc-800 dark:bg-[#111115]/95">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>NotebookLM Studio · Grounded in Verified Syllabus</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              {course.subjectName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Your verified syllabus is organized into exact sequential parts. Choose a part or the full syllabus to generate deep explainers, PDFs, or slides.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSyllabusScope((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#e8ebf2] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-indigo-500" />
            {showSyllabusScope ? 'Hide' : 'Inspect'} Verified Scope ({activePart?.topics.length ?? 0} topics)
          </button>
        </div>

        {/* Sequential Syllabus Parts Pills */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {parts.map((part) => {
            const isSelected = part.id === activePart?.id;
            const partCache = cacheByPart[part.id];
            const cachedCount =
              (partCache?.deepVideo ? 1 : 0) +
              (partCache?.pdfPack ? 1 : 0) +
              (partCache?.pptDeck ? 1 : 0);

            return (
              <button
                key={part.id}
                type="button"
                onClick={() => setSelectedPartId(part.id)}
                className={`group flex shrink-0 flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-white'
                    : 'border-slate-300/75 bg-[#e8ebf2]/75 text-slate-700 hover:border-slate-300 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                    {part.label}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {part.topics.length} topics
                  </span>
                  {cachedCount > 0 && (
                    <span
                      title={`${cachedCount} cached outputs saved in IndexedDB`}
                      className="h-1.5 w-1.5 rounded-full bg-teal-500"
                    />
                  )}
                </div>
                <span className="mt-0.5 max-w-[200px] truncate text-xs font-semibold">
                  {part.isFullSyllabus ? 'Complete Course' : part.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Expandable Verified Syllabus Scope */}
        <AnimatePresence>
          {showSyllabusScope && activePart && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-4 rounded-xl border border-slate-300/75 bg-[#e6e9f1] p-4 dark:border-zinc-800 dark:bg-[#09090b]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    Verified Topics in {activePart.label}: {activePart.title}
                  </p>
                  {course.referenceBookName && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 dark:text-teal-400">
                      <BookOpen className="h-3 w-3" />
                      Ref Book: {course.referenceBookName}
                    </span>
                  )}
                </div>
                <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activePart.topics.map((t, idx) => (
                    <li
                      key={`${t.unitId}-${t.topicId}-${idx}`}
                      className="rounded-lg border border-slate-300/70 bg-[#f5f6f9] px-3 py-2 text-xs dark:border-zinc-800 dark:bg-[#111115]"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {idx + 1}. {t.title}
                      </p>
                      {t.subtopics.length > 0 && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                          {t.subtopics.join(' · ')}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Studio Output Type Switcher: Deep Video | PDF | PPT */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {outputTabs.map((tab) => {
            const Icon = tab.icon;
            const active = outputMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOutputMode(tab.id)}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-300/75 bg-[#e8ebf2]/75 text-slate-800 hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:border-indigo-500/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{tab.label}</p>
                    <p
                      className={`truncate text-[11px] ${
                        active ? 'text-indigo-100' : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {tab.subtitle}
                    </p>
                  </div>
                </div>
                {tab.ready && (
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-teal-300' : 'text-teal-500'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Error / Key Prompt Banner */}
      {errorMsg && (
        <div className="no-print mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">NotebookLM Studio could not generate yet</p>
              <p className="mt-1 text-xs leading-relaxed">{errorMsg}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onEnableDemoMode();
                    setNeedsKey(false);
                    setErrorMsg(null);
                  }}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Continue in Demo Mode
                </button>
                {needsKey && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                  >
                    Open Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => generateOutput(outputMode, true)}
                  className="rounded-lg border border-amber-400 px-3.5 py-2 text-xs font-semibold hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40 cursor-pointer"
                >
                  Try Again
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loadingMode === outputMode && (
        <div className="no-print mt-6 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-8 dark:border-zinc-800 dark:bg-[#111115]">
          <div className="flex items-center gap-3 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>
              {outputMode === 'video'
                ? `Building long-form Deep Video Explainer chapters for ${activePart?.label}...`
                : outputMode === 'pdf'
                ? `Formatting PDF Study Pack for ${activePart?.label}...`
                : `Generating PPT Slide Deck & speaker notes for ${activePart?.label}...`}
            </span>
          </div>
          <div className="mt-5 space-y-3 animate-pulse">
            <div className="h-6 w-2/5 rounded bg-[#dfe4ed] dark:bg-zinc-800" />
            <div className="h-44 w-full rounded-xl bg-[#e5e8f0] dark:bg-zinc-900" />
            <div className="h-4 w-3/4 rounded bg-[#dfe4ed] dark:bg-zinc-800" />
          </div>
        </div>
      )}

      {/* Manual Generate Prompt (if not in Demo Mode & no key auto-triggered) */}
      {!loadingMode &&
        !errorMsg &&
        ((outputMode === 'video' && !deepVideo) ||
          (outputMode === 'pdf' && !pdfPack) ||
          (outputMode === 'ppt' && !pptDeck)) && (
          <div className="no-print mt-6 rounded-2xl border border-dashed border-slate-300/80 bg-[#f5f6f9] p-10 text-center dark:border-zinc-800 dark:bg-[#111115]">
            <Sparkles className="mx-auto h-9 w-9 text-indigo-500" />
            <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
              Generate {outputTabs.find((t) => t.id === outputMode)?.label} for {activePart?.label}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Grounded strictly in the verified topics of {activePart?.title} and saved offline to IndexedDB once generated.
            </p>
            <button
              type="button"
              onClick={() => generateOutput(outputMode, false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Generate Now
            </button>
          </div>
        )}

      {/* ==================== 1. DEEP VIDEO EXPLAINER VIEW ==================== */}
      {outputMode === 'video' && deepVideo && activeChapter && loadingMode !== 'video' && (
        <div className="mt-6 space-y-6">
          {/* Explainer Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] px-5 py-3.5 dark:border-zinc-800 dark:bg-[#111115]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-semibold text-teal-600 dark:text-teal-400">
                  LONG-FORM DEEP EXPLAINER · {deepVideo.totalMinutes} MIN TOTAL
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                  {watchedChapterSet.size}/{deepVideo.chapters.length} chapters watched
                </span>
              </div>
              <p className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                {deepVideo.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => generateOutput('video', true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate Video
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Interactive 16:9 Scene Presenter + Controls */}
            <div className="lg:col-span-8 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#09090b] text-white shadow-xl">
                {/* 16:9 Whiteboard / Scene Stage */}
                <div className="relative flex min-h-[340px] flex-col justify-between bg-gradient-to-br from-[#09090b] via-[#111118] to-[#0d101f] p-6 sm:p-8">
                  <div className="ml-tech-grid-on-dark pointer-events-none absolute inset-0 opacity-60" />

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                      Chapter {activeChapter.chapterNumber} of {deepVideo.chapters.length} ·{' '}
                      {activeChapter.durationMinutes} min deep dive
                    </span>
                    <span className="font-mono text-[11px] text-teal-400 uppercase">
                      {activeChapter.visualType.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="relative z-10 my-5 space-y-4">
                    <h3 className="font-display text-xl font-bold leading-snug text-white sm:text-2xl">
                      {activeChapter.visualHeading}
                    </h3>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {activeChapter.visualBullets.map((bullet, bIdx) => (
                        <div
                          key={bIdx}
                          className="rounded-xl border border-zinc-800/90 bg-zinc-950/75 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-200 backdrop-blur-sm"
                        >
                          <span className="mr-1.5 font-mono font-bold text-indigo-400">
                            0{bIdx + 1}.
                          </span>
                          {bullet}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Intuition Highlight Strip */}
                  <div className="relative z-10 rounded-xl border border-indigo-500/30 bg-indigo-950/35 px-4 py-3 text-xs leading-relaxed text-indigo-100">
                    <span className="font-semibold text-teal-300">Core Intuition: </span>
                    {activeChapter.intuition}
                  </div>
                </div>

                {/* Scrubber + Audio / Chapter Transport Controls */}
                <div className="border-t border-zinc-800 bg-[#0d0d10] px-5 py-3.5 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                      {formatMinuteStamp(chapterOffsets[activeChapterIdx] ?? 0)}
                    </span>
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        setElapsedRatio(ratio);
                      }}
                      className="relative h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-zinc-800"
                    >
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400 transition-all"
                        style={{ width: `${Math.round(elapsedRatio * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                      {activeChapter.durationMinutes}:00
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={activeChapterIdx === 0}
                        onClick={() => {
                          stopPlayback();
                          setElapsedRatio(0);
                          setActiveChapterIdx((i) => Math.max(0, i - 1));
                        }}
                        aria-label="Previous chapter"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePlayPauseChapter}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 cursor-pointer"
                      >
                        {isSpeaking ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            Pause Chapter
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Play Narration
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={activeChapterIdx >= deepVideo.chapters.length - 1}
                        onClick={() => {
                          stopPlayback();
                          setElapsedRatio(0);
                          setActiveChapterIdx((i) =>
                            Math.min(deepVideo.chapters.length - 1, i + 1)
                          );
                        }}
                        aria-label="Next chapter"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setAudioMuted((m) => !m)}
                        aria-label={audioMuted ? 'Unmute narration' : 'Mute narration'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-900 cursor-pointer"
                      >
                        {audioMuted ? (
                          <VolumeX className="h-4 w-4 text-zinc-500" />
                        ) : (
                          <Volume2 className="h-4 w-4 text-teal-400" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSpeechRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1))
                        }
                        className="rounded-lg border border-zinc-800 px-2 py-1 font-mono text-[11px] font-semibold text-zinc-300 hover:bg-zinc-900 cursor-pointer"
                      >
                        {speechRate}x
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleChapterWatched(activeChapter.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        watchedChapterSet.has(activeChapter.id)
                          ? 'bg-teal-600 text-white hover:bg-teal-700'
                          : 'border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-teal-500'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {watchedChapterSet.has(activeChapter.id)
                        ? 'Chapter Watched (+Progress)'
                        : 'Mark Chapter Watched'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Deep Chapter Details Below Player */}
              <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-5 dark:border-zinc-800 dark:bg-[#111115]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/75 pb-3 dark:border-zinc-800">
                  <div className="flex gap-1.5">
                    {(
                      [
                        { id: 'walkthrough', label: 'Step-by-Step Walkthrough & Example' },
                        { id: 'mermaid', label: 'Visual Flow Diagram' },
                        { id: 'script', label: 'Full Spoken Script' },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setChapterSubTab(sub.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          chapterSubTab === sub.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:bg-[#e5e8f0] dark:text-zinc-300 dark:hover:bg-zinc-900'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4">
                  {chapterSubTab === 'walkthrough' && (
                    <div className="space-y-5">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                          Detailed Walkthrough
                        </h4>
                        <ol className="space-y-2">
                          {activeChapter.stepWalkthrough.map((stepText, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 rounded-xl border border-slate-300/70 bg-[#e8ebf2]/75 p-3 text-xs leading-relaxed text-slate-800 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200"
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-mono text-[10px] font-bold text-white">
                                {idx + 1}
                              </span>
                              <span>{stepText}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
                        <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                          Worked Problem Walkthrough
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-zinc-200">
                          {activeChapter.workedExample}
                        </p>
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                          Exam Takeaways
                        </h4>
                        <ul className="space-y-1.5">
                          {activeChapter.examTakeaways.map((tip, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs text-slate-700 dark:text-zinc-300"
                            >
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-500" />
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {chapterSubTab === 'mermaid' && (
                    <div>
                      {activeChapter.mermaidDiagram ? (
                        <MarkdownRenderer
                          content={`\`\`\`mermaid\n${activeChapter.mermaidDiagram}\n\`\`\``}
                          theme={settings.theme}
                        />
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          Diagram unavailable for this chapter.
                        </p>
                      )}
                    </div>
                  )}

                  {chapterSubTab === 'script' && (
                    <div className="rounded-xl border border-slate-300/75 bg-[#e8ebf2] p-4 text-sm leading-relaxed text-slate-800 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200">
                      <p className="mb-2 font-mono text-[11px] font-semibold uppercase text-indigo-500">
                        Chapter {activeChapter.chapterNumber} Narration Script ({activeChapter.durationMinutes} min segment)
                      </p>
                      <p className="whitespace-pre-line">{activeChapter.narrationScript}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Chapter Timeline Sidebar */}
            <div className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-zinc-800 dark:bg-[#111115]">
                <div className="flex items-center justify-between pb-3 border-b border-slate-300/75 dark:border-zinc-800">
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Chapter Timeline
                  </h4>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {deepVideo.totalMinutes} min
                  </span>
                </div>

                <div className="mt-3 max-h-[540px] space-y-2 overflow-y-auto pr-1">
                  {deepVideo.chapters.map((ch, idx) => {
                    const isCurrent = idx === activeChapterIdx;
                    const isWatched = watchedChapterSet.has(ch.id);
                    const startOffset = chapterOffsets[idx] ?? 0;

                    return (
                      <div
                        key={ch.id}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                          isCurrent
                            ? 'border-indigo-500 bg-indigo-50/75 dark:border-indigo-500/80 dark:bg-indigo-950/35'
                            : 'border-slate-300/70 bg-[#e8ebf2]/75 hover:border-slate-300 dark:border-zinc-800 dark:bg-[#09090b] dark:hover:border-zinc-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleChapterWatched(ch.id)}
                          aria-label={`Mark chapter ${ch.chapterNumber} watched`}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-teal-500 cursor-pointer"
                        >
                          {isWatched ? (
                            <CheckCircle2 className="h-4 w-4 text-teal-500" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopPlayback();
                            setElapsedRatio(0);
                            setActiveChapterIdx(idx);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                            <span>
                              CH {ch.chapterNumber} · {formatMinuteStamp(startOffset)}
                            </span>
                            <span>{ch.durationMinutes} min</span>
                          </div>
                          <p className="mt-0.5 text-xs font-semibold leading-snug text-slate-900 dark:text-white">
                            {ch.topicTitle}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-zinc-400">
                            {ch.title}
                          </p>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. PDF STUDY PACK VIEW ==================== */}
      {outputMode === 'pdf' && pdfPack && loadingMode !== 'pdf' && (
        <div className="mt-6 space-y-5">
          {/* Export / Print Toolbar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] px-5 py-3.5 dark:border-zinc-800 dark:bg-[#111115]">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                Print-Ready PDF Study Pack · {pdfPack.sections.length} Syllabus Sections
              </p>
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                {pdfPack.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Save / Print PDF
              </button>
              <button
                type="button"
                onClick={() => downloadPdfPackHtml(pdfPack)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download HTML
              </button>
              <button
                type="button"
                onClick={() => downloadPdfPackMarkdown(pdfPack)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Markdown
              </button>
              <button
                type="button"
                onClick={() => generateOutput('pdf', true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            </div>
          </div>

          {/* Printable Multi-Page Study Pack Sheet */}
          <article className="space-y-6 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111115] sm:p-8 print:border-0 print:p-0 print:shadow-none">
            <header className="border-b border-slate-300/75 pb-5 dark:border-zinc-800">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                SyllabusAI · NotebookLM PDF Study Pack
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                {pdfPack.title}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                {pdfPack.subtitle}
              </p>

              <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/75 p-4 text-sm leading-relaxed text-slate-800 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-zinc-200">
                <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                  Executive Overview:{' '}
                </span>
                {pdfPack.executiveOverview}
              </div>
            </header>

            {pdfPack.sections.map((sec) => (
              <section
                key={sec.id}
                className="print-break-avoid space-y-4 rounded-2xl border border-slate-300/75 bg-[#e8ebf2]/65 p-5 dark:border-zinc-800 dark:bg-[#09090b]/80"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300/75 pb-3 dark:border-zinc-800">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {sec.heading}
                  </h3>
                  {sec.referenceCitation && (
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      {sec.referenceCitation}
                    </span>
                  )}
                </div>

                <MarkdownRenderer content={sec.coreNotesMarkdown} theme={settings.theme} />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-zinc-800 dark:bg-[#111115]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                      Key Formulas &amp; Terms
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-zinc-300">
                      {sec.keyFormulasAndTerms.map((term, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                          <span>{term}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-zinc-800 dark:bg-[#111115]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-2">
                      Important Exam Questions
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-zinc-300">
                      {sec.examQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-zinc-800 dark:bg-[#111115]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                    Worked Exam Example
                  </p>
                  <MarkdownRenderer content={sec.workedExampleMarkdown} theme={settings.theme} />
                </div>
              </section>
            ))}

            {/* Interactive Final Revision Checklist */}
            <section className="print-break-avoid rounded-2xl border border-teal-200 bg-teal-50/40 p-5 dark:border-teal-900/50 dark:bg-teal-950/20">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
                Final Exam Revision Checklist
              </h3>
              <div className="space-y-2">
                {pdfPack.revisionChecklist.map((item, idx) => {
                  const checked = Boolean(checkedRevisionItems[idx]);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setCheckedRevisionItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="flex w-full items-center gap-2.5 text-left text-xs text-slate-700 dark:text-zinc-200 cursor-pointer"
                    >
                      {checked ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-500" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span className={checked ? 'line-through opacity-65' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </article>
        </div>
      )}

      {/* ==================== 3. PPT / SLIDE DECK VIEW ==================== */}
      {outputMode === 'ppt' && pptDeck && activeSlide && loadingMode !== 'ppt' && (
        <div
          className={`mt-6 space-y-5 ${
            isPresenterFullscreen
              ? 'fixed inset-0 z-50 m-0 flex flex-col justify-between overflow-y-auto bg-[#09090b] p-6'
              : ''
          }`}
        >
          {/* PPT Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] px-5 py-3.5 dark:border-zinc-800 dark:bg-[#111115]">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                Structured Slide Deck · Slide {activeSlideIdx + 1} of {pptDeck.slides.length}
              </p>
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                {pptDeck.title}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadPptxDeck(pptDeck)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Download PowerPoint (.pptx)
              </button>
              <button
                type="button"
                onClick={() => downloadPptMarkdown(pptDeck)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Slides (.md)
              </button>
              <button
                type="button"
                onClick={() => setIsPresenterFullscreen((f) => !f)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"
              >
                {isPresenterFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    Exit Presenter
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    Present Mode
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => generateOutput('ppt', true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            </div>
          </div>

          {/* Interactive 16:9 Slide Stage */}
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#09090b] text-white shadow-2xl">
            <div className="relative flex min-h-[370px] flex-col justify-between bg-gradient-to-br from-[#09090b] via-[#111116] to-[#131324] p-7 sm:p-10">
              <div className="ml-tech-grid-on-dark pointer-events-none absolute inset-0 opacity-60" />

              <div className="relative z-10 flex items-center justify-between gap-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-400">
                  {activeSlide.partLabel}
                </span>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  {activeSlideIdx + 1} / {pptDeck.slides.length}
                </span>
              </div>

              <div className="relative z-10 my-6">
                <h3
                  className={`font-display font-bold tracking-tight text-white ${
                    activeSlide.layout === 'title'
                      ? 'text-3xl sm:text-4xl'
                      : 'text-2xl sm:text-3xl'
                  }`}
                >
                  {activeSlide.title}
                </h3>
                {activeSlide.subtitle && (
                  <p className="mt-1.5 text-sm text-zinc-400">{activeSlide.subtitle}</p>
                )}

                <ul className="mt-6 space-y-2.5">
                  {activeSlide.bulletPoints.map((pt, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm leading-relaxed text-zinc-100 sm:text-base"
                    >
                      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeSlide.highlightCallout && (
                <div className="relative z-10 rounded-xl border border-indigo-500/40 bg-zinc-950/80 px-4 py-3 text-xs font-semibold text-teal-300">
                  {activeSlide.highlightCallout}
                </div>
              )}
            </div>

            {/* Slide Navigation Footer */}
            <div className="flex items-center justify-between border-t border-zinc-800 bg-[#0d0d10] px-5 py-3">
              <button
                type="button"
                disabled={activeSlideIdx === 0}
                onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-900 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous Slide
              </button>

              <span className="hidden sm:inline font-mono text-[11px] text-zinc-400">
                Use Left / Right arrow keys to present
              </span>

              <button
                type="button"
                disabled={activeSlideIdx >= pptDeck.slides.length - 1}
                onClick={() =>
                  setActiveSlideIdx((i) => Math.min(pptDeck.slides.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 cursor-pointer"
              >
                Next Slide
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Speaker Notes + Slide Strip */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-5 dark:border-zinc-800 dark:bg-[#111115]">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Speaker / Explanation Notes
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-zinc-200">
                {activeSlide.speakerNotes}
              </p>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-4 dark:border-zinc-800 dark:bg-[#111115]">
              <p className="mb-2.5 text-xs font-semibold text-slate-600 dark:text-zinc-400">
                All Slides ({pptDeck.slides.length})
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {pptDeck.slides.map((s, idx) => {
                  const current = idx === activeSlideIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        current
                          ? 'border-indigo-600 bg-indigo-50/75 dark:border-indigo-500 dark:bg-indigo-950/40'
                          : 'border-slate-300/75 bg-[#e8ebf2] hover:border-slate-300 dark:border-zinc-800 dark:bg-[#09090b] dark:hover:border-zinc-700'
                      }`}
                    >
                      <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                        SLIDE {idx + 1}
                      </span>
                      <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-slate-900 dark:text-white">
                        {s.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
