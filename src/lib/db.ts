import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  CourseSyllabus,
  FriendProfile,
  LocalAccountRecord,
  NotebookLMPartCache,
  ObjectiveBitsSession,
  StudentProfile,
  TopicChatCache,
  TopicNote,
  TopicVideosCache,
  UnitQuizCache,
} from '../types/syllabus';

class SyllabusAIDatabase extends Dexie {
  courses!: Table<CourseSyllabus, string>;
  notes!: Table<TopicNote, string>;
  videos!: Table<TopicVideosCache, string>;
  chats!: Table<TopicChatCache, string>;
  quizzes!: Table<UnitQuizCache, string>;
  profile!: Table<StudentProfile, string>;
  friends!: Table<FriendProfile, string>;
  notebooklm!: Table<NotebookLMPartCache, string>;
  accounts!: Table<LocalAccountRecord, string>;
  objectiveBits!: Table<ObjectiveBitsSession, string>;

  constructor() {
    super('SyllabusAIDB');
    this.version(1).stores({
      courses: 'id, subjectName, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
    });
    this.version(2).stores({
      courses: 'id, subjectName, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
      profile: 'id',
      friends: 'id, name, addedAt',
    });
    this.version(3).stores({
      courses: 'id, subjectName, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
      profile: 'id',
      friends: 'id, name, addedAt',
      notebooklm: 'id, courseId, partId, updatedAt',
    });
    this.version(4).stores({
      courses: 'id, subjectName, ownerAccountId, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
      profile: 'id',
      friends: 'id, name, addedAt',
      notebooklm: 'id, courseId, partId, updatedAt',
      accounts: 'id, nicknameKey, updatedAt',
    });
    this.version(5).stores({
      courses: 'id, subjectName, ownerAccountId, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
      profile: 'id',
      friends: 'id, name, addedAt',
      notebooklm: 'id, courseId, partId, updatedAt',
      accounts: 'id, nicknameKey, updatedAt',
      objectiveBits: 'id, ownerAccountId, language, updatedAt',
    });
    this.version(6).stores({
      courses: 'id, subjectName, ownerAccountId, updatedAt',
      notes: 'id, courseId, topicId, generatedAt',
      videos: 'id, courseId, topicId, language, fetchedAt',
      chats: 'id, courseId, topicId',
      quizzes: 'id, courseId, unitId, generatedAt',
      profile: 'id',
      friends: 'id, ownerAccountId, name, addedAt',
      notebooklm: 'id, courseId, partId, updatedAt',
      accounts: 'id, nicknameKey, updatedAt',
      objectiveBits: 'id, ownerAccountId, language, updatedAt',
    });
  }
}

export const db = new SyllabusAIDatabase();

const SETTINGS_STORAGE_KEY = 'syllabusai_settings_v1';

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        geminiApiKey: '',
        youtubeApiKey: '',
        demoMode: false,
        theme: 'dark',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      geminiApiKey: parsed.geminiApiKey ?? '',
      youtubeApiKey: parsed.youtubeApiKey ?? '',
      demoMode: Boolean(parsed.demoMode),
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return {
      geminiApiKey: '',
      youtubeApiKey: '',
      demoMode: false,
      theme: 'dark',
    };
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

let inMemoryActiveCourseId: string | null = null;

export function getActiveCourseId(): string | null {
  return inMemoryActiveCourseId;
}

export function setActiveCourseId(courseId: string | null): void {
  inMemoryActiveCourseId = courseId;
}

export async function clearCourseDerivedData(courseId: string): Promise<void> {
  await db.notes.where('courseId').equals(courseId).delete();
  await db.videos.where('courseId').equals(courseId).delete();
  await db.chats.where('courseId').equals(courseId).delete();
  await db.quizzes.where('courseId').equals(courseId).delete();
  await db.notebooklm.where('courseId').equals(courseId).delete();
}

export async function deleteCourseCompletely(courseId: string): Promise<void> {
  await clearCourseDerivedData(courseId);
  await db.courses.delete(courseId);
}

export interface CourseProgressSummary {
  totalTopics: number;
  completedTopics: number;
  topicsWithWatchedVideo: number;
  totalWatchedVideos: number;
  deepChaptersWatched: number;
  progressPct: number;
}

export function extractWatchedNotebookTopics(
  course: CourseSyllabus,
  notebookEntries: NotebookLMPartCache[]
): { watchedByTopic: Record<string, number>; deepChaptersWatched: number } {
  const watchedByTopic: Record<string, number> = {};
  let deepChaptersWatched = 0;

  for (const entry of notebookEntries) {
    const watchedIds = new Set(entry.watchedChapterIds ?? []);
    if (watchedIds.size === 0 || !entry.deepVideo) continue;

    for (const chapter of entry.deepVideo.chapters) {
      if (!watchedIds.has(chapter.id)) continue;
      deepChaptersWatched += 1;

      if (chapter.topicId) {
        watchedByTopic[chapter.topicId] = (watchedByTopic[chapter.topicId] ?? 0) + 1;
      } else {
        // Fallback title match against verified syllabus topics
        const normalizedChapterTopic = chapter.topicTitle.toLowerCase().trim();
        for (const u of course.units) {
          for (const t of u.topics) {
            if (
              t.title.toLowerCase().trim() === normalizedChapterTopic ||
              normalizedChapterTopic.includes(t.title.toLowerCase().trim())
            ) {
              watchedByTopic[t.id] = (watchedByTopic[t.id] ?? 0) + 1;
            }
          }
        }
      }
    }
  }

  return { watchedByTopic, deepChaptersWatched };
}

export function calculateCourseProgress(
  course: CourseSyllabus,
  watchedByTopic: Record<string, number>,
  deepWatchedByTopic: Record<string, number> = {},
  deepChaptersWatched = 0
): CourseProgressSummary {
  let totalTopics = 0;
  let completedTopics = 0;
  let topicsWithWatchedVideo = 0;
  let scoreSum = 0;

  for (const unit of course.units) {
    for (const topic of unit.topics) {
      totalTopics += 1;
      const isDone = Boolean(topic.completed);
      const hasYouTube = (watchedByTopic[topic.id] ?? 0) > 0;
      const hasDeepChapter = (deepWatchedByTopic[topic.id] ?? 0) > 0;
      const hasVideo = hasYouTube || hasDeepChapter;
      if (isDone) completedTopics += 1;
      if (hasVideo) topicsWithWatchedVideo += 1;
      scoreSum += (isDone ? 0.5 : 0) + (hasVideo ? 0.5 : 0);
    }
  }

  const totalWatchedVideos =
    Object.values(watchedByTopic).reduce((a, b) => a + b, 0) + deepChaptersWatched;
  const progressPct =
    totalTopics > 0 ? Math.min(100, Math.round((scoreSum / totalTopics) * 100)) : 0;

  return {
    totalTopics,
    completedTopics,
    topicsWithWatchedVideo,
    totalWatchedVideos,
    deepChaptersWatched,
    progressPct,
  };
}

export async function getCoursesProgressMap(
  courses: CourseSyllabus[]
): Promise<Record<string, CourseProgressSummary>> {
  const [allVideos, allNotebook] = await Promise.all([
    db.videos.toArray(),
    db.notebooklm.toArray(),
  ]);

  const byCourseTopic: Record<string, Record<string, number>> = {};
  for (const row of allVideos) {
    if (!byCourseTopic[row.courseId]) {
      byCourseTopic[row.courseId] = {};
    }
    if (row.watchedVideoIds.length > 0) {
      byCourseTopic[row.courseId][row.topicId] = Math.max(
        byCourseTopic[row.courseId][row.topicId] ?? 0,
        row.watchedVideoIds.length
      );
    }
  }

  const notebookByCourse: Record<string, NotebookLMPartCache[]> = {};
  for (const entry of allNotebook) {
    if (!notebookByCourse[entry.courseId]) {
      notebookByCourse[entry.courseId] = [];
    }
    notebookByCourse[entry.courseId].push(entry);
  }

  const result: Record<string, CourseProgressSummary> = {};
  for (const course of courses) {
    const { watchedByTopic: deepMap, deepChaptersWatched } = extractWatchedNotebookTopics(
      course,
      notebookByCourse[course.id] ?? []
    );
    result[course.id] = calculateCourseProgress(
      course,
      byCourseTopic[course.id] ?? {},
      deepMap,
      deepChaptersWatched
    );
  }
  return result;
}

export async function listObjectiveBitsSessions(
  ownerAccountId?: string
): Promise<ObjectiveBitsSession[]> {
  if (!ownerAccountId) return [];
  const all = await db.objectiveBits.toArray();
  return all
    .filter((s) => s.ownerAccountId === ownerAccountId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveObjectiveBitsSession(
  session: ObjectiveBitsSession
): Promise<void> {
  await db.objectiveBits.put(session);
}

export async function deleteObjectiveBitsSession(sessionId: string): Promise<void> {
  await db.objectiveBits.delete(sessionId);
}



