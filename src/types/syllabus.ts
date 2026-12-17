export type VideoLanguage =
  | 'Telugu'
  | 'Hindi'
  | 'English'
  | 'Tamil'
  | 'Kannada'
  | 'Malayalam';

export type ExplanationLanguage = 'English' | 'Telugu-English Mix';

export interface TopicNode {
  id: string;
  title: string;
  subtopics: string[];
  completed: boolean;
}

export interface UnitNode {
  id: string;
  title: string;
  topics: TopicNode[];
}

export interface ReferenceChunk {
  id: string;
  pageNumber: number;
  chapterHint?: string;
  text: string;
}

export interface CourseSyllabus {
  id: string;
  ownerAccountId?: string;
  subjectName: string;
  universityBranch?: string;
  videoLanguage: VideoLanguage;
  explanationLanguage: ExplanationLanguage;
  rawSyllabusText: string;
  referenceBookName?: string;
  referenceChunks?: ReferenceChunk[];
  units: UnitNode[];
  createdAt: number;
  updatedAt: number;
  isDemo?: boolean;
}

export interface TopicNote {
  id: string; // `${courseId}::${topicId}`
  courseId: string;
  topicId: string;
  markdown: string;
  generatedAt: number;
  hasReferenceCitations: boolean;
}

export interface YouTubeVideo {
  id: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  duration: string;
  durationSeconds: number;
  viewCount: string;
  publishedAt: string;
  language: VideoLanguage;
  searchQuery?: string;
  matchedKeyword?: string;
  focusAngle?: string;
  relevanceScore?: number;
  isDemoFallback?: boolean;
}

export interface TopicVideosCache {
  id: string; // `${courseId}::${unitId}::${topicId}::${language}::${queryHash}`
  courseId: string;
  unitId?: string;
  topicId: string;
  language: VideoLanguage;
  searchQuery?: string;
  videos: YouTubeVideo[];
  watchedVideoIds: string[];
  fetchedAt: number;
  quotaExceeded?: boolean;
}

export interface DoubtMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface TopicChatCache {
  id: string; // `${courseId}::${topicId}`
  courseId: string;
  topicId: string;
  messages: DoubtMessage[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topicTitle?: string;
}

export interface UnitQuizCache {
  id: string; // `${courseId}::${unitId}`
  courseId: string;
  unitId: string;
  questions: QuizQuestion[];
  selectedAnswers: Record<string, number>;
  submitted: boolean;
  generatedAt: number;
}

export interface AppSettings {
  geminiApiKey: string;
  youtubeApiKey: string;
  demoMode: boolean;
  theme: 'light' | 'dark';
}

export type AppView = 'landing' | 'setup' | 'verify' | 'dashboard' | 'objective_bits';

export type PetColorVariant = 'indigo' | 'teal' | 'violet' | 'amber';

export interface StudentProfile {
  id: string;
  name: string;
  nickname?: string;
  email?: string;
  avatarInitials?: string;
  authProvider?: 'google' | 'local';
  petColor: PetColorVariant;
  currentStreak: number;
  bestStreak: number;
  lastActiveDate: string; // YYYY-MM-DD
  activeDates: string[]; // YYYY-MM-DD[]
  createdAt: number;
}

export interface LocalAccountRecord {
  id: string;
  nickname: string;
  nicknameKey: string;
  displayName: string;
  email?: string;
  avatarInitials?: string;
  authProvider: 'google' | 'local';
  profile: StudentProfile;
  activeCourseId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface FriendModuleSummary {
  subjectName: string;
  progressPct: number;
  completedTopics: number;
  totalTopics: number;
}

export interface FriendProfile {
  id: string;
  ownerAccountId?: string;
  accountId?: string;
  name: string;
  displayName?: string;
  petColor: PetColorVariant;
  currentStreak: number;
  bestStreak: number;
  overallProgressPct: number;
  modules: FriendModuleSummary[];
  addedAt: number;
}

export interface FriendRequestItem {
  id: string;
  direction: 'incoming' | 'outgoing';
  fromAccountId: string;
  fromName: string;
  fromDisplayName: string;
  fromPetColor: PetColorVariant;
  fromCurrentStreak: number;
  fromBestStreak: number;
  toAccountId: string;
  toName: string;
  toDisplayName: string;
  toPetColor: PetColorVariant;
  toCurrentStreak: number;
  createdAt: number;
}

export interface FriendNotification {
  id: string;
  accountId: string;
  type: 'friend_request' | 'request_accepted';
  message: string;
  fromAccountId: string;
  fromName: string;
  requestId?: string;
  read: boolean;
  createdAt: number;
}

export interface FriendsSocialState {
  friends: FriendProfile[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
  notifications: FriendNotification[];
}

export type HelpDeskActionTarget =
  | { type: 'navigate'; view: AppView; label: string }
  | { type: 'open_friends'; label: string }
  | { type: 'open_settings'; label: string }
  | { type: 'open_quiz'; label: string }
  | { type: 'open_notebooklm'; label: string }
  | { type: 'open_objective_bits'; label: string }
  | { type: 'launch_recommended'; syllabusId: string; label: string };

export interface HelpDeskMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: HelpDeskActionTarget;
  timestamp: number;
}

export interface RecommendedSyllabusItem {
  id: string;
  subjectName: string;
  courseCode: string;
  universityBranch: string;
  searchCount: number;
  summary: string;
  rawSyllabusText: string;
  units: {
    title: string;
    topics: {
      title: string;
      subtopics: string[];
    }[];
  }[];
}

export type NotebookLMStudioOutputType = 'video' | 'pdf' | 'ppt';

export interface SyllabusPart {
  id: string; // e.g., 'all' or unit/part id
  partNumber: number; // 0 for full syllabus, 1..N for sequential parts
  label: string; // e.g., 'Part 1' or 'Full Syllabus'
  title: string;
  unitIds: string[];
  topics: {
    unitId: string;
    unitTitle: string;
    topicId: string;
    title: string;
    subtopics: string[];
  }[];
  isFullSyllabus?: boolean;
}

export type DeepVideoVisualType =
  | 'concept_map'
  | 'step_walkthrough'
  | 'formula_board'
  | 'comparison_matrix'
  | 'worked_example';

export interface DeepVideoChapter {
  id: string;
  chapterNumber: number;
  topicId?: string;
  topicTitle: string;
  title: string;
  durationMinutes: number;
  durationSeconds: number;
  visualType: DeepVideoVisualType;
  visualHeading: string;
  visualBullets: string[];
  mermaidDiagram?: string;
  intuition: string;
  stepWalkthrough: string[];
  workedExample: string;
  examTakeaways: string[];
  narrationScript: string;
}

export interface NotebookDeepVideo {
  title: string;
  subtitle: string;
  totalMinutes: number;
  chapters: DeepVideoChapter[];
  generatedAt: number;
}

export interface PdfStudySection {
  id: string;
  heading: string;
  topicTitle: string;
  coreNotesMarkdown: string;
  keyFormulasAndTerms: string[];
  workedExampleMarkdown: string;
  examQuestions: string[];
  referenceCitation?: string;
}

export interface NotebookPdfPack {
  title: string;
  subtitle: string;
  executiveOverview: string;
  sections: PdfStudySection[];
  revisionChecklist: string[];
  generatedAt: number;
}

export type PptSlideLayout =
  | 'title'
  | 'roadmap'
  | 'concept'
  | 'formula'
  | 'example'
  | 'summary';

export interface PptSlide {
  id: string;
  slideNumber: number;
  partLabel: string;
  title: string;
  subtitle?: string;
  layout: PptSlideLayout;
  bulletPoints: string[];
  highlightCallout?: string;
  speakerNotes: string;
}

export interface NotebookPptDeck {
  title: string;
  subtitle: string;
  slides: PptSlide[];
  generatedAt: number;
}

export interface NotebookLMPartCache {
  id: string; // `${courseId}::${partId}`
  courseId: string;
  partId: string;
  partTitle: string;
  deepVideo?: NotebookDeepVideo;
  watchedChapterIds: string[];
  pdfPack?: NotebookPdfPack;
  pptDeck?: NotebookPptDeck;
  updatedAt: number;
}

export type ObjectiveDifficulty = 'Beginner' | 'Intermediate' | 'Exam-Hard';

export interface ObjectiveOptionDistractor {
  optionIndex: number;
  optionLabel: string;
  reason: string;
}

export interface ObjectiveBitQuestion {
  id: string;
  topicTag: string;
  question: string;
  options: string[];
  correctIndex: number;
  whyCorrect: string;
  wrongOptionReasons: ObjectiveOptionDistractor[];
}

export interface ObjectiveConceptBreakdown {
  topicTitle: string;
  definition: string;
  coreConcepts: string[];
  formulasAndRules: string[];
  examTakeaway: string;
}

export interface ObjectiveExplanationPackage {
  title: string;
  overview: string;
  topicBreakdowns: ObjectiveConceptBreakdown[];
  quickRevisionTakeaways: string[];
  detectedTopics: string[];
}

export interface ObjectiveBitsSession {
  id: string;
  ownerAccountId?: string;
  inputTopicText: string;
  title: string;
  language: VideoLanguage;
  difficulty: ObjectiveDifficulty;
  requestedCount: number;
  explanation: ObjectiveExplanationPackage;
  questions: ObjectiveBitQuestion[];
  selectedAnswers: Record<string, number>;
  revealedIds: string[];
  submittedAll: boolean;
  createdAt: number;
  updatedAt: number;
}




