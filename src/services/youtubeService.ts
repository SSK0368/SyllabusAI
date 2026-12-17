import { generateDemoVideosForTopic, generateRelatedDemoVideos } from '../data/demoData';
import type { VideoLanguage, YouTubeVideo } from '../types/syllabus';

const LANGUAGE_ISO_CODES: Record<VideoLanguage, string> = {
  English: 'en',
  Telugu: 'te',
  Hindi: 'hi',
  Tamil: 'ta',
  Kannada: 'kn',
  Malayalam: 'ml',
};

const STOPWORDS = new Set([
  'and',
  'the',
  'for',
  'with',
  'from',
  'into',
  'that',
  'this',
  'your',
  'about',
  'introduction',
  'intro',
  'basics',
  'basic',
  'overview',
  'unit',
  'module',
  'chapter',
  'part',
  'lecture',
  'tutorial',
  'explained',
  'complete',
  'study',
  'notes',
  'concepts',
  'concept',
  'using',
]);

const GENERIC_COURSE_PATTERNS = [
  /\bfull\s+course\b/i,
  /\bcomplete\s+course\b/i,
  /\bcomplete\s+syllabus\b/i,
  /\bentire\s+course\b/i,
  /\bone\s+shot\b/i,
  /\bfull\s+playlist\b/i,
  /\bsyllabus\s+overview\b/i,
  /\broadmap\b/i,
];

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#-]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

export function hashVideoQuery(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function buildTopicSearchQuery(
  topicTitle: string,
  subtopics: string[] = [],
  subjectName = '',
  language: VideoLanguage = 'English'
): string {
  const cleanTopic = topicTitle.replace(/\([^)]*\)/g, '').trim();
  const topSub = subtopics
    .map((s) => s.replace(/\([^)]*\)/g, '').trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(' ');
  const subjectShort = subjectName.split('(')[0].trim();
  return [cleanTopic, topSub, subjectShort, language, '-shorts']
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIsoDuration(iso: string): { formatted: string; seconds: number } {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return { formatted: '12:00', seconds: 720 };

  const hours = parseInt(match[1] ?? '0', 10);
  const minutes = parseInt(match[2] ?? '0', 10);
  const seconds = parseInt(match[3] ?? '0', 10);
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted =
    hours > 0
      ? `${hours}:${pad(minutes)}:${pad(seconds)}`
      : `${minutes}:${pad(seconds)}`;

  return { formatted, seconds: totalSeconds };
}

function formatViews(rawCount?: string): string {
  const num = Number(rawCount ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 'Educational lecture';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M views`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K views`;
  return `${num} views`;
}

function detectFocusAngle(title: string, description = ''): string {
  const text = `${title} ${description}`.toLowerCase();
  if (/\b(example|numerical|problem|solve|practice|question)\b/.test(text)) {
    return 'Worked Examples';
  }
  if (/\b(visual|animation|trace|dry run|step by step|walkthrough)\b/.test(text)) {
    return 'Visual Trace';
  }
  if (/\b(exam|revision|important|gate|interview|pyq)\b/.test(text)) {
    return 'Exam Focus';
  }
  if (/\b(code|implementation|program|c\+\+|java|python)\b/.test(text)) {
    return 'Implementation';
  }
  return 'Core Concept';
}

function scoreCandidateForTopic(params: {
  title: string;
  description: string;
  durationSeconds: number;
  topicTitle: string;
  subtopics: string[];
  subjectName: string;
  extraBoostKeywords?: string[];
}): { score: number; matchedKeyword: string } {
  const titleLower = params.title.toLowerCase();
  const descLower = params.description.toLowerCase();
  const fullText = `${titleLower} ${descLower}`;

  const cleanTopic = params.topicTitle.replace(/\([^)]*\)/g, '').trim();
  const coreTerms = normalizeTokens(cleanTopic);
  const subtopicPhrases = params.subtopics.map((s) => s.trim()).filter(Boolean);
  const subtopicTerms = subtopicPhrases.flatMap((s) => normalizeTokens(s));
  const subjectOnlyTerms = normalizeTokens(params.subjectName).filter(
    (t) => !coreTerms.includes(t) && !subtopicTerms.includes(t)
  );

  let score = 0;
  let matchedKeyword = cleanTopic;

  // Exact full topic phrase match
  if (cleanTopic.length >= 4 && titleLower.includes(cleanTopic.toLowerCase())) {
    score += 45;
  } else if (cleanTopic.length >= 4 && descLower.includes(cleanTopic.toLowerCase())) {
    score += 20;
  }

  // Exact subtopic phrase match (strongest signal for subtopic specificity)
  for (const sub of subtopicPhrases) {
    const cleanSub = sub.replace(/\([^)]*\)/g, '').trim();
    if (cleanSub.length >= 3 && titleLower.includes(cleanSub.toLowerCase())) {
      score += 36;
      matchedKeyword = cleanSub;
      break;
    } else if (cleanSub.length >= 3 && descLower.includes(cleanSub.toLowerCase())) {
      score += 18;
      matchedKeyword = cleanSub;
    }
  }

  // Individual core topic term matches
  let coreHits = 0;
  for (const term of coreTerms) {
    if (titleLower.includes(term)) {
      score += 18;
      coreHits += 1;
      if (matchedKeyword === cleanTopic) {
        matchedKeyword = term;
      }
    } else if (descLower.includes(term)) {
      score += 7;
      coreHits += 1;
    }
  }

  // Subtopic token matches
  for (const term of subtopicTerms) {
    if (titleLower.includes(term)) {
      score += 11;
    } else if (descLower.includes(term)) {
      score += 4;
    }
  }

  // Extra context terms (e.g., from a clicked video when fetching related videos)
  if (params.extraBoostKeywords && params.extraBoostKeywords.length > 0) {
    for (const kw of params.extraBoostKeywords) {
      if (titleLower.includes(kw)) score += 16;
      else if (descLower.includes(kw)) score += 6;
    }
  }

  // Penalize generic subject-wide full courses / syllabus overviews unless core topic explicitly matches
  const isGenericOverview = GENERIC_COURSE_PATTERNS.some((rx) => rx.test(params.title));
  if (isGenericOverview && coreHits < Math.max(1, Math.ceil(coreTerms.length / 2))) {
    score -= 48;
  }

  // Penalize videos that only mention broad subject terms and zero core/subtopic terms
  const subjectHits = subjectOnlyTerms.filter((t) => fullText.includes(t)).length;
  if (coreHits === 0 && subtopicTerms.every((t) => !fullText.includes(t)) && subjectHits > 0) {
    score -= 30;
  }

  // Prefer focused 4-45 min lecture durations; penalize >90 min mega-compilations
  if (params.durationSeconds >= 240 && params.durationSeconds <= 2700) {
    score += 12;
  } else if (params.durationSeconds > 5400) {
    score -= 22;
  }

  return { score, matchedKeyword };
}

export interface YouTubeFetchResult {
  videos: YouTubeVideo[];
  searchQuery: string;
  quotaExceeded: boolean;
  usedFallback: boolean;
  notice?: string;
}

export async function fetchTopicYouTubeVideos(params: {
  topicId?: string;
  unitId?: string;
  topicTitle: string;
  subtopics?: string[];
  subjectName: string;
  language: VideoLanguage;
  youtubeApiKey?: string;
  demoMode: boolean;
  excludeVideoIds?: string[];
}): Promise<YouTubeFetchResult> {
  const key = params.youtubeApiKey?.trim();
  const subtopics = params.subtopics ?? [];
  const excludeSet = new Set(params.excludeVideoIds ?? []);
  const cleanTopic = params.topicTitle.replace(/\([^)]*\)/g, '').trim();
  const searchQuery = buildTopicSearchQuery(
    params.topicTitle,
    subtopics,
    params.subjectName,
    params.language
  );
  const topicKeySeed = `${params.unitId ?? ''}::${params.topicId ?? ''}`;

  if (params.demoMode || !key) {
    const demoVideos = generateDemoVideosForTopic(
      params.topicTitle,
      params.subjectName,
      params.language,
      subtopics,
      excludeSet,
      topicKeySeed
    );
    return {
      videos: demoVideos,
      searchQuery,
      quotaExceeded: false,
      usedFallback: true,
      notice: !key && !params.demoMode
        ? 'Showing topic-matched study lecture guides. Add a YouTube Data API v3 key in Settings for live embeds.'
        : undefined,
    };
  }

  const relevanceLang = LANGUAGE_ISO_CODES[params.language] ?? 'en';
  const topSub = subtopics[0]?.replace(/\([^)]*\)/g, '').trim() ?? '';
  const secondSub = subtopics[1]?.replace(/\([^)]*\)/g, '').trim() ?? '';
  const subjectShort = params.subjectName.split('(')[0].trim();

  const queries = [
    `"${cleanTopic}" ${topSub} ${params.language} -shorts`.replace(/\s+/g, ' ').trim(),
    `${cleanTopic} ${secondSub || subjectShort} examples explained ${params.language} -shorts`
      .replace(/\s+/g, ' ')
      .trim(),
  ];

  try {
    const searchMap = new Map<
      string,
      {
        videoId: string;
        title: string;
        description: string;
        channelTitle: string;
        thumbnailUrl: string;
        publishedAt: string;
      }
    >();

    for (const q of queries) {
      const url = new URL('https://www.googleapis.com/youtube/v3/search');
      url.searchParams.set('part', 'snippet');
      url.searchParams.set('type', 'video');
      url.searchParams.set('videoEmbeddable', 'true');
      url.searchParams.set('maxResults', '14');
      url.searchParams.set('q', q);
      url.searchParams.set('relevanceLanguage', relevanceLang);
      url.searchParams.set('key', key);

      const res = await fetch(url.toString());
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: { errors?: { reason?: string }[]; message?: string };
        };
        const reason = errBody.error?.errors?.[0]?.reason ?? '';
        if (res.status === 403 && (reason.includes('quota') || reason.includes('rateLimit'))) {
          return {
            videos: generateDemoVideosForTopic(
              params.topicTitle,
              params.subjectName,
              params.language,
              subtopics,
              excludeSet,
              topicKeySeed
            ),
            searchQuery,
            quotaExceeded: true,
            usedFallback: true,
            notice: 'YouTube API daily quota exceeded. Showing topic-matched fallback guides instead.',
          };
        }
        throw new Error(errBody.error?.message || `YouTube search failed (${res.status})`);
      }

      const data = (await res.json()) as {
        items?: {
          id?: { videoId?: string };
          snippet?: {
            title?: string;
            description?: string;
            channelTitle?: string;
            publishedAt?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
          };
        }[];
      };

      for (const item of data.items ?? []) {
        const videoId = item.id?.videoId;
        const snippet = item.snippet;
        if (!videoId || !snippet) continue;
        const title = snippet.title ?? '';
        const description = snippet.description ?? '';
        if (/#shorts\b|\byoutube\.com\/shorts\b/i.test(`${title} ${description}`)) continue;

        if (!searchMap.has(videoId)) {
          searchMap.set(videoId, {
            videoId,
            title,
            description,
            channelTitle: snippet.channelTitle ?? 'YouTube Educator',
            thumbnailUrl:
              snippet.thumbnails?.high?.url ??
              snippet.thumbnails?.medium?.url ??
              '',
            publishedAt: (snippet.publishedAt ?? '').slice(0, 4) || '2024',
          });
        }
      }
    }

    const ids = Array.from(searchMap.keys()).slice(0, 24);
    if (ids.length === 0) {
      return {
        videos: generateDemoVideosForTopic(
          params.topicTitle,
          params.subjectName,
          params.language,
          subtopics,
          excludeSet,
          topicKeySeed
        ),
        searchQuery,
        quotaExceeded: false,
        usedFallback: true,
        notice: 'No exact live matches found; showing topic-matched study guides.',
      };
    }

    const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    detailsUrl.searchParams.set('part', 'contentDetails,statistics');
    detailsUrl.searchParams.set('id', ids.join(','));
    detailsUrl.searchParams.set('key', key);

    const detailsRes = await fetch(detailsUrl.toString());
    if (!detailsRes.ok) {
      throw new Error('Failed to load video durations from YouTube.');
    }

    const detailsData = (await detailsRes.json()) as {
      items?: {
        id: string;
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }[];
    };

    const enriched: YouTubeVideo[] = [];
    for (const item of detailsData.items ?? []) {
      const meta = searchMap.get(item.id);
      if (!meta) continue;
      const { formatted, seconds } = parseIsoDuration(item.contentDetails?.duration ?? 'PT12M');
      // Exclude Shorts (< 90s)
      if (seconds > 0 && seconds < 90) continue;

      const { score, matchedKeyword } = scoreCandidateForTopic({
        title: meta.title,
        description: meta.description,
        durationSeconds: seconds,
        topicTitle: params.topicTitle,
        subtopics,
        subjectName: params.subjectName,
      });

      enriched.push({
        id: item.id,
        title: meta.title,
        channelTitle: meta.channelTitle,
        thumbnailUrl: meta.thumbnailUrl,
        duration: formatted,
        durationSeconds: seconds,
        viewCount: formatViews(item.statistics?.viewCount),
        publishedAt: meta.publishedAt,
        language: params.language,
        searchQuery,
        matchedKeyword,
        focusAngle: detectFocusAngle(meta.title, meta.description),
        relevanceScore: score,
        isDemoFallback: false,
      });
    }

    // Strict relevance filtering + cross-topic deduplication
    const freshUnique = enriched.filter((v) => !excludeSet.has(v.id));
    const pool = freshUnique.length >= 3 ? freshUnique : enriched;

    const strictlyRelevant = pool.filter((v) => (v.relevanceScore ?? 0) > 0);
    const ranked = (strictlyRelevant.length >= 2 ? strictlyRelevant : pool).sort(
      (a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0)
    );

    // Channel diversity without sacrificing top relevance
    const diverse: YouTubeVideo[] = [];
    const seenChannels = new Set<string>();
    const overflow: YouTubeVideo[] = [];

    for (const video of ranked) {
      const ch = video.channelTitle.toLowerCase();
      if (!seenChannels.has(ch)) {
        seenChannels.add(ch);
        diverse.push(video);
      } else {
        overflow.push(video);
      }
    }

    const finalVideos = [...diverse, ...overflow].slice(0, 8);
    if (finalVideos.length === 0) {
      return {
        videos: generateDemoVideosForTopic(
          params.topicTitle,
          params.subjectName,
          params.language,
          subtopics,
          excludeSet,
          topicKeySeed
        ),
        searchQuery,
        quotaExceeded: false,
        usedFallback: true,
        notice: 'Filtered off-topic results; showing curated topic-matched guides.',
      };
    }

    return {
      videos: finalVideos,
      searchQuery,
      quotaExceeded: false,
      usedFallback: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach YouTube Data API.';
    return {
      videos: generateDemoVideosForTopic(
        params.topicTitle,
        params.subjectName,
        params.language,
        subtopics,
        excludeSet,
        topicKeySeed
      ),
      searchQuery,
      quotaExceeded: false,
      usedFallback: true,
      notice: `${message} Showing topic-matched fallback guides.`,
    };
  }
}

export async function fetchRelatedVideosForSelection(params: {
  topicTitle: string;
  subtopics?: string[];
  subjectName: string;
  language: VideoLanguage;
  selectedVideo: YouTubeVideo;
  existingTopicVideos: YouTubeVideo[];
  excludeVideoIds?: string[];
  youtubeApiKey?: string;
  demoMode: boolean;
}): Promise<YouTubeVideo[]> {
  const key = params.youtubeApiKey?.trim();
  const subtopics = params.subtopics ?? [];
  const excludeSet = new Set(params.excludeVideoIds ?? []);
  excludeSet.add(params.selectedVideo.id);

  const cleanTopic = params.topicTitle.replace(/\([^)]*\)/g, '').trim();
  const selectedTokens = normalizeTokens(params.selectedVideo.title).filter(
    (t) => !normalizeTokens(cleanTopic).includes(t)
  );
  const extraCue =
    params.selectedVideo.matchedKeyword ||
    selectedTokens.slice(0, 2).join(' ') ||
    subtopics[0] ||
    'examples';

  if (params.demoMode || !key || params.selectedVideo.isDemoFallback) {
    return generateRelatedDemoVideos({
      topicTitle: params.topicTitle,
      subjectName: params.subjectName,
      subtopics,
      language: params.language,
      selectedVideo: params.selectedVideo,
      excludeIds: excludeSet,
    });
  }

  try {
    const relevanceLang = LANGUAGE_ISO_CODES[params.language] ?? 'en';
    const relatedQuery = `"${cleanTopic}" ${extraCue} problem example deep dive ${params.language} -shorts`
      .replace(/\s+/g, ' ')
      .trim();

    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('maxResults', '10');
    url.searchParams.set('q', relatedQuery);
    url.searchParams.set('relevanceLanguage', relevanceLang);
    url.searchParams.set('key', key);

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error('Related YouTube query failed');
    }

    const data = (await res.json()) as {
      items?: {
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          description?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
        };
      }[];
    };

    const metaMap = new Map<
      string,
      {
        title: string;
        description: string;
        channelTitle: string;
        thumbnailUrl: string;
        publishedAt: string;
      }
    >();

    for (const item of data.items ?? []) {
      const videoId = item.id?.videoId;
      const snippet = item.snippet;
      if (!videoId || !snippet || excludeSet.has(videoId)) continue;
      const title = snippet.title ?? '';
      const description = snippet.description ?? '';
      if (/#shorts\b|\byoutube\.com\/shorts\b/i.test(`${title} ${description}`)) continue;

      metaMap.set(videoId, {
        title,
        description,
        channelTitle: snippet.channelTitle ?? 'YouTube Educator',
        thumbnailUrl:
          snippet.thumbnails?.high?.url ??
          snippet.thumbnails?.medium?.url ??
          '',
        publishedAt: (snippet.publishedAt ?? '').slice(0, 4) || '2024',
      });
    }

    const ids = Array.from(metaMap.keys());
    if (ids.length === 0) {
      return generateRelatedDemoVideos({
        topicTitle: params.topicTitle,
        subjectName: params.subjectName,
        subtopics,
        language: params.language,
        selectedVideo: params.selectedVideo,
        excludeIds: excludeSet,
      });
    }

    const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    detailsUrl.searchParams.set('part', 'contentDetails,statistics');
    detailsUrl.searchParams.set('id', ids.join(','));
    detailsUrl.searchParams.set('key', key);

    const detailsRes = await fetch(detailsUrl.toString());
    if (!detailsRes.ok) {
      throw new Error('Failed to load related video metadata');
    }

    const detailsData = (await detailsRes.json()) as {
      items?: {
        id: string;
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }[];
    };

    const candidates: YouTubeVideo[] = [];
    for (const item of detailsData.items ?? []) {
      const meta = metaMap.get(item.id);
      if (!meta) continue;
      const { formatted, seconds } = parseIsoDuration(item.contentDetails?.duration ?? 'PT12M');
      if (seconds > 0 && seconds < 90) continue;

      const { score, matchedKeyword } = scoreCandidateForTopic({
        title: meta.title,
        description: meta.description,
        durationSeconds: seconds,
        topicTitle: params.topicTitle,
        subtopics,
        subjectName: params.subjectName,
        extraBoostKeywords: selectedTokens.slice(0, 3),
      });

      const sameChannelBoost =
        meta.channelTitle.toLowerCase() === params.selectedVideo.channelTitle.toLowerCase()
          ? 10
          : 0;

      if (score <= 0) continue;

      candidates.push({
        id: item.id,
        title: meta.title,
        channelTitle: meta.channelTitle,
        thumbnailUrl: meta.thumbnailUrl,
        duration: formatted,
        durationSeconds: seconds,
        viewCount: formatViews(item.statistics?.viewCount),
        publishedAt: meta.publishedAt,
        language: params.language,
        searchQuery: relatedQuery,
        matchedKeyword,
        focusAngle:
          sameChannelBoost > 0
            ? `Same Educator · ${detectFocusAngle(meta.title, meta.description)}`
            : detectFocusAngle(meta.title, meta.description),
        relevanceScore: score + sameChannelBoost,
        isDemoFallback: false,
      });
    }

    const ranked = candidates
      .sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0))
      .slice(0, 4);

    if (ranked.length >= 2) {
      return ranked;
    }

    // Supplement with existing strict-topic alternatives if API returned too few
    const existingAlts = params.existingTopicVideos
      .filter((v) => v.id !== params.selectedVideo.id && !excludeSet.has(v.id))
      .slice(0, 4 - ranked.length);

    if (ranked.length + existingAlts.length > 0) {
      return [...ranked, ...existingAlts].slice(0, 4);
    }

    return generateRelatedDemoVideos({
      topicTitle: params.topicTitle,
      subjectName: params.subjectName,
      subtopics,
      language: params.language,
      selectedVideo: params.selectedVideo,
      excludeIds: excludeSet,
    });
  } catch {
    return generateRelatedDemoVideos({
      topicTitle: params.topicTitle,
      subjectName: params.subjectName,
      subtopics,
      language: params.language,
      selectedVideo: params.selectedVideo,
      excludeIds: excludeSet,
    });
  }
}
