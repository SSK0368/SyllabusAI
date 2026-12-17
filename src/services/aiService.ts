import {
  generateDemoNotebookPdf,
  generateDemoNotebookPpt,
  generateDemoNotebookVideo,
  generateDemoQuizForUnit,
  generateDemoTopicNote,
} from '../data/demoData';
import {
  buildWrongOptionReasons,
  generateLocalObjectiveBitsSession,
} from '../data/objectiveBitsGenerator';
import type {
  CourseSyllabus,
  DoubtMessage,
  NotebookDeepVideo,
  NotebookPdfPack,
  NotebookPptDeck,
  ObjectiveBitQuestion,
  ObjectiveDifficulty,
  ObjectiveExplanationPackage,
  QuizQuestion,
  ReferenceChunk,
  SyllabusPart,
  TopicNode,
  UnitNode,
  VideoLanguage,
} from '../types/syllabus';

export interface ParsedSyllabusResponse {
  subjectName: string;
  units: {
    title: string;
    topics: {
      title: string;
      subtopics: string[];
    }[];
  }[];
}

export interface AiStatusUpdate {
  id: number;
  kind: 'retrying' | 'fallback' | 'resolved';
  message: string;
}

type AiStatusListener = (status: AiStatusUpdate | null) => void;
const aiStatusListeners = new Set<AiStatusListener>();
let currentAiStatus: AiStatusUpdate | null = null;
let aiStatusClearTimer: ReturnType<typeof setTimeout> | null = null;

export function subscribeAiStatus(listener: AiStatusListener): () => void {
  aiStatusListeners.add(listener);
  listener(currentAiStatus);
  return () => {
    aiStatusListeners.delete(listener);
  };
}

export function clearAiStatus(): void {
  if (aiStatusClearTimer) {
    clearTimeout(aiStatusClearTimer);
    aiStatusClearTimer = null;
  }
  currentAiStatus = null;
  for (const listener of aiStatusListeners) {
    listener(null);
  }
}

export function emitAiStatus(kind: AiStatusUpdate['kind'], message: string, autoClearMs = 4200): void {
  if (aiStatusClearTimer) {
    clearTimeout(aiStatusClearTimer);
    aiStatusClearTimer = null;
  }
  currentAiStatus = { id: Date.now() + Math.random(), kind, message };
  for (const listener of aiStatusListeners) {
    listener(currentAiStatus);
  }
  if (autoClearMs > 0) {
    aiStatusClearTimer = setTimeout(() => {
      clearAiStatus();
    }, autoClearMs);
  }
}

const CLIENT_RETRY_DELAYS_MS = [1000, 2000, 4000] as const;
const CLIENT_FETCH_TIMEOUT_MS = 45000;

class NonRetryableAiError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 503 || status === 429 || status === 502 || status === 504 || status === 500;
}

function isTransientErrorCode(code?: string, status?: number): boolean {
  if (code === 'MISSING_API_KEY' || code === 'API_KEY_INVALID' || code === 'PERMISSION_DENIED') {
    return false;
  }
  if (status && isRetryableHttpStatus(status)) return true;
  return code === 'MODEL_BUSY' || code === 'RESOURCE_EXHAUSTED' || code === 'MODEL_TIMEOUT';
}

async function fetchJsonWithRetry<T>(url: string, init: RequestInit): Promise<T> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= CLIENT_RETRY_DELAYS_MS.length; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        if (attempt > 0) {
          emitAiStatus('resolved', 'Connected cleanly to AI service.', 2400);
        }
        return (await res.json()) as T;
      }

      const errData = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
      if (errData.code === 'MISSING_API_KEY') {
        throw new NonRetryableAiError('MISSING_API_KEY', 'MISSING_API_KEY');
      }
      if (errData.code === 'API_KEY_INVALID' || errData.code === 'PERMISSION_DENIED') {
        throw new NonRetryableAiError(errData.error || errData.code, errData.code);
      }

      const errMsg = errData.error || `Request failed (${res.status})`;
      if (isTransientErrorCode(errData.code, res.status) && attempt < CLIENT_RETRY_DELAYS_MS.length) {
        const nextNum = attempt + 1;
        emitAiStatus(
          'retrying',
          `Gemini busy (${res.status}) — Retrying (${nextNum}/${CLIENT_RETRY_DELAYS_MS.length})...`,
          0
        );
        await new Promise((r) => setTimeout(r, CLIENT_RETRY_DELAYS_MS[attempt]));
        continue;
      }

      throw new Error(errMsg);
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof NonRetryableAiError) {
        throw err;
      }
      lastErr = err;
      if (attempt < CLIENT_RETRY_DELAYS_MS.length) {
        const nextNum = attempt + 1;
        emitAiStatus(
          'retrying',
          `Connection slow or busy — Retrying (${nextNum}/${CLIENT_RETRY_DELAYS_MS.length})...`,
          0
        );
        await new Promise((r) => setTimeout(r, CLIENT_RETRY_DELAYS_MS[attempt]));
        continue;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Gemini temporarily unavailable.');
}

export async function checkServerGeminiStatus(): Promise<{ hasServerGeminiKey: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { hasServerGeminiKey: false };
    return (await res.json()) as { hasServerGeminiKey: boolean };
  } catch {
    return { hasServerGeminiKey: false };
  }
}

export function parseSyllabusLocally(
  rawText: string,
  subjectHint?: string
): ParsedSyllabusResponse {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let detectedSubject = subjectHint?.trim() || '';
  const units: ParsedSyllabusResponse['units'] = [];
  let currentUnit: ParsedSyllabusResponse['units'][number] | null = null;
  let currentTopic: ParsedSyllabusResponse['units'][number]['topics'][number] | null = null;

  const unitRegex = /^(?:unit|module|chapter|part)\s*[-–:]?\s*(?:[ivxlcdm]+|\d+)\b/i;
  const numberedTopicRegex = /^(?:\d+[.)]\s+|topic\s*\d+[:.\s]+)(.+)$/i;
  const subBulletRegex = /^(?:[-•*–—]|o\s+|[a-z][.)]\s+)\s*(.+)$/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (i === 0 && !unitRegex.test(line) && !numberedTopicRegex.test(line) && line.length < 90) {
      if (!detectedSubject) {
        detectedSubject = line.replace(/^[A-Z]{2,4}\d{2,4}[:\s-]+/, '').trim() || line;
      }
      continue;
    }

    if (unitRegex.test(line)) {
      currentUnit = { title: line, topics: [] };
      units.push(currentUnit);
      currentTopic = null;
      continue;
    }

    const topicMatch = line.match(numberedTopicRegex);
    if (topicMatch) {
      if (!currentUnit) {
        currentUnit = { title: 'Unit I: Core Concepts', topics: [] };
        units.push(currentUnit);
      }
      currentTopic = { title: topicMatch[1].trim(), subtopics: [] };
      currentUnit.topics.push(currentTopic);
      continue;
    }

    const bulletMatch = line.match(subBulletRegex);
    if (bulletMatch) {
      const cleaned = bulletMatch[1].trim();
      if (currentTopic) {
        currentTopic.subtopics.push(cleaned);
      } else if (currentUnit) {
        currentTopic = { title: cleaned, subtopics: [] };
        currentUnit.topics.push(currentTopic);
      }
      continue;
    }

    // Comma or semicolon separated topic line inside a unit
    if (currentUnit && !currentTopic && line.length > 3) {
      const parts = line.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
      if (parts.length > 1) {
        for (const p of parts) {
          currentUnit.topics.push({ title: p, subtopics: [] });
        }
      } else {
        currentTopic = { title: line, subtopics: [] };
        currentUnit.topics.push(currentTopic);
      }
    } else if (currentTopic && line.length > 3) {
      currentTopic.subtopics.push(line);
    }
  }

  if (units.length === 0) {
    const fallbackTopics = lines
      .slice(0, 12)
      .map((l) => ({ title: l.replace(/^[-•*\d.)\s]+/, ''), subtopics: [] }))
      .filter((t) => t.title.length > 2);

    units.push({
      title: 'Unit I: Course Topics',
      topics: fallbackTopics.length > 0 ? fallbackTopics : [{ title: 'Core Fundamentals', subtopics: [] }],
    });
  }

  return {
    subjectName: detectedSubject || 'University Course Syllabus',
    units: units.map((u) => ({
      title: u.title,
      topics:
        u.topics.length > 0
          ? u.topics
          : [{ title: `${u.title} Overview`, subtopics: [] }],
    })),
  };
}

export async function parseSyllabusWithAI(params: {
  syllabusText: string;
  imageBase64?: string;
  imageMimeType?: string;
  subjectHint?: string;
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<{ parsed: ParsedSyllabusResponse; usedDemoFallback: boolean }> {
  if (params.demoMode) {
    return {
      parsed: parseSyllabusLocally(params.syllabusText || 'Unit I: Overview', params.subjectHint),
      usedDemoFallback: true,
    };
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  try {
    const data = await fetchJsonWithRetry<ParsedSyllabusResponse>('/api/gemini/parse-syllabus', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        syllabusText: params.syllabusText,
        imageBase64: params.imageBase64,
        imageMimeType: params.imageMimeType,
        subjectHint: params.subjectHint,
      }),
    });
    return { parsed: data, usedDemoFallback: false };
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is under high demand — parsed cleanly in Demo Mode.');
    return {
      parsed: parseSyllabusLocally(params.syllabusText || 'Unit I: Overview', params.subjectHint),
      usedDemoFallback: true,
    };
  }
}

async function revealDemoNoteProgressively(
  params: {
    course: CourseSyllabus;
    unit: UnitNode;
    topic: TopicNode;
    onChunk: (accumulatedText: string) => void;
  }
): Promise<string> {
  const fullDemo = generateDemoTopicNote(
    params.course.subjectName,
    params.unit.title,
    params.topic.title,
    params.topic.subtopics,
    params.course.explanationLanguage,
    params.course.referenceBookName
  );
  const words = fullDemo.split(' ');
  let acc = '';
  const step = 18;
  for (let i = 0; i < words.length; i += step) {
    acc += (i === 0 ? '' : ' ') + words.slice(i, i + step).join(' ');
    params.onChunk(acc);
    await new Promise((r) => setTimeout(r, 20));
  }
  return fullDemo;
}

export async function streamTopicExplanation(params: {
  course: CourseSyllabus;
  unit: UnitNode;
  topic: TopicNode;
  referenceChunks: ReferenceChunk[];
  geminiApiKey?: string;
  demoMode: boolean;
  onChunk: (accumulatedText: string) => void;
}): Promise<string> {
  if (params.demoMode) {
    return revealDemoNoteProgressively(params);
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  for (let attempt = 0; attempt <= CLIENT_RETRY_DELAYS_MS.length; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_FETCH_TIMEOUT_MS);

    try {
      const res = await fetch('/api/gemini/explain-topic', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          subjectName: params.course.subjectName,
          unitTitle: params.unit.title,
          topicTitle: params.topic.title,
          subtopics: params.topic.subtopics,
          explanationLanguage: params.course.explanationLanguage,
          referenceChunks: params.referenceChunks,
        }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
        if (errData.code === 'MISSING_API_KEY') {
          throw new NonRetryableAiError('MISSING_API_KEY', 'MISSING_API_KEY');
        }
        if (errData.code === 'API_KEY_INVALID' || errData.code === 'PERMISSION_DENIED') {
          throw new NonRetryableAiError(errData.error || errData.code, errData.code);
        }
        if (isTransientErrorCode(errData.code, res.status) && attempt < CLIENT_RETRY_DELAYS_MS.length) {
          emitAiStatus(
            'retrying',
            `Gemini busy — Retrying notes (${attempt + 1}/${CLIENT_RETRY_DELAYS_MS.length})...`,
            0
          );
          await new Promise((r) => setTimeout(r, CLIENT_RETRY_DELAYS_MS[attempt]));
          continue;
        }
        throw new Error(errData.error || 'Failed to generate explanation.');
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Streaming is not supported in this browser.');
      }

      const decoder = new TextDecoder();
      let accumulated = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          try {
            const parsed = JSON.parse(payloadStr) as {
              text?: string;
              status?: string;
              error?: string;
              code?: string;
              done?: boolean;
            };
            if (parsed.status) {
              emitAiStatus('retrying', parsed.status, 0);
            }
            if (parsed.error) {
              if (parsed.code === 'API_KEY_INVALID' || parsed.code === 'PERMISSION_DENIED') {
                throw new NonRetryableAiError(parsed.error, parsed.code);
              }
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              if (!accumulated) {
                clearAiStatus();
              }
              accumulated += parsed.text;
              params.onChunk(accumulated);
            }
          } catch (e) {
            if (e instanceof NonRetryableAiError) throw e;
            if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
              throw e;
            }
          }
        }
      }

      if (accumulated.trim().length > 0) {
        clearAiStatus();
        return accumulated;
      }
      throw new Error('Empty AI stream');
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof NonRetryableAiError) {
        clearAiStatus();
        throw new Error(err.message);
      }
      if (attempt < CLIENT_RETRY_DELAYS_MS.length) {
        emitAiStatus(
          'retrying',
          `AI busy — Retrying notes (${attempt + 1}/${CLIENT_RETRY_DELAYS_MS.length})...`,
          0
        );
        await new Promise((r) => setTimeout(r, CLIENT_RETRY_DELAYS_MS[attempt]));
        continue;
      }
      emitAiStatus('fallback', 'Gemini is under high demand — loaded study notes in Demo Mode.');
      return revealDemoNoteProgressively(params);
    }
  }

  emitAiStatus('fallback', 'Gemini is under high demand — loaded study notes in Demo Mode.');
  return revealDemoNoteProgressively(params);
}

function buildLocalDoubtAnswer(params: {
  course: CourseSyllabus;
  unit: UnitNode;
  topic: TopicNode;
  question: string;
}): string {
  const q = params.question.trim();
  const isTel = params.course.explanationLanguage === 'Telugu-English Mix';
  const subHint =
    params.topic.subtopics.length > 0
      ? `specifically linking **${params.topic.subtopics[0]}**`
      : '';

  if (isTel) {
    return `Manchi question! **${params.topic.title}** (${params.unit.title}) context lo chuste:\n\n- Mee question ("*${q}*") direct ga ${subHint || 'ee topic core rule'} ki sambandhinchinadi.\n- Exam lo idi answer chesetappudu mundu base definition raasi, oka chinna trace/diagram step-by-step chupinchandi.\n- Key tip: Edge cases and time/space trade-off ni last lo highlight cheyadam marchipokandi!`;
  }

  return `Great question within **${params.topic.title}**:\n\nRegarding *"${q}"*, remember that ${subHint || 'the core principle here'} works by maintaining the topic's structural invariant at every step:\n\n1. **Direct Answer:** Start from the base definition and trace one concrete input example.\n2. **Exam Tip:** State the boundary condition and time/space complexity clearly so your answer earns full step marks.`;
}

export async function askTopicDoubt(params: {
  course: CourseSyllabus;
  unit: UnitNode;
  topic: TopicNode;
  question: string;
  history: DoubtMessage[];
  referenceChunks: ReferenceChunk[];
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<string> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 450));
    return buildLocalDoubtAnswer(params);
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  try {
    const data = await fetchJsonWithRetry<{ answer: string }>('/api/gemini/doubt-chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subjectName: params.course.subjectName,
        unitTitle: params.unit.title,
        topicTitle: params.topic.title,
        subtopics: params.topic.subtopics,
        explanationLanguage: params.course.explanationLanguage,
        question: params.question,
        history: params.history.map((m) => ({ role: m.role, content: m.content })),
        referenceChunks: params.referenceChunks,
      }),
    });
    return data.answer;
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is busy — answered your doubt using Demo Mode.');
    return buildLocalDoubtAnswer(params);
  }
}

export async function generateUnitQuiz(params: {
  course: CourseSyllabus;
  unit: UnitNode;
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<QuizQuestion[]> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 400));
    return generateDemoQuizForUnit(params.unit.title, params.unit.topics);
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  try {
    const data = await fetchJsonWithRetry<{ questions: Omit<QuizQuestion, 'id'>[] }>(
      '/api/gemini/unit-quiz',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subjectName: params.course.subjectName,
          unitTitle: params.unit.title,
          topics: params.unit.topics.map((t) => ({ title: t.title, subtopics: t.subtopics })),
        }),
      }
    );
    return (data.questions ?? []).map((q, i) => ({
      ...q,
      id: `q-${Date.now()}-${i}`,
    }));
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is under high demand — generated unit quiz in Demo Mode.');
    return generateDemoQuizForUnit(params.unit.title, params.unit.topics);
  }
}

function mapTargetToAction(
  target: string,
  hasActiveCourse: boolean
): import('../types/syllabus').HelpDeskActionTarget | undefined {
  switch (target) {
    case 'setup':
      return { type: 'navigate', view: 'setup', label: 'Open Syllabus Setup' };
    case 'dashboard':
      return hasActiveCourse
        ? { type: 'navigate', view: 'dashboard', label: 'Go to Study Dashboard' }
        : {
            type: 'launch_recommended',
            syllabusId: 'rec-cn-cs501',
            label: 'Open Popular Syllabus: Computer Networks',
          };
    case 'friends':
      return { type: 'open_friends', label: 'Open Streak & Friends' };
    case 'settings':
      return { type: 'open_settings', label: 'Open Settings' };
    case 'quiz':
      return hasActiveCourse
        ? { type: 'open_quiz', label: 'Take Unit MCQ Quiz' }
        : {
            type: 'launch_recommended',
            syllabusId: 'rec-cn-cs501',
            label: 'Try Computer Networks & Quiz',
          };
    case 'notebooklm':
      return hasActiveCourse
        ? { type: 'open_notebooklm', label: 'Open NotebookLM Studio' }
        : {
            type: 'launch_recommended',
            syllabusId: 'rec-cn-cs501',
            label: 'Try Computer Networks in NotebookLM',
          };
    case 'objective_bits':
      return { type: 'open_objective_bits', label: 'Open Objective Bits Preparation' };
    case 'recommended_popular':
    case 'demo_dsa':
      return {
        type: 'launch_recommended',
        syllabusId: 'rec-cn-cs501',
        label: 'Open Popular Syllabus: Computer Networks',
      };
    default:
      return undefined;
  }
}

function generateLocalHelpDeskReply(params: {
  question: string;
  studentName?: string;
  activeCourseName?: string;
  activeTopicTitle?: string;
  hasActiveCourse: boolean;
}): { answer: string; action?: import('../types/syllabus').HelpDeskActionTarget } {
  const q = params.question.toLowerCase();
  const hi = params.studentName ? `${params.studentName}, ` : '';

  if (q.includes('objective') || q.includes('bits')) {
    return {
      answer: `${hi}open Objective Bits Preparation to enter any topic or syllabus list, read a clear explanation in your preferred language, and practice MCQs with full reasoned breakdowns!`,
      action: mapTargetToAction('objective_bits', params.hasActiveCourse),
    };
  }
  if (q.includes('syllabus') || q.includes('paste') || q.includes('upload') || q.includes('pdf')) {
    return {
      answer: `${hi}you can paste your college syllabus or upload a PDF/image in our 4-step Setup Wizard, or pick one from Most Searched by Students!`,
      action: mapTargetToAction('setup', params.hasActiveCourse),
    };
  }
  if (q.includes('friend') || q.includes('streak')) {
    return {
      answer: `${hi}your daily streak increases automatically every day you open SyllabusAI. You can also add friends by name and check their streaks and module progress anytime.`,
      action: mapTargetToAction('friends', params.hasActiveCourse),
    };
  }
  if (q.includes('key') || q.includes('api') || q.includes('youtube') || q.includes('setting') || q.includes('demo')) {
    return {
      answer: `${hi}you can paste your Gemini or YouTube Data API v3 key inside Settings, or toggle Demo Mode to test everything without keys.`,
      action: mapTargetToAction('settings', params.hasActiveCourse),
    };
  }
  if (q.includes('quiz') || q.includes('test') || q.includes('mcq')) {
    return {
      answer: `${hi}each unit in your syllabus has a quick 5-question MCQ quiz with instant scores and explanations. Click below to jump right in!`,
      action: mapTargetToAction('quiz', params.hasActiveCourse),
    };
  }
  if (q.includes('notebook') || q.includes('ppt') || q.includes('slide') || q.includes('deck') || q.includes('deep video') || q.includes('study pack')) {
    return {
      answer: `${hi}open the NotebookLM tab inside your Study Dashboard to split your verified syllabus into parts and generate long-form Deep Video Explainers, PDF Study Packs, and PPT slide decks!`,
      action: mapTargetToAction('notebooklm', params.hasActiveCourse),
    };
  }
  if (q.includes('note') || q.includes('video') || q.includes('study') || q.includes('progress')) {
    return {
      answer: `${hi}your Study Dashboard shows structured notes, language-matched videos, and NotebookLM studio outputs. Completing topics and watching videos or Deep Video chapters moves your top progress bar from 0% to 100%!`,
      action: mapTargetToAction('dashboard', params.hasActiveCourse),
    };
  }

  const topicContext = params.activeTopicTitle
    ? `Right now you are looking at "${params.activeTopicTitle}". Check the Quick Revision Summary at the bottom of your notes, or ask me a specific question about it in simple words!`
    : `You can start by pasting your own syllabus, picking from Most Searched by Students, or checking your daily streak with friends.`;

  return {
    answer: `${hi}${topicContext}`,
    action: params.hasActiveCourse
      ? mapTargetToAction('dashboard', true)
      : mapTargetToAction('setup', false),
  };
}

export async function askHelpDeskPet(params: {
  question: string;
  studentName?: string;
  currentView: string;
  activeCourseName?: string;
  activeTopicTitle?: string;
  hasActiveCourse: boolean;
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<{ answer: string; action?: import('../types/syllabus').HelpDeskActionTarget }> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 280));
    return generateLocalHelpDeskReply(params);
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.geminiApiKey?.trim()) {
      headers['x-gemini-key'] = params.geminiApiKey.trim();
    }

    const res = await fetch('/api/gemini/help-desk', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        question: params.question,
        studentName: params.studentName,
        currentView: params.currentView,
        activeCourseName: params.activeCourseName,
        activeTopicTitle: params.activeTopicTitle,
      }),
    });

    if (!res.ok) {
      return generateLocalHelpDeskReply(params);
    }

    const data = (await res.json()) as { answer: string; suggestedTarget?: string };
    return {
      answer: data.answer,
      action: mapTargetToAction(data.suggestedTarget ?? 'none', params.hasActiveCourse),
    };
  } catch {
    return generateLocalHelpDeskReply(params);
  }
}

export async function generateNotebookDeepVideo(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks: ReferenceChunk[];
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<NotebookDeepVideo> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 450));
    return generateDemoNotebookVideo({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  let raw: {
    title: string;
    subtitle: string;
    chapters: Array<{
      topicId?: string;
      topicTitle: string;
      title: string;
      durationMinutes?: number;
      visualType?: string;
      visualHeading?: string;
      visualBullets?: string[];
      mermaidDiagram?: string;
      intuition: string;
      stepWalkthrough: string[];
      workedExample: string;
      examTakeaways: string[];
      narrationScript: string;
    }>;
  };

  try {
    raw = await fetchJsonWithRetry('/api/gemini/notebooklm-video', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subjectName: params.course.subjectName,
        partLabel: params.part.label,
        partTitle: params.part.title,
        topics: params.part.topics,
        explanationLanguage: params.course.explanationLanguage,
        referenceChunks: params.referenceChunks,
      }),
    });
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is busy — built your Deep Video Explainer in Demo Mode.');
    return generateDemoNotebookVideo({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  const chapters = (raw.chapters ?? []).map((c, idx) => {
    const durationMinutes = Math.max(5, Math.min(14, Number(c.durationMinutes) || 7));
    const allowedVisual = ['concept_map', 'step_walkthrough', 'formula_board', 'comparison_matrix', 'worked_example'];
    const visualType = allowedVisual.includes(c.visualType ?? '')
      ? (c.visualType as NotebookDeepVideo['chapters'][number]['visualType'])
      : 'concept_map';

    return {
      id: `chap-${params.part.id}-${idx + 1}`,
      chapterNumber: idx + 1,
      topicId: c.topicId || params.part.topics[idx]?.topicId,
      topicTitle: c.topicTitle || params.part.topics[idx]?.title || `Chapter ${idx + 1}`,
      title: c.title,
      durationMinutes,
      durationSeconds: durationMinutes * 60,
      visualType,
      visualHeading: c.visualHeading || c.title,
      visualBullets: c.visualBullets ?? [],
      mermaidDiagram: c.mermaidDiagram,
      intuition: c.intuition,
      stepWalkthrough: c.stepWalkthrough ?? [],
      workedExample: c.workedExample,
      examTakeaways: c.examTakeaways ?? [],
      narrationScript: c.narrationScript,
    };
  });

  const totalMinutes = chapters.reduce((acc, c) => acc + c.durationMinutes, 0);

  return {
    title: raw.title || `${params.course.subjectName} — Deep Video Explainer`,
    subtitle: raw.subtitle || `${params.part.label}: ${params.part.title}`,
    totalMinutes,
    chapters,
    generatedAt: Date.now(),
  };
}

export async function generateNotebookPdfPack(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks: ReferenceChunk[];
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<NotebookPdfPack> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 400));
    return generateDemoNotebookPdf({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  let raw: {
    title: string;
    subtitle: string;
    executiveOverview: string;
    sections: Array<{
      heading: string;
      topicTitle: string;
      coreNotesMarkdown: string;
      keyFormulasAndTerms: string[];
      workedExampleMarkdown: string;
      examQuestions: string[];
      referenceCitation?: string;
    }>;
    revisionChecklist: string[];
  };

  try {
    raw = await fetchJsonWithRetry('/api/gemini/notebooklm-pdf', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subjectName: params.course.subjectName,
        partLabel: params.part.label,
        partTitle: params.part.title,
        topics: params.part.topics,
        explanationLanguage: params.course.explanationLanguage,
        referenceChunks: params.referenceChunks,
      }),
    });
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is busy — compiled your PDF Study Pack in Demo Mode.');
    return generateDemoNotebookPdf({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  return {
    title: raw.title || `${params.course.subjectName} — PDF Study Pack`,
    subtitle: raw.subtitle || `${params.part.label}: ${params.part.title}`,
    executiveOverview: raw.executiveOverview || '',
    sections: (raw.sections ?? []).map((sec, idx) => ({
      ...sec,
      id: `pdf-sec-${idx + 1}`,
    })),
    revisionChecklist: raw.revisionChecklist ?? [],
    generatedAt: Date.now(),
  };
}

export async function generateNotebookPptDeck(params: {
  course: CourseSyllabus;
  part: SyllabusPart;
  referenceChunks: ReferenceChunk[];
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<NotebookPptDeck> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 400));
    return generateDemoNotebookPpt({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  let raw: {
    title: string;
    subtitle: string;
    slides: Array<{
      slideNumber: number;
      partLabel: string;
      title: string;
      subtitle?: string;
      layout?: string;
      bulletPoints: string[];
      highlightCallout?: string;
      speakerNotes: string;
    }>;
  };

  try {
    raw = await fetchJsonWithRetry('/api/gemini/notebooklm-ppt', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subjectName: params.course.subjectName,
        partLabel: params.part.label,
        partTitle: params.part.title,
        topics: params.part.topics,
        explanationLanguage: params.course.explanationLanguage,
        referenceChunks: params.referenceChunks,
      }),
    });
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is busy — generated your PPT Slide Deck in Demo Mode.');
    return generateDemoNotebookPpt({
      course: params.course,
      part: params.part,
      referenceChunks: params.referenceChunks,
    });
  }

  const allowedLayouts = ['title', 'roadmap', 'concept', 'formula', 'example', 'summary'];
  return {
    title: raw.title || `${params.course.subjectName} — Slide Deck`,
    subtitle: raw.subtitle || `${params.part.label}: ${params.part.title}`,
    slides: (raw.slides ?? []).map((s, idx) => ({
      id: `slide-${idx + 1}`,
      slideNumber: s.slideNumber || idx + 1,
      partLabel: s.partLabel || params.part.label,
      title: s.title,
      subtitle: s.subtitle,
      layout: allowedLayouts.includes(s.layout ?? '')
        ? (s.layout as NotebookPptDeck['slides'][number]['layout'])
        : 'concept',
      bulletPoints: s.bulletPoints ?? [],
      highlightCallout: s.highlightCallout,
      speakerNotes: s.speakerNotes ?? '',
    })),
    generatedAt: Date.now(),
  };
}

export async function generateObjectiveBitsSession(params: {
  topicInput: string;
  language: VideoLanguage;
  difficulty: ObjectiveDifficulty;
  count: number;
  geminiApiKey?: string;
  demoMode: boolean;
}): Promise<{
  title: string;
  explanation: ObjectiveExplanationPackage;
  questions: ObjectiveBitQuestion[];
}> {
  if (params.demoMode) {
    await new Promise((r) => setTimeout(r, 420));
    return generateLocalObjectiveBitsSession({
      topicInput: params.topicInput,
      language: params.language,
      difficulty: params.difficulty,
      count: params.count,
    });
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.geminiApiKey?.trim()) {
    headers['x-gemini-key'] = params.geminiApiKey.trim();
  }

  let raw: {
    title?: string;
    explanation?: Partial<ObjectiveExplanationPackage>;
    questions?: Array<{
      topicTag?: string;
      question?: string;
      options?: string[];
      correctIndex?: number;
      whyCorrect?: string;
      wrongOptionReasons?: Array<{
        optionIndex?: number;
        optionLabel?: string;
        reason?: string;
      }>;
    }>;
  };

  try {
    raw = await fetchJsonWithRetry('/api/gemini/objective-bits', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        topicInput: params.topicInput,
        language: params.language,
        difficulty: params.difficulty,
        count: params.count,
      }),
    });
  } catch (err) {
    if (err instanceof NonRetryableAiError) {
      throw new Error(err.message);
    }
    emitAiStatus('fallback', 'Gemini is under high demand — generated Objective Bits in Demo Mode.');
    return generateLocalObjectiveBitsSession({
      topicInput: params.topicInput,
      language: params.language,
      difficulty: params.difficulty,
      count: params.count,
    });
  }

  const fallback = generateLocalObjectiveBitsSession({
    topicInput: params.topicInput,
    language: params.language,
    difficulty: params.difficulty,
    count: params.count,
  });

  const detectedTopics =
    raw.explanation?.detectedTopics && raw.explanation.detectedTopics.length > 0
      ? raw.explanation.detectedTopics
      : fallback.explanation.detectedTopics;

  const explanation: ObjectiveExplanationPackage = {
    title: raw.explanation?.title || raw.title || fallback.title,
    overview: raw.explanation?.overview || fallback.explanation.overview,
    detectedTopics,
    topicBreakdowns:
      raw.explanation?.topicBreakdowns && raw.explanation.topicBreakdowns.length > 0
        ? raw.explanation.topicBreakdowns
        : fallback.explanation.topicBreakdowns,
    quickRevisionTakeaways:
      raw.explanation?.quickRevisionTakeaways &&
      raw.explanation.quickRevisionTakeaways.length > 0
        ? raw.explanation.quickRevisionTakeaways
        : fallback.explanation.quickRevisionTakeaways,
  };

  const normalizedQuestions: ObjectiveBitQuestion[] = (raw.questions ?? [])
    .filter((q) => q.question && Array.isArray(q.options) && q.options.length >= 2)
    .map((q, idx) => {
      const options = q.options!.slice(0, 4);
      while (options.length < 4) {
        options.push(`Option ${String.fromCharCode(65 + options.length)}`);
      }
      const correctIndex =
        typeof q.correctIndex === 'number' &&
        q.correctIndex >= 0 &&
        q.correctIndex < options.length
          ? q.correctIndex
          : 0;

      return {
        id: `bit-${Date.now()}-${idx}`,
        topicTag: q.topicTag?.trim() || detectedTopics[idx % detectedTopics.length] || 'General',
        question: q.question!.trim(),
        options,
        correctIndex,
        whyCorrect:
          q.whyCorrect?.trim() ||
          `Option ${String.fromCharCode(65 + correctIndex)} satisfies the core governing principle for this concept.`,
        wrongOptionReasons: buildWrongOptionReasons(
          options,
          correctIndex,
          q.wrongOptionReasons,
          'it conflicts with the core rule or boundary conditions of the topic.'
        ),
      };
    });

  return {
    title: raw.title || explanation.title || fallback.title,
    explanation,
    questions: normalizedQuestions.length > 0 ? normalizedQuestions : fallback.questions,
  };
}



