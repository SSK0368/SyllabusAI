import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Flame,
  Layers,
  ListChecks,
  LogOut,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Plus,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  Youtube,
} from 'lucide-react';
import type { CourseProgressSummary } from '../lib/db';
import type {
  CourseSyllabus,
  RecommendedSyllabusItem,
  StudentProfile,
} from '../types/syllabus';
import { MLParticleBackground, type MLTopologyMode } from './MLParticleBackground';

interface LandingPageProps {
  savedCourses: CourseSyllabus[];
  progressMap: Record<string, CourseProgressSummary>;
  recommendedSyllabi: RecommendedSyllabusItem[];
  studentProfile: StudentProfile | null;
  friendsCount: number;
  pendingRequestsCount?: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGetStarted: () => void;
  onOpenObjectiveBits: () => void;
  onSelectRecommended: (recommendedId: string) => void;
  onResumeCourse: (courseId: string) => void;
  onDeleteCourse: (courseId: string) => void;
  onOpenFriends: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

const ML_MODES: { id: MLTopologyMode; label: string }[] = [
  { id: 'raw', label: 'Raw Data' },
  { id: 'clusters', label: 'Clusters' },
  { id: 'network', label: 'Neural Network' },
  { id: 'spiral', label: 'Spiral' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  savedCourses,
  progressMap,
  recommendedSyllabi,
  studentProfile,
  friendsCount,
  pendingRequestsCount = 0,
  theme,
  onToggleTheme,
  onGetStarted,
  onOpenObjectiveBits,
  onSelectRecommended,
  onResumeCourse,
  onDeleteCourse,
  onOpenFriends,
  onOpenSettings,
  onSignOut,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [treeImgFailed, setTreeImgFailed] = useState(false);
  const [notesImgFailed, setNotesImgFailed] = useState(false);

  const [mlMode, setMlMode] = useState<MLTopologyMode>('network');
  const [autoCycle, setAutoCycle] = useState(true);
  const [pointerCoords, setPointerCoords] = useState<{ x: number; y: number } | null>(null);
  const [particleCount, setParticleCount] = useState<number>(1550);

  const handlePointerCoords = useCallback((coords: { x: number; y: number } | null) => {
    setPointerCoords(coords);
  }, []);

  useEffect(() => {
    if (!autoCycle) return;
    const order: MLTopologyMode[] = ['network', 'clusters', 'spiral', 'raw'];
    const timer = window.setInterval(() => {
      setMlMode((prev) => {
        const nextIdx = (order.indexOf(prev) + 1) % order.length;
        return order[nextIdx];
      });
    }, 7500);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#eaedf2] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      {/* Interactive ML Particle & Coordinate Grid Background */}
      <MLParticleBackground
        mode={mlMode}
        theme={theme}
        variant="hero"
        onPointerCoords={handlePointerCoords}
        onParticleCountChange={setParticleCount}
      />

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-300/75 bg-[#eaedf2]/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/82">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-8 sm:px-6 sm:py-4">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            SyllabusAI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#features"
              className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#popular"
              className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
            >
              Most Searched
            </a>
            <button
              type="button"
              onClick={onOpenObjectiveBits}
              className="transition-colors hover:text-teal-600 dark:hover:text-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Objective Bits
            </button>
            <button
              type="button"
              onClick={onOpenFriends}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Friends</span>
              {pendingRequestsCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {pendingRequestsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Settings
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 pb-16 sm:pb-0">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 sm:pb-16 lg:pt-20 lg:pb-20">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:gap-10 lg:grid-cols-12">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="flex min-w-0 flex-col justify-center lg:col-span-6"
            >
              {studentProfile ? (
                <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Welcome back, {studentProfile.nickname || studentProfile.name}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={onOpenFriends}
                    className="inline-flex items-center gap-1 font-semibold text-amber-600 hover:underline dark:text-amber-400 tabular-nums cursor-pointer"
                  >
                    <Flame className="h-4 w-4" />
                    {studentProfile.currentStreak} day streak
                  </button>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={onOpenFriends}
                    className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:underline dark:text-indigo-400 tabular-nums cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>{friendsCount} friends</span>
                    {pendingRequestsCount > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                        {pendingRequestsCount} new
                      </span>
                    )}
                  </button>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Switch Account
                  </button>
                </div>
              ) : (
                <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                  College Study Companion · Syllabus to Exam Mastery
                </p>
              )}

              <h1 className="mt-3 font-display text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.08] font-bold tracking-tight text-slate-900 dark:text-zinc-50 [text-wrap:balance]">
                Paste your syllabus. Learn everything.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-zinc-300 md:text-lg">
                Turn any university syllabus and reference textbook PDF into an organized study workspace—complete with beginner-friendly notes, solved exam questions, interactive quizzes, and curated video lectures in your preferred language.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap cursor-pointer"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onOpenObjectiveBits}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-teal-500/45 bg-teal-600/10 px-5 py-3.5 text-sm font-semibold text-teal-800 backdrop-blur-md transition-colors hover:bg-teal-600/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25 whitespace-nowrap cursor-pointer"
                >
                  <ListChecks className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  Objective Bits Preparation
                </button>

                <a
                  href="#popular"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-[#f5f6f9]/90 px-4 py-3.5 text-sm font-semibold text-slate-800 backdrop-blur-md transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#111115]/90 dark:text-zinc-100 dark:hover:bg-zinc-800/80 whitespace-nowrap"
                >
                  <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Most Searched
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
                <span>English &amp; Tenglish explanations</span>
                <span aria-hidden="true">·</span>
                <span>Telugu, Hindi, Tamil, Kannada, Malayalam &amp; English videos</span>
                <span aria-hidden="true">·</span>
                <span>Saved offline in IndexedDB</span>
              </div>
            </motion.div>

            {/* Right Interactive ML Visualization Stage */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex min-w-0 flex-col justify-between lg:col-span-6"
            >
              <div className="relative flex h-full min-h-[380px] lg:min-h-[440px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-400/40 bg-transparent p-4 transition-colors duration-300 dark:border-zinc-800/80 dark:bg-[#0d0d10]/20">
                {/* Top HUD Bar: Subtle Coordinates + Theme Toggle */}
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="font-mono text-[11px] text-slate-700 dark:text-zinc-400 tabular-nums">
                    <span>{particleCount.toLocaleString()} nodes</span>
                    <span aria-hidden="true" className="mx-2 text-slate-400 dark:text-zinc-600">·</span>
                    <span>
                      {pointerCoords
                        ? `x ${pointerCoords.x >= 0 ? '+' : ''}${pointerCoords.x.toFixed(2)}  y ${pointerCoords.y >= 0 ? '+' : ''}${pointerCoords.y.toFixed(2)}`
                        : `Topology: ${ML_MODES.find((m) => m.id === mlMode)?.label}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300/80 bg-[#f5f6f9]/90 px-2.5 text-[11px] font-medium text-slate-700 backdrop-blur-md transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:bg-[#111115]/90 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                </div>

                {/* Open Middle Window showcasing live ML Particle Cloud + Floating Study Cards */}
                <div className="relative my-4 flex-1 min-h-[230px]">
                  {/* Subtle Floating Glassmorphic Notes Preview */}
                  <motion.div
                    animate={{ y: [0, -5, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                    className="hidden sm:flex items-center gap-3 absolute bottom-2 left-1 max-w-[290px] rounded-xl border border-slate-300/75 bg-[#f5f6f9]/92 p-3 shadow-lg backdrop-blur-md dark:border-zinc-800 dark:bg-[#111115]/90"
                  >
                    {!heroImgFailed && (
                      <img
                        src="/src/assets/images/hero_study_desk_1796998774880.jpg"
                        alt="Organized university study desk with textbook and structured notes"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-300/75 dark:border-zinc-700"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span>Topic Guide Ready</span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-slate-800 dark:text-zinc-100 leading-snug">
                        9 exam-focused sections, formulas &amp; Mermaid diagrams
                      </p>
                    </div>
                  </motion.div>

                  {/* Subtle Floating Glassmorphic Video Card */}
                  <motion.div
                    animate={{ y: [0, 5, 0] }}
                    transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="hidden sm:block absolute top-2 right-1 max-w-[235px] rounded-xl border border-slate-300/75 bg-[#f5f6f9]/92 p-3 shadow-lg backdrop-blur-md dark:border-zinc-800 dark:bg-[#111115]/90"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                      <Youtube className="h-3.5 w-3.5 shrink-0" />
                      <span>Language-Matched Lectures</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-zinc-300">
                      Filtered to exclude Shorts · 5–40 min deep explanations
                    </p>
                  </motion.div>
                </div>

                {/* Bottom Segmented Topology State Switcher */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300/75 bg-[#f5f6f9]/90 p-1.5 backdrop-blur-md dark:border-zinc-800 dark:bg-[#111115]/90">
                  <div className="flex flex-wrap items-center gap-1">
                    {ML_MODES.map((m) => {
                      const active = mlMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMlMode(m.id);
                            setAutoCycle(false);
                          }}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-600 hover:bg-[#e5e8f0] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoCycle((prev) => !prev)}
                    aria-label={autoCycle ? 'Pause topology cycling' : 'Resume topology cycling'}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-[#e5e8f0] dark:text-zinc-400 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {autoCycle ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    <span>{autoCycle ? 'Auto' : 'Paused'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column Capability Strip directly below Hero */}
          <div className="mt-12 grid grid-cols-2 gap-6 border-y border-slate-300/75 py-7 dark:border-zinc-800/80 md:grid-cols-4">
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                9 Sections
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Intuition, formulas, solved numericals, 2/5/10-mark exam questions
              </p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                6 Languages
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Telugu, Hindi, English, Tamil, Kannada &amp; Malayalam video search
              </p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                PDF Grounded
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Client-side textbook extraction cites chapters and page numbers
              </p>
            </div>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                IndexedDB Cache
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Notes, quizzes, and video progress persist locally across reloads
              </p>
            </div>
          </div>
        </section>

        {/* Active Saved Syllabi (persisted in IndexedDB with combined topic + video progress) */}
        {savedCourses.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-14">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start mb-6">
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold tracking-tight">
                  Your Active Syllabi
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Saved in your browser—progress tracks both topics studied and videos watched from 0% to 100%.
                </p>
              </div>

              {/* Add button + extra option directly below Add */}
              <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0 max-w-full">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Syllabus
                </button>
                <a
                  href="#popular"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:underline dark:text-indigo-400"
                >
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                  <span>+ Add Another Syllabus from Most Searched</span>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {savedCourses.map((course) => {
                const summary = progressMap[course.id];
                const totalTopics =
                  summary?.totalTopics ??
                  course.units.reduce((sum, u) => sum + u.topics.length, 0);
                const completedTopics =
                  summary?.completedTopics ??
                  course.units.reduce(
                    (sum, u) => sum + u.topics.filter((t) => t.completed).length,
                    0
                  );
                const topicsWithVideo = summary?.topicsWithWatchedVideo ?? 0;
                const pct =
                  summary?.progressPct ??
                  (totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 50) : 0);

                return (
                  <div
                    key={course.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-5 backdrop-blur-md transition-colors hover:border-indigo-300 dark:border-zinc-800/80 dark:bg-[#111115]/90 dark:hover:border-indigo-600/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                          {course.subjectName}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onDeleteCourse(course.id)}
                          aria-label={`Delete ${course.subjectName}`}
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                        {course.universityBranch || 'University Course'} · {course.units.length} units · {course.videoLanguage} videos
                      </p>
                    </div>

                    <div className="mt-5">
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-zinc-400 mb-1.5">
                        <span className="tabular-nums">
                          {completedTopics}/{totalTopics} topics · {topicsWithVideo}/{totalTopics} videos
                        </span>
                        <span className="font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#dfe4ed] dark:bg-zinc-800">
                        <motion.div
                          initial={false}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onResumeCourse(course.id)}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 cursor-pointer"
                      >
                        Resume Studying
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Features Asymmetric Bento Section */}
        <section id="features" className="mx-auto max-w-7xl px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 [text-wrap:balance]">
              Built around how college students actually prepare for exams
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-zinc-400">
              Instead of scattered PDFs, messy tabs, and endless YouTube rabbit holes, every unit and subtopic lives inside one calm, structured workspace.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Wide Card 1 */}
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/90 lg:col-span-7">
              <div>
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  01. Exact Syllabus Hierarchy
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-zinc-50">
                  Edit, reorder, and verify your syllabus tree before learning
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                  Paste raw syllabus text, upload a syllabus PDF, or snap a photo. Review the parsed Units, Topics, and Subtopics in exact exam order—rename, reorder, or add missing subtopics anytime.
                </p>
              </div>
              <div className="mt-6 overflow-hidden rounded-xl border border-slate-300/75 dark:border-zinc-800">
                {!treeImgFailed ? (
                  <img
                    src="/src/assets/images/syllabus_tree_visual_1796998776404.jpg"
                    alt="Structured syllabus transforming into branching unit and topic cards"
                    referrerPolicy="no-referrer"
                    onError={() => setTreeImgFailed(true)}
                    className="h-60 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-60 items-center justify-center bg-[#e5e8f0] dark:bg-zinc-900">
                    <Layers className="h-10 w-10 text-indigo-500" />
                  </div>
                )}
              </div>
            </div>

            {/* Narrow Card 2 */}
            <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/90 lg:col-span-5">
              <div>
                <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                  02. Notes &amp; Videos Side by Side
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-zinc-50">
                  Streamed explanations, math, Mermaid diagrams &amp; curated lectures
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                  Every topic opens lazily on demand with formulas, step-by-step solved numericals, 2/5/10-mark exam questions, and matching YouTube lectures in your native language.
                </p>
              </div>
              <div className="mt-6 overflow-hidden rounded-xl border border-slate-300/75 dark:border-zinc-800">
                {!notesImgFailed ? (
                  <img
                    src="/src/assets/images/lecture_notes_visual_1796998776759.jpg"
                    alt="Digital notebook with formulas, flowchart diagram, and lecture video side by side"
                    referrerPolicy="no-referrer"
                    onError={() => setNotesImgFailed(true)}
                    className="h-60 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-60 items-center justify-center bg-[#e5e8f0] dark:bg-zinc-900">
                    <BookOpen className="h-10 w-10 text-teal-500" />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom 3 Focused Feature Blocks */}
            <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/90 lg:col-span-4">
              <BookOpen className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                Reference Textbook Grounding
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                Upload your professor&apos;s recommended textbook PDF. Text is extracted locally in your browser and cited by chapter and page number inside generated notes.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/90 lg:col-span-4">
              <MessageSquare className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                Topic-Scoped Doubt Solver
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                Ask follow-up questions in English or Telugu-English mix right below your notes. Answers stay strictly anchored to the current topic.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/90 lg:col-span-4">
              <CheckCircle2 className="h-6 w-6 text-teal-600 dark:text-teal-400" />
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                Unit MCQ Quizzes &amp; Export
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                Test yourself after finishing a unit with instant explanations, track topic completion bars, and print or download clean study notes.
              </p>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="mx-auto max-w-7xl px-6 py-12">
          <div className="rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/92 p-8 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111115]/88">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              From syllabus copy-paste to exam confidence in 4 steps
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-4">
              <div>
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  01. INPUT
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Paste or Upload Syllabus
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
                  Drop raw text, PDF, or syllabus screenshot plus an optional textbook PDF.
                </p>
              </div>
              <div>
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  02. PREFERENCES
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Pick Your Languages
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
                  Choose video language (Telugu, Hindi, Tamil, English, etc.) and note style.
                </p>
              </div>
              <div>
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  03. VERIFY
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Confirm Syllabus Tree
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
                  Reorder units, rename topics, or add subtopics before launching the dashboard.
                </p>
              </div>
              <div>
                <span className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-400">
                  04. MASTER
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Learn, Watch &amp; Quiz
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400">
                  Study generated notes, watch curated lectures, ask doubts, and ace unit quizzes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Most Searched by Students Recommendations Section */}
        <section id="popular" className="mx-auto max-w-7xl px-6 py-14">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                <TrendingUp className="h-4 w-4" />
                <span>Trending College Syllabi</span>
              </div>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                Most Searched by Students
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-zinc-400">
                Popular syllabi added and searched by engineering students. Pick any recommended subject to open its full study workspace in one click.
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end gap-1.5 self-start shrink-0">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Your Syllabus
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:underline dark:text-indigo-400 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Paste or upload another module PDF
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {recommendedSyllabi.map((item) => {
              const totalTopics = item.units.reduce((sum, u) => sum + u.topics.length, 0);
              const isStudentSaved = item.id.startsWith('student-');
              const studentCourseId = isStudentSaved ? item.id.replace(/^student-/, '') : null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/95 p-6 backdrop-blur-md transition-colors hover:border-indigo-300 dark:border-zinc-800/80 dark:bg-[#111115]/90 dark:hover:border-indigo-600/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-indigo-600 dark:text-indigo-400">
                        {item.courseCode} · {item.universityBranch}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                        {item.searchCount.toLocaleString()} searches
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-zinc-50">
                      {item.subjectName}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
                      {item.summary}
                    </p>
                    <p className="mt-3 text-xs text-slate-500 dark:text-zinc-500 tabular-nums">
                      {item.units.length} units · {totalTopics} topics
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (studentCourseId) {
                        onResumeCourse(studentCourseId);
                      } else {
                        onSelectRecommended(item.id);
                      }
                    }}
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20 cursor-pointer"
                  >
                    {studentCourseId ? 'Open Saved Syllabus' : 'Load This Syllabus'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-slate-300/75 bg-[#f5f6f9]/78 py-8 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-zinc-400">
            <span className="font-display font-semibold text-slate-900 dark:text-zinc-100">
              SyllabusAI
            </span>
            <span aria-hidden="true">·</span>
            <span>College Study Companion</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
            >
              API &amp; Demo Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
