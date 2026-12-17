import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Download,
  FileText,
  Flame,
  HelpCircle,
  ListChecks,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import { getMostSearchedSyllabi } from '../data/demoData';
import { calculateCourseProgress, db, extractWatchedNotebookTopics } from '../lib/db';
import { findRelevantReferenceChunks } from '../lib/pdfExtractor';
import {
  askTopicDoubt,
  generateUnitQuiz,
  streamTopicExplanation,
} from '../services/aiService';
import {
  buildTopicSearchQuery,
  fetchTopicYouTubeVideos,
  hashVideoQuery,
} from '../services/youtubeService';
import type {
  AppSettings,
  CourseSyllabus,
  DoubtMessage,
  StudentProfile,
  TopicNode,
  TopicNote,
  TopicVideosCache,
  UnitNode,
  UnitQuizCache,
  VideoLanguage,
} from '../types/syllabus';
import { DoubtChatBox } from './DoubtChatBox';
import { MarkdownRenderer } from './MarkdownRenderer';
import { NotebookLMStudio } from './NotebookLMStudio';
import { UnitQuizModal } from './UnitQuizModal';
import { VideoPanel } from './VideoPanel';

interface StudyDashboardProps {
  course: CourseSyllabus;
  savedCourses: CourseSyllabus[];
  settings: AppSettings;
  studentProfile: StudentProfile | null;
  friendsCount: number;
  pendingRequestsCount?: number;
  quizTriggerCount: number;
  notebookLMTriggerCount?: number;
  onUpdateCourse: (updated: CourseSyllabus) => void;
  onAddSyllabus: () => void;
  onSelectCourse: (courseId: string) => void;
  onSelectRecommended: (recommendedId: string) => void;
  onVideoProgressChanged: () => void;
  onBackHome: () => void;
  onOpenObjectiveBits?: () => void;
  onOpenSettings: () => void;
  onOpenFriends: () => void;
  onToggleTheme: () => void;
  onEnableDemoMode: () => void;
  onActivityLogged: () => void;
  onActiveTopicChange: (topicTitle?: string) => void;
  onSignOut: () => void;
}

export const StudyDashboard: React.FC<StudyDashboardProps> = ({
  course,
  savedCourses,
  settings,
  studentProfile,
  friendsCount,
  pendingRequestsCount = 0,
  quizTriggerCount,
  notebookLMTriggerCount = 0,
  onUpdateCourse,
  onAddSyllabus,
  onSelectCourse,
  onSelectRecommended,
  onVideoProgressChanged,
  onBackHome,
  onOpenObjectiveBits,
  onOpenSettings,
  onOpenFriends,
  onToggleTheme,
  onEnableDemoMode,
  onActivityLogged,
  onActiveTopicChange,
  onSignOut,
}) => {
  const firstUnit = course.units[0];
  const firstTopic = firstUnit?.topics[0];

  const [selectedUnitId, setSelectedUnitId] = useState<string>(firstUnit?.id ?? '');
  const [selectedTopicId, setSelectedTopicId] = useState<string>(firstTopic?.id ?? '');
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    course.units.forEach((u, idx) => {
      map[u.id] = idx === 0;
    });
    return map;
  });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<'notes' | 'videos' | 'notebooklm'>('notes');
  const [searchQuery, setSearchQuery] = useState('');
  const [addAnotherOpen, setAddAnotherOpen] = useState(false);
  const [cachedNotesByTopic, setCachedNotesByTopic] = useState<Record<string, TopicNote>>({});

  // Active topic notes state
  const [noteMarkdown, setNoteMarkdown] = useState('');
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteNeedsKey, setNoteNeedsKey] = useState(false);
  const [matchedRefPages, setMatchedRefPages] = useState<number[]>([]);

  // Videos state
  const [videoLang, setVideoLang] = useState<VideoLanguage>(course.videoLanguage);
  const [videosCache, setVideosCache] = useState<TopicVideosCache | null>(null);
  const [videosLoading, setVideosLoading] = useState(false);
  const [videoNotice, setVideoNotice] = useState<string | undefined>();

  // Doubt chat state
  const [chatMessages, setChatMessages] = useState<DoubtMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);

  // Quiz modal state
  const [quizUnit, setQuizUnit] = useState<UnitNode | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<UnitQuizCache | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const activeTopicRequestRef = useRef<string>('');
  const activeVideoRequestRef = useRef<string>('');
  const [otherTopicVideoIds, setOtherTopicVideoIds] = useState<string[]>([]);
  const courseRef = useRef(course);
  courseRef.current = course;

  const selectedUnit = useMemo(
    () => course.units.find((u) => u.id === selectedUnitId) ?? course.units[0],
    [course.units, selectedUnitId]
  );

  const selectedTopic = useMemo(
    () => selectedUnit?.topics.find((t) => t.id === selectedTopicId) ?? selectedUnit?.topics[0],
    [selectedUnit, selectedTopicId]
  );

  const selectedUnitRef = useRef(selectedUnit);
  selectedUnitRef.current = selectedUnit;
  const selectedTopicRef = useRef(selectedTopic);
  selectedTopicRef.current = selectedTopic;

  const [watchedByTopic, setWatchedByTopic] = useState<Record<string, number>>({});
  const [deepWatchedByTopic, setDeepWatchedByTopic] = useState<Record<string, number>>({});
  const [deepChaptersWatched, setDeepChaptersWatched] = useState(0);

  const syncNotebookProgress = useCallback(async () => {
    const latestCourse = courseRef.current;
    const rows = await db.notebooklm.where('courseId').equals(latestCourse.id).toArray();
    const { watchedByTopic: deepMap, deepChaptersWatched: count } = extractWatchedNotebookTopics(
      latestCourse,
      rows
    );
    setDeepWatchedByTopic(deepMap);
    setDeepChaptersWatched(count);
  }, [course.id]);

  // Reset selected unit/topic and language when switching to another active syllabus
  useEffect(() => {
    const firstU = course.units[0];
    const firstT = firstU?.topics[0];
    setSelectedUnitId(firstU?.id ?? '');
    setSelectedTopicId(firstT?.id ?? '');
    const map: Record<string, boolean> = {};
    course.units.forEach((u, idx) => {
      map[u.id] = idx === 0;
    });
    setExpandedUnitIds(map);
    setVideoLang(course.videoLanguage);
    setAddAnotherOpen(false);
  }, [course.id]);

  // Load all cached notes, watched video counts & NotebookLM deep explainer progress for this course
  useEffect(() => {
    db.notes
      .where('courseId')
      .equals(course.id)
      .toArray()
      .then((rows) => {
        const map: Record<string, TopicNote> = {};
        for (const r of rows) {
          map[r.topicId] = r;
        }
        setCachedNotesByTopic(map);
      });

    db.videos
      .where('courseId')
      .equals(course.id)
      .toArray()
      .then((rows) => {
        const watchedMap: Record<string, number> = {};
        for (const row of rows) {
          if (row.watchedVideoIds.length > 0) {
            watchedMap[row.topicId] = Math.max(
              watchedMap[row.topicId] ?? 0,
              row.watchedVideoIds.length
            );
          }
        }
        setWatchedByTopic(watchedMap);
      });

    syncNotebookProgress();
  }, [course.id, syncNotebookProgress]);

  useEffect(() => {
    onActiveTopicChange(selectedTopic?.title);
  }, [selectedTopic?.title, onActiveTopicChange]);

  // Overall 0-100% progress combining both topics completed (50%) & videos/deep chapters watched (50%)
  const courseProgress = useMemo(
    () =>
      calculateCourseProgress(
        course,
        watchedByTopic,
        deepWatchedByTopic,
        deepChaptersWatched
      ),
    [course, watchedByTopic, deepWatchedByTopic, deepChaptersWatched]
  );

  const otherSavedCourses = useMemo(
    () => savedCourses.filter((c) => c.id !== course.id),
    [savedCourses, course.id]
  );

  const recommendedExtras = useMemo(() => {
    const existingNames = new Set(savedCourses.map((c) => c.subjectName.toLowerCase()));
    return getMostSearchedSyllabi(savedCourses)
      .filter((item) => !item.id.startsWith('student-') && !existingNames.has(`${item.subjectName} (${item.courseCode})`.toLowerCase()))
      .slice(0, 3);
  }, [savedCourses]);

  // Search filtering across units, topics, subtopics, and cached notes
  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return course.units;

    return course.units
      .map((unit) => {
        const unitMatch = unit.title.toLowerCase().includes(q);
        const matchingTopics = unit.topics.filter((topic) => {
          if (unitMatch) return true;
          if (topic.title.toLowerCase().includes(q)) return true;
          if (topic.subtopics.some((s) => s.toLowerCase().includes(q))) return true;
          const noteText = cachedNotesByTopic[topic.id]?.markdown.toLowerCase() ?? '';
          return noteText.includes(q);
        });
        return { ...unit, topics: matchingTopics };
      })
      .filter((u) => u.topics.length > 0);
  }, [course.units, searchQuery, cachedNotesByTopic]);

  const loadOrGenerateTopicNote = useCallback(
    async (unit: UnitNode, topic: TopicNode, forceRegenerate = false) => {
      const requestKey = `${course.id}::${topic.id}`;
      activeTopicRequestRef.current = requestKey;

      const matchedChunks = findRelevantReferenceChunks(
        course.referenceChunks,
        topic.title,
        topic.subtopics,
        4
      );
      setMatchedRefPages(Array.from(new Set(matchedChunks.map((c) => c.pageNumber))));

      setNoteError(null);
      setNoteNeedsKey(false);

      if (!forceRegenerate) {
        const existing = await db.notes.get(requestKey);
        if (existing && existing.markdown.trim().length > 0) {
          if (activeTopicRequestRef.current === requestKey) {
            setNoteMarkdown(existing.markdown);
            setNoteLoading(false);
          }
          return;
        }
      }

      setNoteMarkdown('');
      setNoteLoading(true);

      try {
        const finalMarkdown = await streamTopicExplanation({
          course,
          unit,
          topic,
          referenceChunks: matchedChunks,
          geminiApiKey: settings.geminiApiKey,
          demoMode: settings.demoMode || Boolean(course.isDemo && !settings.geminiApiKey),
          onChunk: (acc) => {
            if (activeTopicRequestRef.current === requestKey) {
              setNoteMarkdown(acc);
            }
          },
        });

        const noteRecord: TopicNote = {
          id: requestKey,
          courseId: course.id,
          topicId: topic.id,
          markdown: finalMarkdown,
          generatedAt: Date.now(),
          hasReferenceCitations: matchedChunks.length > 0,
        };
        await db.notes.put(noteRecord);
        setCachedNotesByTopic((prev) => ({ ...prev, [topic.id]: noteRecord }));
      } catch (err) {
        if (activeTopicRequestRef.current === requestKey) {
          const msg = err instanceof Error ? err.message : 'Failed to generate notes.';
          if (msg === 'MISSING_API_KEY') {
            setNoteNeedsKey(true);
            setNoteError(
              'No Gemini API key is configured. Add a key in Settings or switch to Demo Mode to view notes.'
            );
          } else {
            setNoteError(msg);
          }
        }
      } finally {
        if (activeTopicRequestRef.current === requestKey) {
          setNoteLoading(false);
        }
      }
    },
    [course, settings.demoMode, settings.geminiApiKey]
  );

  const loadOrFetchVideos = useCallback(
    async (unit: UnitNode, topic: TopicNode, lang: VideoLanguage, forceRefresh = false) => {
      const searchQuery = buildTopicSearchQuery(
        topic.title,
        topic.subtopics,
        course.subjectName,
        lang
      );
      const cacheKey = `${course.id}::${unit.id}::${topic.id}::${lang}::${hashVideoQuery(searchQuery)}`;
      const legacyKey = `${course.id}::${topic.id}::${lang}`;
      const requestKey = `${cacheKey}::${forceRefresh ? Date.now() : 'cached'}`;
      activeVideoRequestRef.current = requestKey;
      setVideoNotice(undefined);

      // Collect video IDs already assigned to other topics in this course for deduplication
      const allCourseVideoRows = await db.videos.where('courseId').equals(course.id).toArray();
      const excludeSet = new Set<string>();
      for (const row of allCourseVideoRows) {
        if (row.topicId !== topic.id) {
          for (const v of row.videos) {
            excludeSet.add(v.id);
          }
        }
      }
      const excludeList = Array.from(excludeSet);
      if (activeVideoRequestRef.current === requestKey) {
        setOtherTopicVideoIds(excludeList);
      }

      if (!forceRefresh) {
        const cached = await db.videos.get(cacheKey);
        if (cached && cached.videos.length > 0) {
          if (activeVideoRequestRef.current !== requestKey) return;
          setVideosCache(cached);
          setVideosLoading(false);
          if (cached.quotaExceeded) {
            setVideoNotice('YouTube API daily quota exceeded. Showing topic-matched fallback guides.');
          }
          return;
        }
      }

      if (activeVideoRequestRef.current !== requestKey) return;
      setVideosLoading(true);
      const existingNew = await db.videos.get(cacheKey);
      const existingLegacy = existingNew ? undefined : await db.videos.get(legacyKey);
      const existingWatched =
        existingNew?.watchedVideoIds ?? existingLegacy?.watchedVideoIds ?? [];

      const result = await fetchTopicYouTubeVideos({
        topicId: topic.id,
        unitId: unit.id,
        topicTitle: topic.title,
        subtopics: topic.subtopics,
        subjectName: course.subjectName,
        language: lang,
        youtubeApiKey: settings.youtubeApiKey,
        demoMode: settings.demoMode,
        excludeVideoIds: excludeList,
      });

      if (activeVideoRequestRef.current !== requestKey) return;

      const nextCache: TopicVideosCache = {
        id: cacheKey,
        courseId: course.id,
        unitId: unit.id,
        topicId: topic.id,
        language: lang,
        searchQuery: result.searchQuery,
        videos: result.videos,
        watchedVideoIds: existingWatched,
        fetchedAt: Date.now(),
        quotaExceeded: result.quotaExceeded,
      };
      await db.videos.put(nextCache);
      if (activeVideoRequestRef.current !== requestKey) return;
      setVideosCache(nextCache);
      setVideoNotice(result.notice);
      setVideosLoading(false);
    },
    [course.id, course.subjectName, settings.demoMode, settings.youtubeApiKey]
  );

  const loadTopicChat = useCallback(
    async (topicId: string) => {
      const chatKey = `${course.id}::${topicId}`;
      const cached = await db.chats.get(chatKey);
      setChatMessages(cached?.messages ?? []);
    },
    [course.id]
  );

  // Trigger lazy note, video, and chat load whenever selected topic/course ID or language/keys change
  useEffect(() => {
    const unit = selectedUnitRef.current;
    const topic = selectedTopicRef.current;
    if (!unit || !topic) return;
    loadOrGenerateTopicNote(unit, topic, false);
    loadOrFetchVideos(unit, topic, videoLang, false);
    loadTopicChat(topic.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    course.id,
    selectedUnit?.id,
    selectedTopic?.id,
    videoLang,
    settings.demoMode,
    settings.geminiApiKey,
    settings.youtubeApiKey,
  ]);

  const handleSelectTopic = (unit: UnitNode, topic: TopicNode) => {
    setSelectedUnitId(unit.id);
    setSelectedTopicId(topic.id);
    setExpandedUnitIds((prev) => ({ ...prev, [unit.id]: true }));
    if (workspaceTab === 'notebooklm') {
      setWorkspaceTab('notes');
    }
    setMobileDrawerOpen(false);
  };

  const toggleTopicCompletion = (unitId: string, topicId: string) => {
    const updated: CourseSyllabus = {
      ...course,
      updatedAt: Date.now(),
      units: course.units.map((u) =>
        u.id === unitId
          ? {
              ...u,
              topics: u.topics.map((t) =>
                t.id === topicId ? { ...t, completed: !t.completed } : t
              ),
            }
          : u
      ),
    };
    onUpdateCourse(updated);
    onActivityLogged();
  };

  const handleToggleVideoWatched = async (videoId: string) => {
    if (!videosCache) return;
    const exists = videosCache.watchedVideoIds.includes(videoId);
    const nextWatched = exists
      ? videosCache.watchedVideoIds.filter((id) => id !== videoId)
      : [...videosCache.watchedVideoIds, videoId];
    const updated: TopicVideosCache = {
      ...videosCache,
      watchedVideoIds: nextWatched,
    };
    setVideosCache(updated);
    setWatchedByTopic((prev) => ({
      ...prev,
      [videosCache.topicId]: nextWatched.length,
    }));
    await db.videos.put(updated);
    onVideoProgressChanged();
    if (!exists) {
      onActivityLogged();
    }
  };

  const handleSendDoubt = async (question: string) => {
    if (!selectedUnit || !selectedTopic) return;

    const userMsg: DoubtMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: Date.now(),
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatSending(true);

    try {
      const matchedChunks = findRelevantReferenceChunks(
        course.referenceChunks,
        selectedTopic.title,
        selectedTopic.subtopics,
        3
      );

      const answer = await askTopicDoubt({
        course,
        unit: selectedUnit,
        topic: selectedTopic,
        question,
        history: chatMessages,
        referenceChunks: matchedChunks,
        geminiApiKey: settings.geminiApiKey,
        demoMode: settings.demoMode || Boolean(course.isDemo && !settings.geminiApiKey),
      });

      const assistantMsg: DoubtMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: answer,
        timestamp: Date.now(),
      };

      const finalMessages = [...nextHistory, assistantMsg];
      setChatMessages(finalMessages);
      await db.chats.put({
        id: `${course.id}::${selectedTopic.id}`,
        courseId: course.id,
        topicId: selectedTopic.id,
        messages: finalMessages,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to answer doubt.';
      const errReply: DoubtMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        content:
          msg === 'MISSING_API_KEY'
            ? 'Please configure a Gemini API key in Settings or enable Demo Mode to chat with the topic tutor.'
            : `Error: ${msg}`,
        timestamp: Date.now(),
      };
      setChatMessages([...nextHistory, errReply]);
    } finally {
      setChatSending(false);
    }
  };

  const handleOpenQuiz = useCallback(
    async (unit: UnitNode, forceRegenerate = false) => {
      setQuizUnit(unit);
      setQuizError(null);
      const quizKey = `${course.id}::${unit.id}`;

      if (!forceRegenerate) {
        const cached = await db.quizzes.get(quizKey);
        if (cached) {
          setActiveQuiz(cached);
          setQuizLoading(false);
          return;
        }
      }

      setQuizLoading(true);
      try {
        const questions = await generateUnitQuiz({
          course,
          unit,
          geminiApiKey: settings.geminiApiKey,
          demoMode: settings.demoMode || Boolean(course.isDemo && !settings.geminiApiKey),
        });
        const newQuiz: UnitQuizCache = {
          id: quizKey,
          courseId: course.id,
          unitId: unit.id,
          questions,
          selectedAnswers: {},
          submitted: false,
          generatedAt: Date.now(),
        };
        await db.quizzes.put(newQuiz);
        setActiveQuiz(newQuiz);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not generate quiz.';
        setQuizError(
          msg === 'MISSING_API_KEY'
            ? 'Please add a Gemini API key in Settings or enable Demo Mode to generate unit quizzes.'
            : msg
        );
      } finally {
        setQuizLoading(false);
      }
    },
    [course, settings.demoMode, settings.geminiApiKey]
  );

  useEffect(() => {
    if (quizTriggerCount > 0 && selectedUnit) {
      handleOpenQuiz(selectedUnit, false);
    }
  }, [quizTriggerCount, selectedUnit, handleOpenQuiz]);

  useEffect(() => {
    if (notebookLMTriggerCount > 0) {
      setWorkspaceTab('notebooklm');
    }
  }, [notebookLMTriggerCount]);

  const handleExportMarkdown = () => {
    if (!selectedTopic || !noteMarkdown) return;
    const header = `# ${selectedTopic.title}\nCourse: ${course.subjectName}\nUnit: ${selectedUnit?.title ?? ''}\n\n`;
    const blob = new Blob([header + noteMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedTopic.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sidebarTreeContent = (
    <div className="flex h-full flex-col">
      {/* Search Box */}
      <div className="p-3 border-b border-slate-300/75 dark:border-zinc-800/90">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search units, topics, notes..."
            className="w-full rounded-lg border border-slate-300/80 bg-[#e8ebf2] py-2 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Collapsible Units & Topics */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {filteredUnits.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
            No matching topics found.
          </p>
        ) : (
          filteredUnits.map((unit) => {
            const isExpanded = searchQuery.trim() ? true : Boolean(expandedUnitIds[unit.id]);
            const unitDone = unit.topics.filter((t) => t.completed).length;
            const unitPct =
              unit.topics.length > 0 ? Math.round((unitDone / unit.topics.length) * 100) : 0;

            return (
              <div
                key={unit.id}
                className="rounded-xl border border-slate-300/75 bg-[#f5f6f9] dark:border-zinc-800 dark:bg-[#111115]/90"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedUnitIds((prev) => ({ ...prev, [unit.id]: !isExpanded }))
                  }
                  className="flex w-full items-start justify-between gap-2 p-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                      {unit.title}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#dfe4ed] dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500 transition-all"
                          style={{ width: `${unitPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                        {unitDone}/{unit.topics.length}
                      </span>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-300/55 px-2 py-2 space-y-1 dark:border-slate-800">
                    {unit.topics.map((topic) => {
                      const isActive = selectedTopic?.id === topic.id;
                      const isCached = Boolean(cachedNotesByTopic[topic.id]);
                      return (
                        <div
                          key={topic.id}
                          className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'text-slate-700 hover:bg-[#e5e8f0] dark:text-slate-300 dark:hover:bg-slate-900'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleTopicCompletion(unit.id, topic.id)}
                            aria-label={`Mark ${topic.title} as ${
                              topic.completed ? 'incomplete' : 'complete'
                            }`}
                            className="shrink-0 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
                          >
                            {topic.completed ? (
                              <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectTopic(unit, topic)}
                            className="flex-1 truncate text-left text-xs font-medium cursor-pointer"
                            title={topic.title}
                          >
                            {topic.title}
                          </button>

                          {isCached && (
                            <FileText
                              aria-label="Notes cached offline"
                              className="h-3 w-3 shrink-0 text-indigo-400"
                            />
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleOpenQuiz(unit)}
                      className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/50 py-1.5 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-900/60 cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Unit MCQ Quiz
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Syllabus + Extra Option Directly Below Add */}
      <div className="border-t border-slate-300/75 p-3 space-y-2 bg-[#f5f6f9]/85 dark:border-zinc-800/90 dark:bg-[#09090b]/80">
        <button
          type="button"
          onClick={() => {
            setMobileDrawerOpen(false);
            onAddSyllabus();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Syllabus
        </button>

        {/* Additional option directly below Add */}
        <button
          type="button"
          onClick={() => setAddAnotherOpen((prev) => !prev)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300/80 bg-[#e8ebf2] px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 dark:hover:border-indigo-500/60 cursor-pointer"
        >
          <TrendingUp className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
          Add Another Syllabus / Module
        </button>

        <AnimatePresence>
          {addAnotherOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-1 space-y-2 rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-2.5 text-xs dark:border-zinc-800 dark:bg-[#111115]">
                {otherSavedCourses.length > 0 && (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Switch Active Module
                    </p>
                    <div className="space-y-1">
                      {otherSavedCourses.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setAddAnotherOpen(false);
                            setMobileDrawerOpen(false);
                            onSelectCourse(c.id);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-950/60 cursor-pointer"
                        >
                          <span className="truncate">{c.subjectName}</span>
                          <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {recommendedExtras.length > 0 && (
                  <div>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Most Searched by Students
                    </p>
                    <div className="space-y-1">
                      {recommendedExtras.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => {
                            setAddAnotherOpen(false);
                            setMobileDrawerOpen(false);
                            onSelectRecommended(rec.id);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/60 cursor-pointer"
                        >
                          <span className="truncate">{rec.subjectName}</span>
                          <Plus className="h-3 w-3 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAddAnotherOpen(false);
                    setMobileDrawerOpen(false);
                    onAddSyllabus();
                  }}
                  className="flex w-full items-center justify-center gap-1 rounded-lg bg-slate-100 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Paste / Upload Custom Syllabus
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <div className="print-flow flex h-screen w-full max-w-full flex-col overflow-x-hidden overflow-y-hidden bg-[#eaedf2] text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100">
      {/* Top Workspace Header */}
      <header className="no-print z-20 flex shrink-0 items-center justify-between gap-2 sm:gap-4 border-b border-slate-300/75 bg-[#f5f6f9] px-3 py-3 sm:px-4 dark:border-zinc-800/90 dark:bg-[#0d0d10]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open syllabus menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300/80 text-slate-600 lg:hidden dark:border-zinc-800 dark:text-zinc-300 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Courses</span>
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {course.subjectName}
            </h1>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {studentProfile && (
                <>
                  <span>Hi, {studentProfile.nickname || studentProfile.name}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{course.universityBranch || 'University Syllabus'}</span>
            </div>
          </div>
        </div>

        {/* Streak, Friends & Utility Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {studentProfile && (
            <button
              type="button"
              onClick={onOpenFriends}
              title="View daily study streak & friends"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300 tabular-nums whitespace-nowrap cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5" />
              {studentProfile.currentStreak}d
            </button>
          )}

          {onOpenObjectiveBits && (
            <button
              type="button"
              onClick={onOpenObjectiveBits}
              title="Switch to Objective Bits Preparation"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 dark:border-teal-500/35 dark:text-teal-300 whitespace-nowrap cursor-pointer"
            >
              <ListChecks className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Objective Bits
            </button>
          )}

          <button
            type="button"
            onClick={onOpenFriends}
            title="Friends & Progress"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap tabular-nums cursor-pointer"
          >
            <Users className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Friends ({friendsCount})</span>
            {pendingRequestsCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!noteMarkdown}
            title="Download topic notes (.md)"
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={!noteMarkdown}
            title="Print notes / Save as PDF"
            className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/80 text-slate-600 hover:bg-[#e5e8f0] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/80 text-slate-600 hover:bg-[#e5e8f0] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out or switch account"
            title="Sign Out / Switch Account"
            className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-300/80 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-900 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Top Syllabus Module & Live 0-100% Progress Bar */}
      <div className="no-print border-b border-slate-300/75 bg-[#f5f6f9]/95 px-4 py-3 sm:px-6 dark:border-zinc-800/90 dark:bg-[#111115]/95">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Syllabus Module: {course.subjectName}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
              {courseProgress.completedTopics}/{courseProgress.totalTopics} topics studied
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
              {courseProgress.topicsWithWatchedVideo}/{courseProgress.totalTopics} videos watched
            </span>
          </div>

          <div className="flex items-center gap-3 sm:w-80">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#d9dfe9] dark:bg-zinc-800">
              <motion.div
                initial={false}
                animate={{ width: `${courseProgress.progressPct}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400"
              />
            </div>
            <span className="w-11 text-right font-mono text-xs font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {courseProgress.progressPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Unified Workspace Mode Switcher (Notes | YouTube Videos | NotebookLM) */}
      <div className="no-print border-b border-slate-300/75 bg-[#f5f6f9] px-3 py-2 sm:px-6 dark:border-zinc-800 dark:bg-[#0d0d10]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="grid w-full max-w-xl grid-cols-3 gap-1 rounded-xl bg-[#e2e6ee] p-1 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setWorkspaceTab('notes')}
              className={`flex min-w-0 items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceTab === 'notes'
                  ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Notes</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceTab('videos')}
              className={`flex min-w-0 items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceTab === 'videos'
                  ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Youtube className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Videos ({videosCache?.videos.length ?? 0})</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceTab('notebooklm')}
              className={`flex min-w-0 items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                workspaceTab === 'notebooklm'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-indigo-700 hover:bg-indigo-50/70 dark:text-indigo-300 dark:hover:bg-indigo-950/50'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">NotebookLM</span>
            </button>
          </div>

          <span className="hidden md:inline font-mono text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
            {workspaceTab === 'notebooklm'
              ? 'Deep Video Explainer · PDF Pack · PPT Deck'
              : workspaceTab === 'videos'
              ? `${videoLang} Lecture Discovery`
              : 'AI Notes + Side-by-Side Lectures'}
          </span>
        </div>
      </div>

      {/* Main 3-Panel / NotebookLM Workspace */}
      <div className="print-flow relative flex flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="light-workspace-spotlight pointer-events-none absolute inset-0 z-0 opacity-100 transition-opacity duration-300 dark:opacity-0"
        />

        {/* Left Sidebar (Desktop) */}
        <aside className="no-print relative z-10 hidden w-72 shrink-0 border-r border-slate-300/75 bg-[#e6e9f1]/85 lg:block dark:border-zinc-800/90 dark:bg-[#0d0d10]">
          {sidebarTreeContent}
        </aside>

        {/* Mobile Sidebar Drawer */}
        <AnimatePresence>
          {mobileDrawerOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileDrawerOpen(false)}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              />
              <motion.aside
                initial={{ x: -300 }}
                animate={{ x: 0 }}
                exit={{ x: -300 }}
                transition={{ duration: 0.2 }}
                className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-[#f5f6f9] shadow-xl dark:bg-[#0d0d10]"
              >
                <div className="flex items-center justify-between border-b border-slate-300/75 px-4 py-3 dark:border-zinc-800">
                  <span className="font-display text-sm font-bold">Syllabus Outline</span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="rounded-lg p-1 text-slate-500 hover:bg-[#e5e8f0] dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">{sidebarTreeContent}</div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Center Panel: NotebookLM Studio OR Notes + Doubt Panel */}
        <main
          className={`print-flow relative z-10 min-w-0 flex-1 overflow-y-auto px-4 py-5 pb-24 sm:px-8 sm:pb-10 lg:px-10 ${
            workspaceTab === 'notebooklm'
              ? 'block'
              : workspaceTab === 'notes'
              ? 'block'
              : 'hidden'
          }`}
        >
          {workspaceTab === 'notebooklm' ? (
            <NotebookLMStudio
              course={course}
              settings={settings}
              onOpenSettings={onOpenSettings}
              onEnableDemoMode={onEnableDemoMode}
              onDeepVideoProgressChanged={() => {
                syncNotebookProgress();
                onVideoProgressChanged();
              }}
              onActivityLogged={onActivityLogged}
            />
          ) : selectedTopic && selectedUnit ? (
            <div className="mx-auto max-w-3xl pb-12">
              {/* Topic Header */}
              <div className="pb-6 border-b border-slate-300/75 dark:border-slate-800">
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {selectedUnit.title}
                </p>
                <div className="mt-1.5 flex flex-wrap items-start justify-between gap-4">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    {selectedTopic.title}
                  </h2>

                  <div className="no-print flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTopicCompletion(selectedUnit.id, selectedTopic.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        selectedTopic.completed
                          ? 'bg-teal-600 text-white hover:bg-teal-700'
                          : 'border border-slate-300/80 bg-[#f5f6f9] text-slate-700 hover:bg-[#e5e8f0] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {selectedTopic.completed ? 'Completed' : 'Mark Complete'}
                    </button>

                    <button
                      type="button"
                      disabled={noteLoading}
                      onClick={() => loadOrGenerateTopicNote(selectedUnit, selectedTopic, true)}
                      title="Regenerate AI explanation"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-[#e5e8f0] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${noteLoading ? 'animate-spin' : ''}`} />
                      Regenerate
                    </button>
                  </div>
                </div>

                {selectedTopic.subtopics.length > 0 && (
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                    Subtopics: {selectedTopic.subtopics.join(' · ')}
                  </p>
                )}

                {matchedRefPages.length > 0 && (
                  <div className="mt-3 flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      Grounded in {course.referenceBookName} (Pages {matchedRefPages.join(', ')})
                    </span>
                  </div>
                )}
              </div>

              {/* Notes Body */}
              <div className="mt-6">
                {noteError ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">Unable to generate study notes</p>
                        <p className="mt-1 text-xs leading-relaxed">{noteError}</p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={onEnableDemoMode}
                            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                          >
                            Continue in Demo Mode
                          </button>
                          {noteNeedsKey && (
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
                            onClick={() => loadOrGenerateTopicNote(selectedUnit, selectedTopic, true)}
                            className="rounded-lg border border-amber-400 px-3.5 py-2 text-xs font-semibold hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40 cursor-pointer"
                          >
                            Try Again
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : noteLoading && !noteMarkdown ? (
                  <div className="space-y-4 py-8">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-indigo-600 dark:text-indigo-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Writing structured study notes for {selectedTopic.title}...</span>
                    </div>
                    <div className="space-y-3 animate-pulse">
                      <div className="h-5 w-1/3 rounded bg-[#dfe4ed] dark:bg-slate-800" />
                      <div className="h-4 w-full rounded bg-[#e5e8f0] dark:bg-slate-800/70" />
                      <div className="h-4 w-5/6 rounded bg-[#e5e8f0] dark:bg-slate-800/70" />
                      <div className="h-28 w-full rounded-xl bg-[#e5e8f0] dark:bg-slate-800/60" />
                    </div>
                  </div>
                ) : (
                  <div>
                    {noteLoading && (
                      <div className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                        <span>Streaming remaining sections...</span>
                      </div>
                    )}
                    <MarkdownRenderer content={noteMarkdown} theme={settings.theme} />
                  </div>
                )}
              </div>

              {/* Scoped Doubt Chat */}
              <div className="no-print">
                <DoubtChatBox
                  topicTitle={selectedTopic.title}
                  messages={chatMessages}
                  isSending={chatSending}
                  theme={settings.theme}
                  onSend={handleSendDoubt}
                />
              </div>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              Select a topic from the sidebar to begin studying.
            </div>
          )}
        </main>

        {/* Right Video Lectures Panel */}
        {workspaceTab !== 'notebooklm' && (
          <aside
            className={`no-print relative z-10 shrink-0 border-l border-slate-300/75 bg-[#e6e9f1]/85 dark:border-zinc-800/90 dark:bg-[#0d0d10] ${
              workspaceTab === 'videos'
                ? 'block w-full flex-1'
                : 'hidden lg:block lg:w-80 xl:w-96'
            }`}
          >
          {selectedTopic && (
            <VideoPanel
              topicId={selectedTopic.id}
              unitId={selectedUnit?.id}
              topicTitle={selectedTopic.title}
              subtopics={selectedTopic.subtopics}
              subjectName={course.subjectName}
              language={videoLang}
              videos={videosCache?.videos ?? []}
              watchedIds={videosCache?.watchedVideoIds ?? []}
              loading={videosLoading}
              notice={videoNotice}
              quotaExceeded={videosCache?.quotaExceeded}
              youtubeApiKey={settings.youtubeApiKey}
              demoMode={settings.demoMode}
              excludeVideoIds={otherTopicVideoIds}
              onChangeLanguage={(lang) => setVideoLang(lang)}
              onRefresh={() =>
                selectedUnit && loadOrFetchVideos(selectedUnit, selectedTopic, videoLang, true)
              }
              onToggleWatched={handleToggleVideoWatched}
            />
          )}
        </aside>
        )}
      </div>

      {/* Unit Quiz Modal */}
      <UnitQuizModal
        isOpen={Boolean(quizUnit)}
        unitTitle={quizUnit?.title ?? ''}
        quiz={activeQuiz}
        loading={quizLoading}
        error={quizError}
        onClose={() => setQuizUnit(null)}
        onSelectAnswer={async (questionId, optionIndex) => {
          if (!activeQuiz) return;
          const next: UnitQuizCache = {
            ...activeQuiz,
            selectedAnswers: { ...activeQuiz.selectedAnswers, [questionId]: optionIndex },
          };
          setActiveQuiz(next);
          await db.quizzes.put(next);
        }}
        onSubmitQuiz={async () => {
          if (!activeQuiz) return;
          const next: UnitQuizCache = { ...activeQuiz, submitted: true };
          setActiveQuiz(next);
          await db.quizzes.put(next);
        }}
        onResetQuiz={async () => {
          if (!activeQuiz) return;
          const next: UnitQuizCache = {
            ...activeQuiz,
            selectedAnswers: {},
            submitted: false,
          };
          setActiveQuiz(next);
          await db.quizzes.put(next);
        }}
        onRegenerateQuiz={() => quizUnit && handleOpenQuiz(quizUnit, true)}
        onContinueDemoMode={() => {
          onEnableDemoMode();
          if (quizUnit) {
            void handleOpenQuiz(quizUnit, true);
          }
        }}
      />
    </div>
  );
};
