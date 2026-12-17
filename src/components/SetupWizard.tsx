import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  FileUp,
  Image as ImageIcon,
  Languages,
  Loader2,
  Moon,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import {
  getMostSearchedSyllabi,
  incrementRecommendedSearchCount,
} from '../data/demoData';
import { extractTextFromPdf } from '../lib/pdfExtractor';
import { parseSyllabusLocally, parseSyllabusWithAI } from '../services/aiService';
import type {
  AppSettings,
  CourseSyllabus,
  ExplanationLanguage,
  ReferenceChunk,
  VideoLanguage,
} from '../types/syllabus';

interface SetupWizardProps {
  settings: AppSettings;
  savedCourses?: CourseSyllabus[];
  onBackHome: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
  onParsedReady: (draftCourse: CourseSyllabus) => void;
  onQuickSelectRecommended?: (recommendedId: string) => void;
}

const VIDEO_LANGUAGES: VideoLanguage[] = [
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Kannada',
  'Malayalam',
];

const EXPLANATION_LANGUAGES: { value: ExplanationLanguage; desc: string }[] = [
  {
    value: 'English',
    desc: 'Crisp university-standard academic English ideal for written exams.',
  },
  {
    value: 'Telugu-English Mix',
    desc: 'Friendly Tenglish intuition in Roman script with English technical terms.',
  },
];

export const SetupWizard: React.FC<SetupWizardProps> = ({
  settings,
  savedCourses = [],
  onBackHome,
  onOpenSettings,
  onToggleTheme,
  onParsedReady,
  onQuickSelectRecommended,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [syllabusText, setSyllabusText] = useState('');
  const [syllabusFileName, setSyllabusFileName] = useState('');
  const [syllabusImageBase64, setSyllabusImageBase64] = useState<string | undefined>();
  const [syllabusImageMime, setSyllabusImageMime] = useState<string | undefined>();
  const [extractingSyllabusPdf, setExtractingSyllabusPdf] = useState(false);

  const [referenceBookName, setReferenceBookName] = useState('');
  const [referenceChunks, setReferenceChunks] = useState<ReferenceChunk[]>([]);
  const [refProgress, setRefProgress] = useState<number>(0);
  const [extractingRefPdf, setExtractingRefPdf] = useState(false);

  const [videoLanguage, setVideoLanguage] = useState<VideoLanguage>('English');
  const [explanationLanguage, setExplanationLanguage] = useState<ExplanationLanguage>('English');

  const [subjectName, setSubjectName] = useState('');
  const [universityBranch, setUniversityBranch] = useState('');

  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsKeyPrompt, setNeedsKeyPrompt] = useState(false);
  const [loadedRecId, setLoadedRecId] = useState<string | null>(null);
  const [searchBoostTick, setSearchBoostTick] = useState(0);

  const recommendedSyllabi = React.useMemo(
    () => getMostSearchedSyllabi(savedCourses),
    [savedCourses, searchBoostTick]
  );

  const handleSyllabusFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setSyllabusFileName(file.name);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setExtractingSyllabusPdf(true);
      try {
        const result = await extractTextFromPdf(file);
        setSyllabusText(result.fullText.slice(0, 28000));
        setSyllabusImageBase64(undefined);
        setSyllabusImageMime(undefined);
      } catch {
        setErrorMsg('Could not read that PDF. Try pasting the syllabus text directly.');
      } finally {
        setExtractingSyllabusPdf(false);
      }
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        const base64 = dataUrl.split(',')[1];
        setSyllabusImageBase64(base64);
        setSyllabusImageMime(file.type);
      };
      reader.readAsDataURL(file);
      return;
    }

    const text = await file.text();
    setSyllabusText(text);
    setSyllabusImageBase64(undefined);
    setSyllabusImageMime(undefined);
  };

  const handleReferencePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setExtractingRefPdf(true);
    setRefProgress(0);
    setReferenceBookName(file.name);

    try {
      const result = await extractTextFromPdf(file, (pct) => setRefProgress(pct));
      setReferenceChunks(result.chunks);
    } catch {
      setErrorMsg('Failed to extract reference PDF. Please check that the file is a readable text PDF.');
      setReferenceBookName('');
      setReferenceChunks([]);
    } finally {
      setExtractingRefPdf(false);
    }
  };

  const buildDraftCourse = (parsed: {
    subjectName: string;
    units: { title: string; topics: { title: string; subtopics: string[] }[] }[];
  }, isDemoCourse: boolean): CourseSyllabus => {
    const now = Date.now();
    const courseId = `course-${now}`;
    return {
      id: courseId,
      subjectName: subjectName.trim() || parsed.subjectName || 'Untitled Subject',
      universityBranch: universityBranch.trim() || undefined,
      videoLanguage,
      explanationLanguage,
      rawSyllabusText: syllabusText,
      referenceBookName: referenceBookName || undefined,
      referenceChunks: referenceChunks.length > 0 ? referenceChunks : undefined,
      isDemo: isDemoCourse,
      createdAt: now,
      updatedAt: now,
      units: parsed.units.map((u, uIdx) => ({
        id: `${courseId}-u${uIdx + 1}`,
        title: u.title,
        topics: u.topics.map((t, tIdx) => ({
          id: `${courseId}-u${uIdx + 1}-t${tIdx + 1}`,
          title: t.title,
          subtopics: t.subtopics ?? [],
          completed: false,
        })),
      })),
    };
  };

  const handleParseSubmit = async (forceLocalFallback = false) => {
    if (!syllabusText.trim() && !syllabusImageBase64) {
      setErrorMsg('Please paste your syllabus text or upload a syllabus file in Step 1.');
      setStep(1);
      return;
    }

    setErrorMsg(null);
    setNeedsKeyPrompt(false);
    setIsParsing(true);

    try {
      if (forceLocalFallback) {
        const localParsed = parseSyllabusLocally(syllabusText, subjectName);
        onParsedReady(buildDraftCourse(localParsed, true));
        return;
      }

      const { parsed, usedDemoFallback } = await parseSyllabusWithAI({
        syllabusText,
        imageBase64: syllabusImageBase64,
        imageMimeType: syllabusImageMime,
        subjectHint: subjectName,
        geminiApiKey: settings.geminiApiKey,
        demoMode: settings.demoMode,
      });

      onParsedReady(buildDraftCourse(parsed, usedDemoFallback));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse syllabus.';
      if (msg === 'MISSING_API_KEY') {
        setNeedsKeyPrompt(true);
        setErrorMsg(
          'No Gemini API key is active yet. You can add one in Settings or continue right now with Demo Mode local parsing.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsParsing(false);
    }
  };

  const canProceedStep1 = Boolean(syllabusText.trim() || syllabusImageBase64);

  const stepsMeta = [
    { num: 1, label: 'Syllabus' },
    { num: 2, label: 'Reference Book' },
    { num: 3, label: 'Languages' },
    { num: 4, label: 'Course Details' },
  ] as const;

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#eaedf2] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      <div
        aria-hidden="true"
        className="ml-tech-grid pointer-events-none fixed inset-0 z-0 opacity-60"
      />
      <div
        aria-hidden="true"
        className="light-workspace-spotlight pointer-events-none fixed inset-0 z-0 opacity-100 transition-opacity duration-300 dark:opacity-0"
      />
      {/* Workspace Header */}
      <header className="relative z-10 border-b border-slate-300/75 bg-[#f5f6f9]/85 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090b]/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3.5 sm:gap-6 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs sm:px-2.5 sm:text-sm font-medium text-slate-600 transition-colors hover:bg-[#e5e8f0] hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Home
            </button>
            <span className="truncate font-display text-base sm:text-lg font-bold tracking-tight">
              SyllabusAI
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300/80 text-slate-600 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900 cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 px-2.5 py-1.5 text-xs sm:px-3 sm:text-sm font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900 whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              Settings
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-6 pb-20 sm:px-6 sm:py-10">
        {/* Stepper Indicator */}
        <nav aria-label="Setup steps" className="mb-6 sm:mb-8">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {stepsMeta.map((item) => {
              const isCurrent = step === item.num;
              const isDone = step > item.num;
              return (
                <li key={item.num} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.num === 1 || canProceedStep1) {
                        setStep(item.num);
                      }
                    }}
                    className={`flex w-full min-w-0 flex-col items-start rounded-xl border p-2.5 sm:p-3 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-50/75 dark:border-indigo-500/80 dark:bg-indigo-950/35'
                        : isDone
                        ? 'border-teal-500/45 bg-[#f5f6f9] dark:border-teal-800/70 dark:bg-[#111115]'
                        : 'border-slate-300/75 bg-[#f5f6f9] dark:border-zinc-800 dark:bg-[#111115]/90'
                    }`}
                  >
                    <div className="flex w-full min-w-0 items-center gap-2 text-xs font-semibold tabular-nums">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                          isDone
                            ? 'bg-teal-600 text-white'
                            : isCurrent
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {isDone ? <Check className="h-3 w-3" /> : item.num}
                      </span>
                      <span className="truncate text-slate-700 dark:text-zinc-200">
                        {item.label}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Wizard Card */}
        <div className="w-full min-w-0 rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-4 shadow-sm dark:border-zinc-800 dark:bg-[#111115]/95 sm:p-8">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
              >
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight">
                    Paste or upload your syllabus
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Include units, modules, and subtopics in the order your university teaches them—or pick a popular syllabus below.
                  </p>
                </div>

                {/* Most Searched by Students Recommendations */}
                <div className="mt-5 rounded-xl border border-slate-300/75 bg-[#e6e9f1]/80 p-3.5 sm:p-4 dark:border-zinc-800 dark:bg-[#0d0d10]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                        Most Searched by Students
                      </h2>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Click to fill or launch directly
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {recommendedSyllabi.slice(0, 4).map((item) => {
                      const isLoaded = loadedRecId === item.id;
                      const isBuiltIn = !item.id.startsWith('student-');
                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                            isLoaded
                              ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                              : 'border-slate-300/75 bg-[#f5f6f9] dark:border-zinc-800 dark:bg-[#111115]'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                                {item.subjectName}
                              </p>
                              <span className="shrink-0 font-mono text-[10px] text-indigo-600 dark:text-indigo-400 tabular-nums">
                                {item.searchCount.toLocaleString()} searches
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {item.courseCode} · {item.universityBranch}
                            </p>
                          </div>

                          <div className="mt-2.5 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                incrementRecommendedSearchCount(item.id);
                                setSearchBoostTick((t) => t + 1);
                                setLoadedRecId(item.id);
                                setSyllabusText(item.rawSyllabusText);
                                setSubjectName(
                                  isBuiltIn ? `${item.subjectName} (${item.courseCode})` : item.subjectName
                                );
                                setUniversityBranch(item.universityBranch);
                                setSyllabusImageBase64(undefined);
                                setErrorMsg(null);
                              }}
                              className="rounded-lg border border-slate-300/80 bg-[#e8ebf2] px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              {isLoaded ? 'Loaded in Editor' : 'Use Syllabus'}
                            </button>

                            {isBuiltIn && onQuickSelectRecommended && (
                              <button
                                type="button"
                                onClick={() => onQuickSelectRecommended(item.id)}
                                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
                              >
                                Quick Open
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5">
                  <textarea
                    rows={10}
                    value={syllabusText}
                    onChange={(e) => setSyllabusText(e.target.value)}
                    placeholder={`Paste your course syllabus here...\n\nExample:\nUNIT I: Asymptotic Analysis & Linear Lists\n1. Time & Space Complexity (Big-O, Omega, Theta)\n2. Linked Lists & Circular Queues`}
                    className="w-full max-w-full min-w-0 rounded-xl border border-slate-300/80 bg-[#e8ebf2]/85 p-3.5 sm:p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:focus:bg-[#09090b]"
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-slate-300/80 bg-[#e6e9f1]/75 p-4 dark:border-zinc-700 dark:bg-[#0d0d10]">
                  <div className="flex items-center gap-3">
                    {syllabusImageBase64 ? (
                      <ImageIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <FileUp className="h-5 w-5 text-slate-500 dark:text-zinc-400" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                        {extractingSyllabusPdf
                          ? 'Extracting text from syllabus PDF...'
                          : syllabusFileName
                          ? `Attached: ${syllabusFileName}`
                          : 'Or upload a syllabus PDF, image, or .txt file'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Supports PDF, PNG/JPG screenshot, or TXT
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300/80 bg-[#f5f6f9] px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-700 dark:bg-[#111115] dark:text-zinc-200 dark:hover:bg-zinc-900 whitespace-nowrap">
                    {extractingSyllabusPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
                    Choose File
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,image/*"
                      onChange={handleSyllabusFile}
                      className="sr-only"
                    />
                  </label>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
              >
                <h1 className="font-display text-2xl font-bold tracking-tight">
                  Upload reference textbook PDF (Optional)
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Text is extracted locally in your browser using PDF.js. When you open a topic, SyllabusAI retrieves matching excerpts and cites chapters or page numbers.
                </p>

                <div className="mt-6 rounded-2xl border border-dashed border-slate-300/80 bg-[#e6e9f1]/80 p-8 text-center dark:border-zinc-700 dark:bg-[#0d0d10]">
                  <BookOpen className="mx-auto h-10 w-10 text-indigo-600 dark:text-indigo-400" />
                  <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                    {referenceBookName
                      ? referenceBookName
                      : 'Attach your prescribed textbook or class notes PDF'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Processes up to 120 pages cleanly client-side · Nothing uploaded until you study a topic
                  </p>

                  {extractingRefPdf && (
                    <div className="mx-auto mt-5 max-w-xs">
                      <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                        <span>Extracting pages...</span>
                        <span>{refProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div
                          className="h-full bg-indigo-600 transition-all"
                          style={{ width: `${refProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {!extractingRefPdf && referenceChunks.length > 0 && (
                    <p className="mt-3 text-xs font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                      Indexed {referenceChunks.length} searchable textbook passages ready for citations.
                    </p>
                  )}

                  <div className="mt-6 flex items-center justify-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap">
                      <FileUp className="h-4 w-4" />
                      {referenceBookName ? 'Replace PDF' : 'Select Textbook PDF'}
                      <input
                        type="file"
                        accept=".pdf"
                        onChange={handleReferencePdf}
                        className="sr-only"
                      />
                    </label>
                    {referenceBookName && (
                      <button
                        type="button"
                        onClick={() => {
                          setReferenceBookName('');
                          setReferenceChunks([]);
                          setRefProgress(0);
                        }}
                        className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className="space-y-7"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight">
                    Choose your study &amp; video languages
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Tailor YouTube video discovery and AI note style to how you learn fastest.
                  </p>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">
                    <Languages className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    Preferred YouTube Lecture Language
                  </label>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {VIDEO_LANGUAGES.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setVideoLanguage(lang)}
                        className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer ${
                          videoLanguage === lang
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'border-slate-300/75 bg-[#f5f6f9] text-slate-700 hover:border-slate-300 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-zinc-200 mb-3">
                    AI Explanation Language
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {EXPLANATION_LANGUAGES.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setExplanationLanguage(opt.value)}
                        className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          explanationLanguage === opt.value
                            ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-950/60'
                            : 'border-slate-300/75 bg-[#f5f6f9] hover:border-slate-300 dark:border-zinc-800 dark:bg-[#09090b] dark:hover:border-zinc-700'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {opt.value}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {opt.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight">
                    Course name &amp; academic details
                  </h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Used to scope YouTube searches and organize your study dashboard.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="subject-name-input"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                  >
                    Subject Name
                  </label>
                  <input
                    id="subject-name-input"
                    type="text"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="e.g., Data Structures & Algorithms (CS301)"
                    className="w-full rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="branch-input"
                    className="block text-sm font-medium text-slate-800 dark:text-zinc-200 mb-1.5"
                  >
                    University / Branch / Semester (Optional)
                  </label>
                  <input
                    id="branch-input"
                    type="text"
                    value={universityBranch}
                    onChange={(e) => setUniversityBranch(e.target.value)}
                    placeholder="e.g., JNTUH · B.Tech CSE · Semester III"
                    className="w-full rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                  />
                </div>

                {/* Summary check */}
                <div className="rounded-xl border border-slate-300/75 bg-[#e6e9f1] p-4 text-xs text-slate-600 dark:border-zinc-800 dark:bg-[#0d0d10] dark:text-zinc-300 space-y-1.5">
                  <p>
                    <span className="font-semibold">Video Language:</span> {videoLanguage}
                  </p>
                  <p>
                    <span className="font-semibold">Notes Style:</span> {explanationLanguage}
                  </p>
                  <p>
                    <span className="font-semibold">Reference PDF:</span>{' '}
                    {referenceBookName ? `${referenceBookName} (${referenceChunks.length} chunks)` : 'None attached'}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error banner */}
          {errorMsg && (
            <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm leading-relaxed">{errorMsg}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleParseSubmit(true)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Continue in Demo Mode
                    </button>
                    {needsKeyPrompt && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                      >
                        Open Settings
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-300/75 pt-5 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4) : onBackHome())}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300/80 px-3.5 py-2.5 text-xs sm:px-4 sm:text-sm font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-900 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              {step === 1 ? 'Back' : 'Previous'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                disabled={step === 1 && !canProceedStep1}
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs sm:px-5 sm:text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isParsing}
                onClick={() => handleParseSubmit(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs sm:px-6 sm:text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Parsing Syllabus...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Parse &amp; Verify Syllabus
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
