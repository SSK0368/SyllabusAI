import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  History,
  Languages,
  ListChecks,
  Loader2,
  Moon,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  XCircle,
} from 'lucide-react';
import { listObjectiveBitsSessions } from '../lib/db';
import {
  deleteObjectiveBitsForAccount,
  saveObjectiveBitsForAccount,
} from '../lib/profileStorage';
import { generateObjectiveBitsSession } from '../services/aiService';
import type {
  AppSettings,
  CourseSyllabus,
  ObjectiveBitsSession,
  ObjectiveDifficulty,
  StudentProfile,
  VideoLanguage,
} from '../types/syllabus';
import { MLParticleBackground } from './MLParticleBackground';

interface ObjectiveBitsWorkspaceProps {
  settings: AppSettings;
  savedCourses: CourseSyllabus[];
  studentProfile: StudentProfile | null;
  accountId?: string;
  hasActiveCourse: boolean;
  onBackHome: () => void;
  onSwitchToSyllabus: () => void;
  onOpenSettings: () => void;
  onOpenFriends: () => void;
  onToggleTheme: () => void;
  onEnableDemoMode: () => void;
  onActivityLogged: () => void;
}

const PREFERRED_LANGUAGES: VideoLanguage[] = [
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Kannada',
  'Malayalam',
];

const DIFFICULTIES: ObjectiveDifficulty[] = ['Beginner', 'Intermediate', 'Exam-Hard'];
const BIT_COUNTS = [5, 10, 15, 20] as const;

const QUICK_TOPIC_PRESETS = [
  {
    label: 'Deadlocks & CPU Scheduling',
    input: 'Deadlocks (Coffman Conditions, Banker Algorithm) & CPU Scheduling',
  },
  {
    label: 'DBMS Normalization (1NF–BCNF)',
    input: 'Functional Dependencies\n1NF, 2NF, 3NF and BCNF Decomposition\nTransaction ACID & Conflict Serializability',
  },
  {
    label: 'OSI Model, IPv4 Subnetting & TCP',
    input: 'OSI Reference Model\nIPv4 CIDR & Subnetting\nTCP Slow Start & Congestion Control',
  },
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const ObjectiveBitsWorkspace: React.FC<ObjectiveBitsWorkspaceProps> = ({
  settings,
  savedCourses,
  studentProfile,
  accountId,
  hasActiveCourse,
  onBackHome,
  onSwitchToSyllabus,
  onOpenSettings,
  onOpenFriends,
  onToggleTheme,
  onEnableDemoMode,
  onActivityLogged,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [language, setLanguage] = useState<VideoLanguage>('English');
  const [difficulty, setDifficulty] = useState<ObjectiveDifficulty>('Intermediate');
  const [bitCount, setBitCount] = useState<number>(10);

  const [sessions, setSessions] = useState<ObjectiveBitsSession[]>([]);
  const [activeSession, setActiveSession] = useState<ObjectiveBitsSession | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsKeyPrompt, setNeedsKeyPrompt] = useState(false);

  const [explanationOpen, setExplanationOpen] = useState(true);
  const [practiceMode, setPracticeMode] = useState<'instant' | 'exam'>('instant');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');

  const bitsSectionRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const list = await listObjectiveBitsSessions(accountId);
      setSessions(list);
      if (list.length > 0) {
        setActiveSession((prev) => {
          if (prev && list.some((s) => s.id === prev.id)) return prev;
          return list[0];
        });
      } else {
        setActiveSession(null);
      }
    } finally {
      setLoadingHistory(false);
    }
  }, [accountId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const persistSessionUpdate = useCallback(
    async (updated: ObjectiveBitsSession) => {
      if (!accountId) return;
      const scoped: ObjectiveBitsSession = {
        ...updated,
        ownerAccountId: accountId,
      };
      setActiveSession(scoped);
      setSessions((prev) => {
        const next = [scoped, ...prev.filter((s) => s.id !== scoped.id)];
        return next.sort((a, b) => b.updatedAt - a.updatedAt);
      });
      await saveObjectiveBitsForAccount(accountId, scoped);
    },
    [accountId]
  );

  const handleGenerate = async (overrideInput?: string, forceDemo = false) => {
    const raw = (overrideInput ?? topicInput).trim();
    if (!raw) {
      setErrorMsg('Please enter a topic or paste your syllabus/topic list first.');
      return;
    }

    setErrorMsg(null);
    setNeedsKeyPrompt(false);
    setGenerating(true);

    try {
      const generated = await generateObjectiveBitsSession({
        topicInput: raw,
        language,
        difficulty,
        count: bitCount,
        geminiApiKey: settings.geminiApiKey,
        demoMode: forceDemo || settings.demoMode,
      });

      const now = Date.now();
      const newSession: ObjectiveBitsSession = {
        id: `obj-${now}-${Math.random().toString(36).slice(2, 7)}`,
        ownerAccountId: accountId,
        inputTopicText: raw,
        title: generated.title,
        language,
        difficulty,
        requestedCount: bitCount,
        explanation: generated.explanation,
        questions: generated.questions,
        selectedAnswers: {},
        revealedIds: [],
        submittedAll: false,
        createdAt: now,
        updatedAt: now,
      };

      await persistSessionUpdate(newSession);
      setTopicFilter('ALL');
      setExplanationOpen(true);
      onActivityLogged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate Objective Bits.';
      if (msg === 'MISSING_API_KEY') {
        setNeedsKeyPrompt(true);
        setErrorMsg(
          'No Gemini API key is configured yet. Enable Built-in Demo Mode (works offline) or add your Gemini key in Settings.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleLoadCourseTopics = (courseId: string) => {
    const found = savedCourses.find((c) => c.id === courseId);
    if (!found) return;
    const topicLines = found.units.flatMap((u) =>
      u.topics.map((t) => `${t.title}${t.subtopics.length > 0 ? ` (${t.subtopics.slice(0, 3).join(', ')})` : ''}`)
    );
    setTopicInput(`${found.subjectName}\n${topicLines.slice(0, 10).join('\n')}`);
    setLanguage(found.videoLanguage);
    setErrorMsg(null);
  };

  const handleSelectOption = async (questionId: string, optionIdx: number) => {
    if (!activeSession) return;
    const isAlreadyRevealed =
      activeSession.submittedAll || activeSession.revealedIds.includes(questionId);
    if (isAlreadyRevealed) return;

    const nextSelected = {
      ...activeSession.selectedAnswers,
      [questionId]: optionIdx,
    };
    const nextRevealed =
      practiceMode === 'instant'
        ? Array.from(new Set([...activeSession.revealedIds, questionId]))
        : activeSession.revealedIds;

    await persistSessionUpdate({
      ...activeSession,
      selectedAnswers: nextSelected,
      revealedIds: nextRevealed,
      updatedAt: Date.now(),
    });
    onActivityLogged();
  };

  const handleRevealSingleBit = async (questionId: string) => {
    if (!activeSession) return;
    if (activeSession.revealedIds.includes(questionId)) return;
    await persistSessionUpdate({
      ...activeSession,
      revealedIds: [...activeSession.revealedIds, questionId],
      updatedAt: Date.now(),
    });
  };

  const handleSubmitAll = async () => {
    if (!activeSession) return;
    await persistSessionUpdate({
      ...activeSession,
      submittedAll: true,
      revealedIds: activeSession.questions.map((q) => q.id),
      updatedAt: Date.now(),
    });
    onActivityLogged();
  };

  const handleResetAttempt = async () => {
    if (!activeSession) return;
    await persistSessionUpdate({
      ...activeSession,
      selectedAnswers: {},
      revealedIds: [],
      submittedAll: false,
      updatedAt: Date.now(),
    });
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!accountId) return;
    await deleteObjectiveBitsForAccount(accountId, sessionId);
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== sessionId);
      if (activeSession?.id === sessionId) {
        setActiveSession(remaining[0] ?? null);
      }
      return remaining;
    });
  };

  const topicGroups = useMemo(() => {
    if (!activeSession) return [];
    const counts = new Map<string, number>();
    for (const q of activeSession.questions) {
      counts.set(q.topicTag, (counts.get(q.topicTag) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([tag, count]) => ({ tag, count }));
  }, [activeSession]);

  const filteredQuestions = useMemo(() => {
    if (!activeSession) return [];
    if (topicFilter === 'ALL') return activeSession.questions;
    return activeSession.questions.filter((q) => q.topicTag === topicFilter);
  }, [activeSession, topicFilter]);

  const stats = useMemo(() => {
    if (!activeSession) {
      return { total: 0, answered: 0, checked: 0, correct: 0, pct: 0 };
    }
    const total = activeSession.questions.length;
    const revealedSet = new Set(activeSession.revealedIds);
    let answered = 0;
    let checked = 0;
    let correct = 0;

    for (const q of activeSession.questions) {
      const sel = activeSession.selectedAnswers[q.id];
      if (sel !== undefined) answered += 1;
      if (activeSession.submittedAll || revealedSet.has(q.id)) {
        if (sel !== undefined) {
          checked += 1;
          if (sel === q.correctIndex) correct += 1;
        }
      }
    }
    const pct = checked > 0 ? Math.round((correct / checked) * 100) : 0;
    return { total, answered, checked, correct, pct };
  }, [activeSession]);

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#eaedf2] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      <MLParticleBackground mode="clusters" theme={settings.theme} variant="ambient" />

      {/* Top Navigation Bar — 3-zone layout */}
      <header className="sticky top-0 z-30 border-b border-slate-300/75 bg-[#eaedf2]/88 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-6 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#dde2eb] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">Home</span>
            </button>
            <span aria-hidden="true" className="text-slate-400 dark:text-zinc-700 shrink-0">/</span>
            <h1 className="min-w-0 truncate font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Objective Bits Preparation
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-600 dark:text-zinc-300">
            <button
              type="button"
              onClick={onSwitchToSyllabus}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {hasActiveCourse ? 'Resume Syllabus Dashboard' : 'Full Syllabus Mode'}
            </button>
            {studentProfile && (
              <button
                type="button"
                onClick={onOpenFriends}
                className="inline-flex items-center gap-1 text-amber-600 hover:underline dark:text-amber-400 tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5" />
                {studentProfile.currentStreak}d streak
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToSyllabus}
              className="inline-flex md:hidden items-center gap-1 rounded-lg border border-slate-300/80 bg-[#f5f6f9]/90 px-2 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-zinc-800 dark:bg-[#111115]/90 dark:text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Syllabus
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9]/90 px-2.5 sm:px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#111115]/90 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{settings.theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSession(null);
                setErrorMsg(null);
              }}
              className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 sm:px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Topic Set</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Zone Workspace */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 py-5 pb-24 sm:px-6 sm:pb-8 lg:py-8">
        <div className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-start">
          {/* Left Configuration & Saved History Column */}
          <aside className="w-full max-w-full min-w-0 shrink-0 space-y-5 lg:w-[360px]">
            {/* Topic / Syllabus Generator Card */}
            <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-5 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Configure Practice Set
                </h2>
                <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  Explanation + MCQs
                </span>
              </div>

              {savedCourses.length > 0 && (
                <div className="mt-3">
                  <label
                    htmlFor="load-course-topics"
                    className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1"
                  >
                    Import topics from saved syllabus
                  </label>
                  <select
                    id="load-course-topics"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleLoadCourseTopics(e.target.value);
                    }}
                    className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2] px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                  >
                    <option value="">Choose a saved syllabus...</option>
                    {savedCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.subjectName} ({c.units.length} units)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="mt-3.5">
                <label
                  htmlFor="objective-topic-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1.5"
                >
                  Single Topic or Syllabus / Topic List
                </label>
                <textarea
                  id="objective-topic-input"
                  rows={4}
                  value={topicInput}
                  onChange={(e) => {
                    setTopicInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={`Examples:\n• Deadlocks in Operating Systems\n• Or paste multiple topics:\n  1. 1NF, 2NF, 3NF & BCNF\n  2. ACID Properties & Serializability`}
                  className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2] px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>

              {/* Preferred Language Selector */}
              <div className="mt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1.5">
                  <Languages className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Preferred Language</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {PREFERRED_LANGUAGES.map((lang) => {
                    const active = language === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300/80 bg-[#e8ebf2]/70 text-slate-700 hover:border-indigo-400 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300 dark:hover:border-indigo-500/60'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty & Bit Count */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1.5">
                    Difficulty
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIFFICULTIES.map((diff) => {
                      const active = difficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setDifficulty(diff)}
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-teal-600 bg-teal-600 text-white'
                              : 'border-slate-300/80 bg-[#e8ebf2]/70 text-slate-700 hover:border-teal-500/60 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300'
                          }`}
                        >
                          {diff}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-200 mb-1.5">
                    Objective Bits Count
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {BIT_COUNTS.map((cnt) => {
                      const active = bitCount === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setBitCount(cnt)}
                          className={`rounded-lg border px-2 py-1.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300/80 bg-[#e8ebf2]/70 text-slate-700 hover:border-indigo-400 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300'
                          }`}
                        >
                          {cnt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p className="min-w-0 flex-1 leading-relaxed">{errorMsg}</p>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onEnableDemoMode();
                        setNeedsKeyPrompt(false);
                        setErrorMsg(null);
                        void handleGenerate(undefined, true);
                      }}
                      className="rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-800 cursor-pointer"
                    >
                      {needsKeyPrompt ? 'Continue in Demo Mode' : 'Generate Offline (Demo Mode)'}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="rounded-lg border border-amber-400 px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/40 cursor-pointer"
                    >
                      Open Settings
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate()}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating in {language}...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Explain &amp; Generate Bits
                  </>
                )}
              </button>
            </div>

            {/* Saved Objective Bits History (IndexedDB) */}
            <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-5 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Saved Bit Sets
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                  {sessions.length}
                </span>
              </div>

              {loadingHistory ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                  Loading saved sets...
                </div>
              ) : sessions.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
                  Generated explanations and objective bit quizzes are automatically saved here so you can review them anytime.
                </p>
              ) : (
                <div className="mt-3 space-y-2 max-h-80 overflow-y-auto pr-1">
                  {sessions.map((item) => {
                    const isActive = activeSession?.id === item.id;
                    const answered = Object.keys(item.selectedAnswers).length;
                    const correct = item.questions.filter(
                      (q) =>
                        (item.submittedAll || item.revealedIds.includes(q.id)) &&
                        item.selectedAnswers[q.id] === q.correctIndex
                    ).length;

                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition-colors ${
                          isActive
                            ? 'border-indigo-500 bg-indigo-50/75 dark:border-indigo-500/70 dark:bg-indigo-950/35'
                            : 'border-slate-300/70 bg-[#e8ebf2]/55 hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b]/80 dark:hover:border-zinc-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSession(item);
                            setTopicFilter('ALL');
                            setExplanationOpen(true);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                            {item.language} · {item.difficulty} · {item.questions.length} bits
                            {answered > 0 ? ` · ${correct}/${answered} right` : ''}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* Main Right Content Area */}
          <section className="min-w-0 flex-1 space-y-6">
            {generating ? (
              <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-10 text-center backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92">
                <Loader2 className="mx-auto h-9 w-9 animate-spin text-indigo-600 dark:text-indigo-400" />
                <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
                  Preparing Concept Guide &amp; {bitCount} Objective Bits in {language}...
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                  Building Step 1 definitions, formulas, and exam rules first, followed by {difficulty}-level MCQs with reasoned explanations for both correct and distractor choices.
                </p>
              </div>
            ) : !activeSession ? (
              <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 sm:p-8 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    Two-Step Mastery · Explanation First, Then Objective Practice
                  </p>
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                    Master any topic before solving objective bits
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                    Enter a single concept or paste an entire topic list on the left, pick your preferred language (Telugu, Hindi, English, Tamil, Kannada, or Malayalam), and SyllabusAI generates a clear concept guide first—followed by objective MCQs showing why the right answer works and why every distractor fails.
                  </p>
                </div>

                <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-300/70 bg-[#e8ebf2]/65 p-4 dark:border-zinc-800 dark:bg-[#09090b]/80">
                    <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      01. EXPLAIN FIRST
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      Structured Concept Notes
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                      Clear definitions, core mechanisms, formulas, and exam rules in your preferred language.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-300/70 bg-[#e8ebf2]/65 p-4 dark:border-zinc-800 dark:bg-[#09090b]/80">
                    <p className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-400">
                      02. OBJECTIVE BITS
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      Topic-Filtered MCQs
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                      Test yourself bit-by-bit in Instant Reveal mode or score the entire set in Exam Mode.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-300/70 bg-[#e8ebf2]/65 p-4 dark:border-zinc-800 dark:bg-[#09090b]/80">
                    <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      03. FULL REASONING
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      Why Right &amp; Why Traps Fail
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                      Every MCQ explains why the correct option holds and why each incorrect option is a trap.
                    </p>
                  </div>
                </div>

                <div className="mt-8 border-t border-slate-300/70 pt-6 dark:border-zinc-800">
                  <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                    Try a quick preset topic:
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {QUICK_TOPIC_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={generating}
                        onClick={() => {
                          setTopicInput(preset.input);
                          handleGenerate(preset.input);
                        }}
                        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-left text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/35 dark:bg-indigo-500/12 dark:text-indigo-300 dark:hover:bg-indigo-500/22 sm:whitespace-nowrap cursor-pointer"
                      >
                        <ListChecks className="h-3.5 w-3.5 shrink-0" />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Active Session Overview & Score Bar */}
                <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-5 sm:p-6 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                        <span className="font-semibold text-teal-700 dark:text-teal-400">
                          {activeSession.language}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeSession.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{stats.total} Objective Bits</span>
                      </div>
                      <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                        {activeSession.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          bitsSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-700 whitespace-nowrap cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                        Jump to Bits
                      </button>
                      <button
                        type="button"
                        onClick={handleResetAttempt}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Attempt
                      </button>
                    </div>
                  </div>

                  {/* Live Progress & Score */}
                  <div className="mt-5">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 dark:text-zinc-400 tabular-nums">
                        {stats.answered} / {stats.total} answered · {stats.correct} correct
                      </span>
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {stats.checked > 0 ? `${stats.pct}% accuracy` : 'Ready to practice'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#dfe4ed] dark:bg-zinc-800">
                      <motion.div
                        initial={false}
                        animate={{
                          width: `${
                            stats.total > 0 ? Math.round((stats.answered / stats.total) * 100) : 0
                          }%`,
                        }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500"
                      />
                    </div>
                  </div>
                </div>

                {/* STEP 1: Clear Concept Explanation First */}
                <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExplanationOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 sm:px-6 text-left transition-colors hover:bg-[#ebeff6]/60 dark:hover:bg-zinc-900/50 cursor-pointer"
                  >
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        STEP 1 · CONCEPT EXPLANATION IN {activeSession.language.toUpperCase()}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                        Core Definitions, Rules &amp; Key Takeaways
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                      {explanationOpen ? 'Hide Guide' : 'Show Guide'}
                      {explanationOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {explanationOpen && (
                    <div className="border-t border-slate-300/70 px-5 py-5 sm:px-6 space-y-6 dark:border-zinc-800">
                      <p className="text-sm leading-relaxed text-slate-700 dark:text-zinc-200">
                        {activeSession.explanation.overview}
                      </p>

                      <div className="space-y-5">
                        {activeSession.explanation.topicBreakdowns.map((tb, idx) => (
                          <div
                            key={`${tb.topicTitle}-${idx}`}
                            className="border-t border-slate-300/60 pt-5 first:border-t-0 first:pt-0 dark:border-zinc-800/90"
                          >
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-zinc-50">
                              {idx + 1}. {tb.topicTitle}
                            </h4>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
                              {tb.definition}
                            </p>

                            {tb.coreConcepts.length > 0 && (
                              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
                                {tb.coreConcepts.map((c, ci) => (
                                  <li key={ci}>{c}</li>
                                ))}
                              </ul>
                            )}

                            {tb.formulasAndRules.length > 0 && (
                              <div className="mt-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 dark:border-indigo-500/25 dark:bg-indigo-950/25">
                                <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
                                  Key Formulas &amp; Rules
                                </p>
                                <ul className="mt-1.5 space-y-1 font-mono text-xs text-slate-800 dark:text-zinc-200">
                                  {tb.formulasAndRules.map((f, fi) => (
                                    <li key={fi}>• {f}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <p className="mt-3 text-xs leading-relaxed text-teal-800 dark:text-teal-300">
                              <span className="font-semibold">Exam Takeaway:</span> {tb.examTakeaway}
                            </p>
                          </div>
                        ))}
                      </div>

                      {activeSession.explanation.quickRevisionTakeaways.length > 0 && (
                        <div className="border-t border-slate-300/70 pt-4 dark:border-zinc-800">
                          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                            Quick Exam Revision Takeaways
                          </p>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                            {activeSession.explanation.quickRevisionTakeaways.map((tip, ti) => (
                              <li key={ti}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* STEP 2: Interactive Objective Bits & Reasoned Breakdowns */}
                <div ref={bitsSectionRef} className="space-y-4">
                  <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-4 sm:px-6 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                        STEP 2 · INTERACTIVE OBJECTIVE BITS
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Practice MCQs with Full Answer &amp; Distractor Reasoning
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Instant Check vs Exam Mode segmented toggle */}
                      <div className="flex items-center gap-1 rounded-xl bg-[#e5e8f0] p-1 dark:bg-[#09090b]">
                        <button
                          type="button"
                          onClick={() => setPracticeMode('instant')}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            practiceMode === 'instant'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          Instant Check
                        </button>
                        <button
                          type="button"
                          onClick={() => setPracticeMode('exam')}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            practiceMode === 'exam'
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          Exam Mode
                        </button>
                      </div>

                      {!activeSession.submittedAll && (
                        <button
                          type="button"
                          onClick={handleSubmitAll}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Submit &amp; Show All Reasons
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Topic Filter Buttons (shown when multiple topics exist) */}
                  {topicGroups.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-300/75 bg-[#f5f6f9]/90 p-2 dark:border-zinc-800/85 dark:bg-[#111115]/90">
                      <button
                        type="button"
                        onClick={() => setTopicFilter('ALL')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          topicFilter === 'ALL'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:bg-[#e5e8f0] dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        All Topics ({activeSession.questions.length})
                      </button>
                      {topicGroups.map((g) => (
                        <button
                          key={g.tag}
                          type="button"
                          onClick={() => setTopicFilter(g.tag)}
                          className={`max-w-full sm:max-w-[240px] truncate rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            topicFilter === g.tag
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 hover:bg-[#e5e8f0] dark:text-zinc-300 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {g.tag} ({g.count})
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Score Summary Banner when Submitted */}
                  {activeSession.submittedAll && (
                    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-teal-500/40 bg-teal-50/85 p-5 dark:border-teal-500/35 dark:bg-teal-950/30 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-display text-lg font-bold tabular-nums text-teal-950 dark:text-teal-100">
                          Final Score: {stats.correct} / {stats.total} (
                          {stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0}%)
                        </p>
                        <p className="text-xs text-teal-800 dark:text-teal-300">
                          Every bit below shows the highlighted correct answer, why it is right, and why each distractor option is wrong.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetAttempt}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Retry This Set
                      </button>
                    </div>
                  )}

                  {/* Objective Bit Cards */}
                  <div className="space-y-4">
                    {filteredQuestions.map((bit, idx) => {
                      const selected = activeSession.selectedAnswers[bit.id];
                      const isRevealed =
                        activeSession.submittedAll || activeSession.revealedIds.includes(bit.id);
                      const isUserCorrect = selected === bit.correctIndex;

                      return (
                        <div
                          key={bit.id}
                          className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-5 sm:p-6 backdrop-blur-md dark:border-zinc-800/85 dark:bg-[#111115]/92"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                            <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                              Bit {idx + 1} of {filteredQuestions.length}
                            </span>
                            <span>{bit.topicTag}</span>
                          </div>

                          <p className="mt-2 text-sm sm:text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">
                            {bit.question}
                          </p>

                          {/* 4 Interactive Option Buttons */}
                          <div className="mt-4 space-y-2">
                            {bit.options.map((opt, optIdx) => {
                              const letter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);
                              const isSelected = selected === optIdx;
                              const isCorrectOpt = bit.correctIndex === optIdx;

                              let optionClasses =
                                'border-slate-300/80 bg-[#e8ebf2]/55 text-slate-800 hover:border-indigo-400 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200 dark:hover:border-indigo-500/60';

                              if (isRevealed) {
                                if (isCorrectOpt) {
                                  optionClasses =
                                    'border-teal-500 bg-teal-50 text-teal-950 dark:border-teal-600 dark:bg-teal-950/45 dark:text-teal-100';
                                } else if (isSelected && !isCorrectOpt) {
                                  optionClasses =
                                    'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-700 dark:bg-rose-950/45 dark:text-rose-100';
                                } else {
                                  optionClasses =
                                    'border-slate-300/60 bg-[#e8ebf2]/30 text-slate-500 dark:border-zinc-800/70 dark:bg-[#09090b]/60 dark:text-zinc-400';
                                }
                              } else if (isSelected) {
                                optionClasses =
                                  'border-indigo-600 bg-indigo-50 text-indigo-950 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-100';
                              }

                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  disabled={isRevealed}
                                  onClick={() => handleSelectOption(bit.id, optIdx)}
                                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${optionClasses}`}
                                >
                                  <span className="flex items-start gap-2.5 min-w-0">
                                    <span className="font-mono text-xs font-bold shrink-0 mt-0.5">
                                      {letter}.
                                    </span>
                                    <span>{opt}</span>
                                  </span>

                                  <span className="shrink-0 flex items-center gap-1.5">
                                    {isRevealed && isCorrectOpt && (
                                      <>
                                        <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                                          Correct
                                        </span>
                                        <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                                      </>
                                    )}
                                    {isRevealed && isSelected && !isCorrectOpt && (
                                      <>
                                        <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                          Your pick
                                        </span>
                                        <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                                      </>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* In Exam Mode, allow per-bit reveal if user picked an answer */}
                          {!isRevealed && selected !== undefined && practiceMode === 'exam' && (
                            <div className="mt-3 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleRevealSingleBit(bit.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/40 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Check This Bit
                              </button>
                            </div>
                          )}

                          {/* Complete 3-Part Reasoned Breakdown */}
                          {isRevealed && (
                            <div className="mt-4 space-y-3 border-t border-slate-300/70 pt-4 dark:border-zinc-800">
                              {/* 1. Correct Answer Highlight */}
                              <div className="flex items-start gap-2.5 rounded-xl border border-teal-500/35 bg-teal-50/75 p-3 dark:border-teal-600/35 dark:bg-teal-950/30">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                                <div className="text-xs leading-relaxed text-teal-950 dark:text-teal-100">
                                  <span className="font-bold">
                                    Correct Answer: Option{' '}
                                    {OPTION_LETTERS[bit.correctIndex]} —{' '}
                                  </span>
                                  <span>{bit.options[bit.correctIndex]}</span>
                                  {selected !== undefined && (
                                    <span className="ml-2 font-semibold">
                                      ({isUserCorrect ? 'You got this right' : `You selected Option ${OPTION_LETTERS[selected]}`})
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* 2. Why This Option Is Correct */}
                              <div className="rounded-xl border border-slate-300/70 bg-[#e8ebf2]/60 p-3.5 dark:border-zinc-800 dark:bg-[#09090b]/80">
                                <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                                  Why This Option Is Correct (Reason)
                                </p>
                                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
                                  {bit.whyCorrect}
                                </p>
                              </div>

                              {/* 3. Why Other Options Are Incorrect */}
                              <div className="rounded-xl border border-slate-300/70 bg-[#e8ebf2]/45 p-3.5 dark:border-zinc-800 dark:bg-[#09090b]/60">
                                <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                                  Why Other Options Are Incorrect
                                </p>
                                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                                  {bit.wrongOptionReasons.map((wr) => (
                                    <li key={wr.optionIndex} className="flex items-start gap-2">
                                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                                        {wr.optionLabel}:
                                      </span>
                                      <span>{wr.reason}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
