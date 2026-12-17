import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  acceptFriendRequestServer,
  checkNicknameAvailabilityServer,
  deleteCourseForAccountServer,
  deleteObjectiveBitsForAccountServer,
  getFriendsSocialStateServer,
  getWorkspaceForAccountServer,
  loginWithNicknamePasswordServer,
  markFriendNotificationsReadServer,
  registerAccountServer,
  removeFriendForAccountServer,
  removeFriendRequestServer,
  revokeSessionToken,
  sanitizeAccount,
  saveCourseForAccountServer,
  saveObjectiveBitsForAccountServer,
  sendFriendRequestServer,
  updateAccountPasswordServer,
  updateAccountProfileAndActiveCourseServer,
  verifySessionToken,
} from './server/authStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const MODEL_CHAIN = [PRIMARY_MODEL, FALLBACK_MODEL] as const;
const RETRY_BACKOFF_MS = [1000, 2000, 4000] as const;
const GEMINI_TIMEOUT_MS = 35000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    status === 400 ||
    status === 401 ||
    status === 403
  ) {
    return false;
  }

  return (
    status === 503 ||
    status === 429 ||
    status === 502 ||
    status === 504 ||
    status === 500 ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('resource_exhausted') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed') ||
    msg.includes('temporarily')
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs = GEMINI_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini request timed out (504).')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  requestFactory: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  let lastError: unknown;

  for (let mIdx = 0; mIdx < MODEL_CHAIN.length; mIdx += 1) {
    const model = MODEL_CHAIN[mIdx];
    const maxRetries = mIdx === 0 ? RETRY_BACKOFF_MS.length : 1;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await withTimeout(ai.models.generateContent(requestFactory(model)));
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) {
          throw err;
        }
        if (attempt < maxRetries) {
          const delayMs = RETRY_BACKOFF_MS[attempt] ?? 1000;
          await sleep(delayMs);
        }
      }
    }
  }

  throw lastError ?? new Error('Gemini models temporarily unavailable (503).');
}

function resolveGeminiClient(req: Request): GoogleGenAI | null {
  const customKey = req.header('x-gemini-key')?.trim();
  const apiKey = customKey || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('400')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'Your Gemini API key appears invalid. Please verify it in Settings or switch to Demo Mode.',
    };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Gemini API permission denied. Check your API key permissions in Settings.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Gemini API rate limit or quota exceeded. Switching cleanly or retry in a moment.',
    };
  }
  if (msg.includes('timed out') || msg.includes('504')) {
    return {
      status: 504,
      code: 'MODEL_TIMEOUT',
      message: 'Gemini request timed out under load. Switched or ready to retry.',
    };
  }
  if (msg.includes('UNAVAILABLE') || msg.includes('503') || msg.includes('high demand') || msg.includes('overloaded')) {
    return {
      status: 503,
      code: 'MODEL_BUSY',
      message: 'Gemini is temporarily experiencing high demand. Retry in a moment or switch to Demo Mode.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: msg || 'Failed to generate AI response.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const serverKey = process.env.GEMINI_API_KEY?.trim();
    res.json({
      ok: true,
      hasServerGeminiKey: Boolean(serverKey && serverKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  const requireAuth = (req: Request, res: Response) => {
    const authHeader = req.header('authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return null;
    }
    const verified = verifySessionToken(match[1]);
    if (!verified.valid) {
      res.status(401).json({ ok: false, error: 'Session expired or invalid. Please sign in again.' });
      return null;
    }
    return verified;
  };

  app.get('/api/auth/check-nickname', (req: Request, res: Response) => {
    const nickname = typeof req.query.nickname === 'string' ? req.query.nickname : '';
    const result = checkNicknameAvailabilityServer(nickname);
    res.json(result);
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      googleEmail?: string;
      googleName?: string;
      nickname?: string;
      password?: string;
      petColor?: 'indigo' | 'teal' | 'violet' | 'amber';
    };
    const result = registerAccountServer({
      googleEmail: body.googleEmail ?? '',
      googleName: body.googleName ?? '',
      nickname: body.nickname ?? '',
      password: body.password ?? '',
      petColor: body.petColor,
    });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        code: result.code,
        error: result.message,
      });
      return;
    }
    res.status(201).json({
      ok: true,
      token: result.token,
      account: result.account,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      nickname?: string;
      password?: string;
    };
    const result = loginWithNicknamePasswordServer(
      body.nickname ?? '',
      body.password ?? ''
    );
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        code: result.code,
        error: result.message,
      });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      account: result.account,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.header('authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (match) {
      const verified = verifySessionToken(match[1]);
      if (verified.valid) {
        revokeSessionToken(verified.jti);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    res.json({ ok: true, account: sanitizeAccount(auth.account) });
  });

  app.put('/api/auth/password', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const { newPassword } = (req.body ?? {}) as { newPassword?: string };
    const result = updateAccountPasswordServer(auth.account.id, newPassword ?? '');
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, account: result.account });
  });

  app.put('/api/auth/profile', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = (req.body ?? {}) as {
      profile?: Parameters<typeof updateAccountProfileAndActiveCourseServer>[1]['profile'];
      activeCourseId?: string | null;
      logActivity?: boolean;
    };
    const updated = updateAccountProfileAndActiveCourseServer(auth.account.id, {
      profile: body.profile,
      activeCourseId: body.activeCourseId,
      logActivity: Boolean(body.logActivity),
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: 'Account not found.' });
      return;
    }
    res.json({ ok: true, account: updated });
  });

  app.get('/api/user/workspace', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const workspace = getWorkspaceForAccountServer(auth.account.id);
    res.json({ ok: true, ...workspace });
  });

  app.put('/api/user/courses/:courseId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const course = req.body as Parameters<typeof saveCourseForAccountServer>[1];
    if (!course || course.id !== req.params.courseId) {
      res.status(400).json({ ok: false, error: 'Course ID mismatch.' });
      return;
    }
    const result = saveCourseForAccountServer(auth.account.id, course);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, course: result.course });
  });

  app.delete('/api/user/courses/:courseId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    deleteCourseForAccountServer(auth.account.id, req.params.courseId);
    res.json({ ok: true });
  });

  app.get('/api/user/friends/state', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const state = getFriendsSocialStateServer(auth.account.id);
    res.json({ ok: true, ...state });
  });

  app.post('/api/user/friends/request', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const { friendName } = (req.body ?? {}) as { friendName?: string };
    const result = sendFriendRequestServer(auth.account.id, friendName ?? '');
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        code: result.code,
        error: result.message,
      });
      return;
    }
    res.status(201).json({
      ok: true,
      message: result.message,
      targetName: result.targetName,
      ...result.state,
    });
  });

  app.post('/api/user/friends/requests/:requestId/accept', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const result = acceptFriendRequestServer(auth.account.id, req.params.requestId);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, message: result.message, ...result.state });
  });

  app.delete('/api/user/friends/requests/:requestId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const result = removeFriendRequestServer(auth.account.id, req.params.requestId);
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.message });
      return;
    }
    res.json({ ok: true, ...result.state });
  });

  app.post('/api/user/friends/notifications/read', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const state = markFriendNotificationsReadServer(auth.account.id);
    res.json({ ok: true, ...state });
  });

  app.delete('/api/user/friends/:friendId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const state = removeFriendForAccountServer(auth.account.id, req.params.friendId);
    res.json({ ok: true, ...state });
  });

  app.put('/api/user/objective-bits/:sessionId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const session = req.body as Parameters<typeof saveObjectiveBitsForAccountServer>[1];
    if (!session?.id || session.id !== req.params.sessionId) {
      res.status(400).json({ ok: false, error: 'Session ID mismatch.' });
      return;
    }
    const saved = saveObjectiveBitsForAccountServer(auth.account.id, session);
    res.json({ ok: true, session: saved });
  });

  app.delete('/api/user/objective-bits/:sessionId', (req: Request, res: Response) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    deleteObjectiveBitsForAccountServer(auth.account.id, req.params.sessionId);
    res.json({ ok: true });
  });

  app.post('/api/gemini/parse-syllabus', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const { syllabusText, imageBase64, imageMimeType, subjectHint } = req.body as {
        syllabusText?: string;
        imageBase64?: string;
        imageMimeType?: string;
        subjectHint?: string;
      };

      const promptText = `You are an expert academic curriculum parser for college/university syllabi.
Parse the provided syllabus into a clean, strict hierarchy: Subject -> Units/Modules -> Topics -> Subtopics.
CRITICAL RULES:
1. Preserve the EXACT order of units, topics, and subtopics as written in the source syllabus. Do not omit topics or invent unrelated units.
2. Clean up stray bullet symbols, page numbers, or broken line wraps.
3. If the syllabus groups subtopics under a topic, place them in that topic's "subtopics" array.
4. If subject name is unclear, infer a concise title${subjectHint ? ` (hint: "${subjectHint}")` : ''}.

${syllabusText ? `SYLLABUS TEXT:\n${syllabusText}` : 'Parse the syllabus shown in the attached image.'}`;

      const contents =
        imageBase64 && imageMimeType
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: imageMimeType,
                    data: imageBase64,
                  },
                },
                { text: promptText },
              ],
            }
          : promptText;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjectName: {
                type: Type.STRING,
                description: 'Subject or course title.',
              },
              units: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {
                      type: Type.STRING,
                      description: 'Unit or module title.',
                    },
                    topics: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: {
                            type: Type.STRING,
                            description: 'Topic title.',
                          },
                          subtopics: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                            description: 'Subtopics under this topic.',
                          },
                        },
                        required: ['title', 'subtopics'],
                      },
                    },
                  },
                  required: ['title', 'topics'],
                },
              },
            },
            required: ['subjectName', 'units'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/explain-topic', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    const {
      subjectName,
      unitTitle,
      topicTitle,
      subtopics,
      explanationLanguage,
      referenceChunks,
    } = req.body as {
      subjectName: string;
      unitTitle: string;
      topicTitle: string;
      subtopics: string[];
      explanationLanguage: string;
      referenceChunks?: { pageNumber: number; chapterHint?: string; text: string }[];
    };

    const refSection =
      referenceChunks && referenceChunks.length > 0
        ? `\n\nUPLOADED REFERENCE BOOK EXCERPTS (PRIORITIZE THESE AND CITE CHAPTER/PAGE NUMBERS WHEN USED):\n${referenceChunks
            .map(
              (c) =>
                `--- [Page ${c.pageNumber}${c.chapterHint ? `, ${c.chapterHint}` : ''}] ---\n${c.text}`
            )
            .join('\n\n')}`
        : '';

    const langInstruction =
      explanationLanguage === 'Telugu-English Mix'
        ? 'Write explanations in friendly, crystal-clear Tenglish (Telugu-English mix written cleanly in Roman script, keeping technical terms, formulas, and exam headings in English so students can write exams confidently).'
        : 'Write in clear, crisp, student-friendly academic English.';

    const prompt = `Create a comprehensive, exam-ready college study guide for the following topic:
- Subject: ${subjectName}
- Unit/Module: ${unitTitle}
- Topic: ${topicTitle}
- Subtopics to cover thoroughly: ${subtopics.length > 0 ? subtopics.join(', ') : topicTitle}

Language Preference: ${langInstruction}${refSection}

Structure the Markdown response using these EXACT 9 numbered headings so it renders cleanly:
## 1. Simple Introduction
(Explain intuitively like to a beginner with a real-world analogy.)

## 2. Detailed Concept Explanation
(Clear subheadings covering every subtopic in depth, with code blocks or pseudocode if applicable.)

## 3. Key Formulas & Definitions
(Use Markdown blockquotes \`>\` for highlighted formula/definition cards and LaTeX math \`$...$\` / \`$$...$$\`.)

## 4. Visual Diagram
(Include a valid \`\`\`mermaid\`\`\` flowchart or sequence/architecture diagram with simple node labels without special characters inside brackets, plus a brief explanation.)

## 5. Solved Problems (Step-by-Step)
(Include 1–2 realistic university exam numericals or worked examples with clear Step 1, Step 2, Step 3 solutions.)

## 6. Tricks, Shortcuts & Memory Tips
(Practical exam shortcuts and mnemonics.)

## 7. Common Mistakes Students Make
(Concrete pitfalls to avoid in exams.)

## 8. Important Exam Questions
(Group into **2-Mark Questions**, **5-Mark Questions**, and **10-Mark Questions**.)

## 9. Quick Revision Summary
(5 to 8 punchy bullet points for last-minute revision.)

${referenceChunks && referenceChunks.length > 0 ? 'Remember to explicitly cite the uploaded reference book pages/chapters (e.g., *(Ref Book, Page 42)*) wherever you use its definitions or examples.' : ''}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let streamedAnyText = false;
    let lastError: unknown;

    for (let mIdx = 0; mIdx < MODEL_CHAIN.length; mIdx += 1) {
      const model = MODEL_CHAIN[mIdx];
      const maxRetries = mIdx === 0 ? RETRY_BACKOFF_MS.length : 1;

      if (mIdx > 0 && !streamedAnyText) {
        res.write(`data: ${JSON.stringify({ status: 'Switching to faster Flash model...' })}\n\n`);
      }

      for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
        try {
          if (attempt > 0 && !streamedAnyText) {
            res.write(
              `data: ${JSON.stringify({
                status: `AI busy — retrying (${attempt}/${maxRetries})...`,
              })}\n\n`
            );
          }

          const stream = await withTimeout(
            ai.models.generateContentStream({
              model,
              contents: prompt,
              config: {
                systemInstruction:
                  'You are SyllabusAI, an encouraging senior college tutor. Always produce accurate, well-structured Markdown with clean LaTeX math ($...$ and $$...$$) and valid Mermaid diagrams.',
              },
            })
          );

          for await (const chunk of stream) {
            const text = chunk.text ?? '';
            if (text) {
              streamedAnyText = true;
              res.write(`data: ${JSON.stringify({ text })}\n\n`);
            }
          }
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
          return;
        } catch (err) {
          lastError = err;
          if (streamedAnyText || !isRetryableGeminiError(err)) {
            const formatted = formatGeminiError(err);
            res.write(`data: ${JSON.stringify({ error: formatted.message, code: formatted.code })}\n\n`);
            res.end();
            return;
          }
          if (attempt < maxRetries) {
            const delayMs = RETRY_BACKOFF_MS[attempt] ?? 1000;
            await sleep(delayMs);
          }
        }
      }
    }

    const formatted = formatGeminiError(lastError);
    res.write(`data: ${JSON.stringify({ error: formatted.message, code: formatted.code })}\n\n`);
    res.end();
  });

  app.post('/api/gemini/doubt-chat', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const {
        subjectName,
        unitTitle,
        topicTitle,
        subtopics,
        explanationLanguage,
        question,
        history,
        referenceChunks,
      } = req.body as {
        subjectName: string;
        unitTitle: string;
        topicTitle: string;
        subtopics: string[];
        explanationLanguage: string;
        question: string;
        history: { role: 'user' | 'assistant'; content: string }[];
        referenceChunks?: { pageNumber: number; chapterHint?: string; text: string }[];
      };

      const refContext =
        referenceChunks && referenceChunks.length > 0
          ? `\nReference Book Excerpts:\n${referenceChunks
              .map((c) => `[Page ${c.pageNumber}] ${c.text}`)
              .join('\n')}`
          : '';

      const conversationText = (history ?? [])
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
        .join('\n');

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: `${conversationText ? `Previous conversation:\n${conversationText}\n\n` : ''}Student Question: ${question}`,
        config: {
          systemInstruction: `You are a focused college tutor answering doubts STRICTLY in the context of:
Subject: ${subjectName}
Unit: ${unitTitle}
Topic: ${topicTitle} (${subtopics.join(', ')})
Language style: ${explanationLanguage === 'Telugu-English Mix' ? 'Friendly Telugu-English Mix (Roman script) with English technical terms.' : 'Clear academic English.'}
If the student asks something completely unrelated to "${topicTitle}" or "${subjectName}", gently steer them back to the current topic. Keep answers concise, clear, and use examples or math where helpful.${refContext}`,
        },
      }));

      res.json({ answer: response.text ?? 'Sorry, I could not generate a response.' });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/unit-quiz', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const { subjectName, unitTitle, topics } = req.body as {
        subjectName: string;
        unitTitle: string;
        topics: { title: string; subtopics: string[] }[];
      };

      const prompt = `Generate 5 high-quality college exam multiple-choice questions (MCQs) for:
Subject: ${subjectName}
Unit: ${unitTitle}
Topics covered:
${topics.map((t, i) => `${i + 1}. ${t.title} (${t.subtopics.join(', ')})`).join('\n')}

Make questions test conceptual understanding, edge cases, and problem-solving rather than trivial trivia. Provide 4 distinct options per question and a concise 1-2 sentence explanation.`;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
                topicTitle: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanation', 'topicTitle'],
            },
          },
        },
      }));

      const raw = (response.text ?? '[]').trim();
      const questions = JSON.parse(raw);
      res.json({ questions });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/help-desk', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured.',
      });
      return;
    }

    try {
      const { question, studentName, currentView, activeCourseName, activeTopicTitle } = req.body as {
        question: string;
        studentName?: string;
        currentView?: string;
        activeCourseName?: string;
        activeTopicTitle?: string;
      };

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: `Student (${studentName || 'Student'}) is currently on "${currentView || 'landing'}"${
          activeCourseName ? ` studying "${activeCourseName}"` : ''
        }${activeTopicTitle ? ` (topic: "${activeTopicTitle}")` : ''}.
Question: ${question}`,
        config: {
          systemInstruction: `You are Buddy, the friendly floating pet AI Help Desk inside SyllabusAI.
Always answer in very simple, clear, encouraging English (2-4 short sentences max).
You can help with:
1. Quick study explanations on any college topic.
2. Navigating the app:
   - "setup": paste syllabus or upload PDF/image
   - "dashboard": view notes, videos, and progress bar
   - "friends": check daily streak or add/view friends
   - "settings": add Gemini or YouTube API key, or toggle Demo Mode
    - "quiz": take a quick unit MCQ quiz
   - "notebooklm": open NotebookLM Studio to generate long-form Deep Video Explainers, PDF Study Packs, or PPT slide decks
   - "recommended_popular": open a top Most Searched student syllabus (Computer Networks)
Pick the best matching suggestedTarget from ["none", "setup", "dashboard", "friends", "settings", "quiz", "notebooklm", "recommended_popular"].`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              suggestedTarget: { type: Type.STRING },
            },
            required: ['answer', 'suggestedTarget'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as { answer?: string; suggestedTarget?: string };
      res.json({
        answer: parsed.answer || 'I am here to help! Ask me about any topic or ask where to go next.',
        suggestedTarget: parsed.suggestedTarget || 'none',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/notebooklm-video', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const {
        subjectName,
        partLabel,
        partTitle,
        topics,
        explanationLanguage,
        referenceChunks,
      } = req.body as {
        subjectName: string;
        partLabel: string;
        partTitle: string;
        topics: { topicId: string; title: string; subtopics: string[]; unitTitle: string }[];
        explanationLanguage: string;
        referenceChunks?: { pageNumber: number; chapterHint?: string; text: string }[];
      };

      const refSection =
        referenceChunks && referenceChunks.length > 0
          ? `\n\nUPLOADED REFERENCE TEXTBOOK EXCERPTS (CITE PAGES WHERE RELEVANT):\n${referenceChunks
              .map((c) => `[Page ${c.pageNumber}${c.chapterHint ? `, ${c.chapterHint}` : ''}] ${c.text}`)
              .join('\n\n')}`
          : '';

      const langNote =
        explanationLanguage === 'Telugu-English Mix'
          ? 'Write narrationScript and explanations in friendly Telugu-English mix (Roman script) while keeping technical terms and headings in clear English.'
          : 'Write narrationScript and explanations in crisp, engaging, deeply clear academic English.';

      const prompt = `Create a LONG-FORM, IN-DEPTH NotebookLM Deep Video Explainer script & storyboard for:
Subject: ${subjectName}
Syllabus Scope: ${partLabel} — ${partTitle}

CRITICAL REQUIREMENTS:
1. DO NOT create a short 3–4 minute summary cut! Produce a thorough, lecture-grade deep explainer with 6 to 10 minutes per chapter so students genuinely master every point without skipping depth.
2. Follow the EXACT verified syllabus topic order below and create AT LEAST ONE comprehensive chapter per listed topic (preserving exact topicId and topicTitle):
${topics
  .map(
    (t, i) =>
      `${i + 1}. [topicId="${t.topicId}"] ${t.title} (Unit: ${t.unitTitle}) — Subtopics: ${
        t.subtopics.length > 0 ? t.subtopics.join(', ') : t.title
      }`
  )
  .join('\n')}
3. For EVERY chapter, cover:
   - First-principles intuition
   - Step-by-step walkthrough covering all subtopics
   - Concrete worked example or numerical trace
   - Clean whiteboard visual bullets + valid simple Mermaid flowchart/diagram (no parentheses or quotes inside node labels if avoidable)
   - High-yield university exam takeaways
   - A full spoken lecture-style narrationScript (140–220 words per chapter)
4. ${langNote}${refSection}`;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topicId: { type: Type.STRING },
                    topicTitle: { type: Type.STRING },
                    title: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    visualType: { type: Type.STRING },
                    visualHeading: { type: Type.STRING },
                    visualBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                    mermaidDiagram: { type: Type.STRING },
                    intuition: { type: Type.STRING },
                    stepWalkthrough: { type: Type.ARRAY, items: { type: Type.STRING } },
                    workedExample: { type: Type.STRING },
                    examTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                    narrationScript: { type: Type.STRING },
                  },
                  required: [
                    'topicId',
                    'topicTitle',
                    'title',
                    'durationMinutes',
                    'visualType',
                    'visualHeading',
                    'visualBullets',
                    'intuition',
                    'stepWalkthrough',
                    'workedExample',
                    'examTakeaways',
                    'narrationScript',
                  ],
                },
              },
            },
            required: ['title', 'subtitle', 'chapters'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      res.json(JSON.parse(raw));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/notebooklm-pdf', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const {
        subjectName,
        partLabel,
        partTitle,
        topics,
        explanationLanguage,
        referenceChunks,
      } = req.body as {
        subjectName: string;
        partLabel: string;
        partTitle: string;
        topics: { topicId: string; title: string; subtopics: string[]; unitTitle: string }[];
        explanationLanguage: string;
        referenceChunks?: { pageNumber: number; chapterHint?: string; text: string }[];
      };

      const refSection =
        referenceChunks && referenceChunks.length > 0
          ? `\n\nUPLOADED REFERENCE BOOK EXCERPTS (CITE PAGES):\n${referenceChunks
              .map((c) => `[Page ${c.pageNumber}${c.chapterHint ? `, ${c.chapterHint}` : ''}] ${c.text}`)
              .join('\n\n')}`
          : '';

      const prompt = `Generate a structured, print-ready NotebookLM PDF Study Pack strictly following the verified syllabus order:
Subject: ${subjectName}
Scope: ${partLabel} — ${partTitle}
Style: ${explanationLanguage === 'Telugu-English Mix' ? 'Friendly Telugu-English mix (Roman script) with crisp English technical terms' : 'Academic exam-ready English'}.

Verified Topics (in exact order):
${topics
  .map(
    (t, i) =>
      `${i + 1}. ${t.title} (${t.unitTitle}) — Subtopics: ${
        t.subtopics.length > 0 ? t.subtopics.join(', ') : t.title
      }`
  )
  .join('\n')}

Produce:
- executiveOverview: concise synthesis of how all topics in this scope connect.
- sections: 1 comprehensive section per listed topic in exact order, including rich coreNotesMarkdown (covering subtopics with LaTeX math where helpful), keyFormulasAndTerms, workedExampleMarkdown (step-by-step solved problem), and examQuestions (2M/5M/10M).
- revisionChecklist: 6–10 crisp final revision bullets.${refSection}`;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              executiveOverview: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    topicTitle: { type: Type.STRING },
                    coreNotesMarkdown: { type: Type.STRING },
                    keyFormulasAndTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
                    workedExampleMarkdown: { type: Type.STRING },
                    examQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    referenceCitation: { type: Type.STRING },
                  },
                  required: [
                    'heading',
                    'topicTitle',
                    'coreNotesMarkdown',
                    'keyFormulasAndTerms',
                    'workedExampleMarkdown',
                    'examQuestions',
                  ],
                },
              },
              revisionChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'subtitle', 'executiveOverview', 'sections', 'revisionChecklist'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      res.json(JSON.parse(raw));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/notebooklm-ppt', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const {
        subjectName,
        partLabel,
        partTitle,
        topics,
        explanationLanguage,
        referenceChunks,
      } = req.body as {
        subjectName: string;
        partLabel: string;
        partTitle: string;
        topics: { topicId: string; title: string; subtopics: string[]; unitTitle: string }[];
        explanationLanguage: string;
        referenceChunks?: { pageNumber: number; chapterHint?: string; text: string }[];
      };

      const refSection =
        referenceChunks && referenceChunks.length > 0
          ? `\n\nREFERENCE EXCERPTS:\n${referenceChunks
              .map((c) => `[Page ${c.pageNumber}] ${c.text}`)
              .join('\n\n')}`
          : '';

      const prompt = `Create a structured NotebookLM PPT / Slide Deck strictly aligned with the verified syllabus order:
Subject: ${subjectName}
Scope: ${partLabel} — ${partTitle}
Notes Style: ${explanationLanguage === 'Telugu-English Mix' ? 'English slide bullets + friendly Telugu-English mix speakerNotes' : 'Clear academic English slides and speakerNotes'}.

Verified Topics (in exact order):
${topics
  .map(
    (t, i) =>
      `${i + 1}. ${t.title} — Subtopics: ${
        t.subtopics.length > 0 ? t.subtopics.join(', ') : t.title
      }`
  )
  .join('\n')}

Structure slides cleanly:
1. Title slide (layout: "title")
2. Syllabus Roadmap slide (layout: "roadmap")
3. 1–2 thorough slides per verified topic in exact order (layouts: "concept", "formula", or "example") with crisp visual bulletPoints (4–5 concise points), highlightCallout (formula/key rule), and detailed teaching speakerNotes.
4. Final Summary & Exam Strategy slide (layout: "summary").${refSection}`;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              slides: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slideNumber: { type: Type.INTEGER },
                    partLabel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    layout: { type: Type.STRING },
                    bulletPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    highlightCallout: { type: Type.STRING },
                    speakerNotes: { type: Type.STRING },
                  },
                  required: ['slideNumber', 'partLabel', 'title', 'layout', 'bulletPoints', 'speakerNotes'],
                },
              },
            },
            required: ['title', 'subtitle', 'slides'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      res.json(JSON.parse(raw));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  app.post('/api/gemini/objective-bits', async (req: Request, res: Response) => {
    const ai = resolveGeminiClient(req);
    if (!ai) {
      res.status(400).json({
        code: 'MISSING_API_KEY',
        error: 'No Gemini API key configured. Add one in Settings or enable Demo Mode.',
      });
      return;
    }

    try {
      const { topicInput, language, difficulty, count } = req.body as {
        topicInput: string;
        language: string;
        difficulty: string;
        count: number;
      };

      const safeCount = Math.min(20, Math.max(5, Number(count) || 10));
      const langInstruction =
        language === 'English'
          ? 'Write everything (overview, definitions, concepts, questions, options, whyCorrect, and wrongOptionReasons) in crystal-clear academic English.'
          : `Write ALL explanations, definitions, takeaways, questions, options, whyCorrect reasoning, and wrongOptionReasons naturally in ${language} (using clean ${language} script, while keeping standard technical terms/formulas in English in parentheses where helpful for exam clarity).`;

      const prompt = `You are an expert exam preparation coach creating an "Objective Bits Preparation" session.

USER INPUT (Single Topic OR Pasted Syllabus / Topic List):
"""
${topicInput}
"""

SETTINGS:
- Preferred Language: ${language}
- Difficulty Level: ${difficulty}
- Exact Objective Bit Count: ${safeCount}

REQUIREMENTS:
1. ${langInstruction}
2. Parse the user's input into clean, ordered "detectedTopics" (1 topic if single topic entered, or multiple topics if a syllabus/list was pasted).
3. STEP 1 — CONCEPT EXPLANATION FIRST ("explanation"):
   - "title": concise title summarizing the input.
   - "overview": clear introduction summarizing what will be mastered in ${language}.
   - "topicBreakdowns": 1 structured entry per detected topic covering:
     - "topicTitle"
     - "definition" (clear beginner-friendly definition in ${language})
     - "coreConcepts" (3-5 crisp key points in ${language})
     - "formulasAndRules" (key formulas, rules, or laws; empty array if purely conceptual)
     - "examTakeaway" (high-yield shortcut/rule in ${language})
   - "quickRevisionTakeaways": 3-5 final revision takeaways in ${language}.
   - "detectedTopics": array of the exact topic strings.
4. STEP 2 — OBJECTIVE BITS ("questions"):
   - Generate EXACTLY ${safeCount} distinct multiple-choice questions strictly grounded in the entered topics and the explanation above, distributed across "detectedTopics".
   - Each question must set "topicTag" to one of the strings in "detectedTopics".
   - Provide 4 distinct "options" (array of 4 strings) and exact "correctIndex" (0, 1, 2, or 3).
   - "whyCorrect": clear, conceptual step-by-step explanation in ${language} explaining WHY the correct option is right.
   - "wrongOptionReasons": array covering EVERY incorrect option index (the 3 indices != correctIndex), each with:
     - "optionIndex" (integer 0..3)
     - "optionLabel" ("A", "B", "C", or "D")
     - "reason": clear explanation in ${language} of WHY that specific option is wrong and what misconception/trap it represents.`;

      const response = await generateContentWithRetry(ai, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              explanation: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  overview: { type: Type.STRING },
                  detectedTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                  topicBreakdowns: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        topicTitle: { type: Type.STRING },
                        definition: { type: Type.STRING },
                        coreConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                        formulasAndRules: { type: Type.ARRAY, items: { type: Type.STRING } },
                        examTakeaway: { type: Type.STRING },
                      },
                      required: [
                        'topicTitle',
                        'definition',
                        'coreConcepts',
                        'formulasAndRules',
                        'examTakeaway',
                      ],
                    },
                  },
                  quickRevisionTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'title',
                  'overview',
                  'detectedTopics',
                  'topicBreakdowns',
                  'quickRevisionTakeaways',
                ],
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topicTag: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    whyCorrect: { type: Type.STRING },
                    wrongOptionReasons: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          optionIndex: { type: Type.INTEGER },
                          optionLabel: { type: Type.STRING },
                          reason: { type: Type.STRING },
                        },
                        required: ['optionIndex', 'optionLabel', 'reason'],
                      },
                    },
                  },
                  required: [
                    'topicTag',
                    'question',
                    'options',
                    'correctIndex',
                    'whyCorrect',
                    'wrongOptionReasons',
                  ],
                },
              },
            },
            required: ['title', 'explanation', 'questions'],
          },
        },
      }));

      const raw = (response.text ?? '{}').trim();
      res.json(JSON.parse(raw));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SyllabusAI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
