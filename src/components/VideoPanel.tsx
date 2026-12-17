import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Languages,
  Play,
  RefreshCw,
  Sparkles,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import { fetchRelatedVideosForSelection } from '../services/youtubeService';
import type { VideoLanguage, YouTubeVideo } from '../types/syllabus';

interface VideoPanelProps {
  topicId: string;
  unitId?: string;
  topicTitle: string;
  subtopics: string[];
  subjectName: string;
  language: VideoLanguage;
  videos: YouTubeVideo[];
  watchedIds: string[];
  loading: boolean;
  notice?: string;
  quotaExceeded?: boolean;
  youtubeApiKey?: string;
  demoMode: boolean;
  excludeVideoIds?: string[];
  onChangeLanguage: (lang: VideoLanguage) => void;
  onRefresh: () => void;
  onToggleWatched: (videoId: string) => void;
}

const LANGUAGES: VideoLanguage[] = [
  'English',
  'Telugu',
  'Hindi',
  'Tamil',
  'Kannada',
  'Malayalam',
];

export const VideoPanel: React.FC<VideoPanelProps> = ({
  topicId,
  unitId,
  topicTitle,
  subtopics,
  subjectName,
  language,
  videos,
  watchedIds,
  loading,
  notice,
  quotaExceeded,
  youtubeApiKey,
  demoMode,
  excludeVideoIds = [],
  onChangeLanguage,
  onRefresh,
  onToggleWatched,
}) => {
  const [activeVideo, setActiveVideo] = useState<YouTubeVideo | null>(null);
  const [relatedVideos, setRelatedVideos] = useState<YouTubeVideo[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const relatedReqRef = useRef<string>('');

  // Clear active modal & related videos whenever the active topic or language changes
  useEffect(() => {
    relatedReqRef.current = '';
    setActiveVideo(null);
    setRelatedVideos([]);
    setRelatedLoading(false);
  }, [topicId, unitId, language]);

  const handleSelectVideo = async (video: YouTubeVideo) => {
    setActiveVideo(video);
    const reqKey = `${topicId}::${language}::${video.id}::${Date.now()}`;
    relatedReqRef.current = reqKey;
    setRelatedLoading(true);
    setRelatedVideos([]);

    try {
      const related = await fetchRelatedVideosForSelection({
        topicTitle,
        subtopics,
        subjectName,
        language,
        selectedVideo: video,
        existingTopicVideos: videos,
        excludeVideoIds,
        youtubeApiKey,
        demoMode,
      });
      if (relatedReqRef.current !== reqKey) return;
      setRelatedVideos(related);
    } finally {
      if (relatedReqRef.current === reqKey) {
        setRelatedLoading(false);
      }
    }
  };

  const handleClosePlayer = () => {
    relatedReqRef.current = '';
    setActiveVideo(null);
    setRelatedVideos([]);
    setRelatedLoading(false);
  };

  const buildYoutubeUrl = (video: YouTubeVideo) => {
    if (!video.isDemoFallback) {
      return `https://www.youtube.com/watch?v=${video.id}`;
    }
    const q = encodeURIComponent(
      video.searchQuery || `${topicTitle} ${video.matchedKeyword || ''} ${subjectName} in ${language}`
    );
    return `https://www.youtube.com/results?search_query=${q}`;
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-slate-300/75 px-4 py-3 dark:border-zinc-800/90">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Youtube className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
            <h2 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
              Video Lectures
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex items-center">
              <Languages className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-slate-400" />
              <select
                value={language}
                aria-label="Video language"
                onChange={(e) => onChangeLanguage(e.target.value as VideoLanguage)}
                className="rounded-lg border border-slate-300/80 bg-[#f5f6f9] py-1 pl-7 pr-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-200 cursor-pointer"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh topic video results"
              aria-label="Refresh video results"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300/80 text-slate-500 transition-colors hover:bg-[#dfe4ed] hover:text-slate-900 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <p
          className="mt-1 truncate text-[11px] text-slate-500 dark:text-zinc-400"
          title={topicTitle}
        >
          Topic: {topicTitle}
        </p>
      </div>

      {/* Notice / Quota alert */}
      {notice && (
        <div
          className={`mx-4 mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${
            quotaExceeded
              ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
              : 'border-slate-300/75 bg-[#f5f6f9]/85 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300'
          }`}
        >
          {quotaExceeded ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <Video className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          )}
          <span className="leading-relaxed">{notice}</span>
        </div>
      )}

      {/* Horizontal Scrollable Cards + Vertical Stack */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="aspect-video w-full rounded-lg bg-[#dfe4ed] dark:bg-slate-800" />
                <div className="mt-3 h-3.5 w-4/5 rounded bg-[#dfe4ed] dark:bg-slate-800" />
                <div className="mt-2 h-3 w-1/2 rounded bg-[#e5e8f0] dark:bg-slate-800/60" />
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No lectures loaded for this topic yet. Click refresh to search.
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2 lg:flex-col lg:overflow-x-visible lg:pb-0">
            {videos.map((video) => {
              const isWatched = watchedIds.includes(video.id);
              const isSelected = activeVideo?.id === video.id;
              return (
                <div
                  key={video.id}
                  className={`group w-64 shrink-0 overflow-hidden rounded-xl border transition-colors lg:w-full ${
                    isSelected
                      ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-500/70 dark:bg-indigo-950/30'
                      : isWatched
                      ? 'border-teal-300 bg-teal-50/40 dark:border-teal-900 dark:bg-teal-950/20'
                      : 'border-slate-300/75 bg-[#f5f6f9] hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-indigo-500/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVideo(video)}
                    className="relative block aspect-video w-full overflow-hidden bg-slate-900 text-left cursor-pointer"
                  >
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-lg">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute right-2 bottom-2 rounded bg-slate-950/85 px-1.5 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
                      {video.duration}
                    </span>
                    {isWatched && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        <CheckCircle2 className="h-3 w-3" />
                        Watched
                      </span>
                    )}
                  </button>

                  <div className="p-3">
                    <button
                      type="button"
                      onClick={() => handleSelectVideo(video)}
                      className="line-clamp-2 text-left text-xs font-semibold leading-snug text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      {video.title}
                    </button>

                    {(video.matchedKeyword || video.focusAngle) && (
                      <p className="mt-1.5 truncate text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                        {video.matchedKeyword ? `Matches: ${video.matchedKeyword}` : ''}
                        {video.matchedKeyword && video.focusAngle ? ' · ' : ''}
                        {video.focusAngle ?? ''}
                      </p>
                    )}

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">{video.channelTitle}</span>
                      <span className="shrink-0 tabular-nums">{video.viewCount}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Player Modal + Dynamic Context-Aware Related Videos */}
      <AnimatePresence>
        {activeVideo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClosePlayer}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9] shadow-2xl dark:border-zinc-800 dark:bg-[#111115]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-4 border-b border-slate-300/75 px-5 py-3.5 dark:border-zinc-800">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                    {activeVideo.title}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {activeVideo.channelTitle} · {activeVideo.duration} · {activeVideo.language}
                    {activeVideo.matchedKeyword ? ` · Matches: ${activeVideo.matchedKeyword}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleClosePlayer}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-[#e8ebf2] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#dfe4ed] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Topic Lectures
                  </button>
                  <button
                    type="button"
                    onClick={handleClosePlayer}
                    aria-label="Close video player"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-[#e5e8f0] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Body: Left Player + Right Related Videos for This Topic */}
              <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
                {/* Left Column: Video Embed / Curated Guide + Actions */}
                <div className="flex flex-col lg:col-span-7 border-b border-slate-300/75 lg:border-b-0 lg:border-r dark:border-zinc-800">
                  <div className="aspect-video w-full bg-slate-950">
                    {!activeVideo.isDemoFallback ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}?autoplay=1`}
                        title={activeVideo.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full border-0"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 text-center text-white sm:p-8">
                        <Youtube className="h-11 w-11 text-teal-400" />
                        <p className="mt-3 font-display text-lg font-semibold sm:text-xl">
                          Curated Lecture Guide ({activeVideo.language})
                        </p>
                        <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
                          Demo Mode is active. Click below to open matching {activeVideo.language} lectures for <strong>{topicTitle}</strong>
                          {activeVideo.matchedKeyword ? ` (${activeVideo.matchedKeyword})` : ''}, or add your YouTube Data API v3 key in Settings for inline embeds.
                        </p>
                        <a
                          href={buildYoutubeUrl(activeVideo)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-500"
                        >
                          <ExternalLink className="h-4 w-4" />
                          Open Lecture Results on YouTube
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#e8ebf2] px-5 py-3.5 dark:bg-[#09090b]">
                    <button
                      type="button"
                      onClick={() => onToggleWatched(activeVideo.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        watchedIds.includes(activeVideo.id)
                          ? 'bg-teal-600 text-white hover:bg-teal-700'
                          : 'border border-slate-300/80 bg-[#f5f6f9] text-slate-700 hover:bg-[#dfe4ed] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {watchedIds.includes(activeVideo.id) ? 'Watched' : 'Mark as Watched'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClosePlayer}
                        className="sm:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        All Lectures
                      </button>
                      <a
                        href={buildYoutubeUrl(activeVideo)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300/80 bg-[#f5f6f9] px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-[#dfe4ed] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Watch on YouTube
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right Column: Dynamic Related Videos for This Topic */}
                <div className="flex flex-col bg-[#e6e9f1]/75 p-4 lg:col-span-5 dark:bg-[#0d0d10]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Related Videos for This Topic</span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                        Tailored to {topicTitle} &amp; selected lecture
                      </p>
                    </div>
                  </div>

                  {relatedLoading ? (
                    <div className="space-y-2.5">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="flex animate-pulse gap-3 rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-2.5 dark:border-zinc-800 dark:bg-[#111115]"
                        >
                          <div className="h-16 w-28 shrink-0 rounded-lg bg-[#dfe4ed] dark:bg-zinc-800" />
                          <div className="flex-1 space-y-2 py-1">
                            <div className="h-3 w-4/5 rounded bg-[#dfe4ed] dark:bg-zinc-800" />
                            <div className="h-2.5 w-1/2 rounded bg-[#e5e8f0] dark:bg-zinc-800/70" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : relatedVideos.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                      No additional related lectures found for this selection.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {relatedVideos.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => handleSelectVideo(rel)}
                          className="group flex w-full gap-3 rounded-xl border border-slate-300/75 bg-[#f5f6f9] p-2.5 text-left transition-all hover:border-indigo-400 hover:bg-[#f8f9fc] dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-indigo-500/60 dark:hover:bg-[#16161d] cursor-pointer"
                        >
                          <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-900">
                            <img
                              src={rel.thumbnailUrl}
                              alt={rel.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="absolute right-1 bottom-1 rounded bg-slate-950/85 px-1 py-0.5 font-mono text-[10px] text-white tabular-nums">
                              {rel.duration}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 group-hover:text-indigo-600 dark:text-zinc-100 dark:group-hover:text-indigo-400">
                              {rel.title}
                            </p>
                            <p className="mt-1 truncate text-[11px] font-medium text-teal-700 dark:text-teal-400">
                              {rel.focusAngle || 'Related Lecture'}
                              {rel.matchedKeyword ? ` · ${rel.matchedKeyword}` : ''}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] text-slate-500 dark:text-zinc-400">
                              {rel.channelTitle} · {rel.viewCount}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
