import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ReferenceChunk } from '../types/syllabus';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  fullText: string;
  pageCount: number;
  chunks: ReferenceChunk[];
}

export async function extractTextFromPdf(
  file: File,
  onProgress?: (percent: number) => void
): Promise<PdfExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    verbosity: pdfjsLib.VerbosityLevel.ERRORS,
  });
  const pdf = await loadingTask.promise;

  try {
    const pageCount = pdf.numPages;

    const pageTexts: string[] = [];
    const chunks: ReferenceChunk[] = [];
    let currentChapterHint = '';

    const maxPagesToProcess = Math.min(pageCount, 120);

    for (let pageNum = 1; pageNum <= maxPagesToProcess; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const strings = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();

      if (pageText) {
        pageTexts.push(`[Page ${pageNum}]\n${pageText}`);

        const chapterMatch = pageText.match(/(?:Chapter|Module|Unit)\s+\d+[:.\-\s]+[A-Za-z0-9\s,&-]{3,50}/i);
        if (chapterMatch) {
          currentChapterHint = chapterMatch[0].trim();
        }

        // Break long pages into ~1100 char overlapping chunks for fast client-side retrieval
        const chunkSize = 1100;
        for (let i = 0; i < pageText.length; i += 900) {
          const slice = pageText.slice(i, i + chunkSize).trim();
          if (slice.length > 60) {
            chunks.push({
              id: `p${pageNum}_c${i}`,
              pageNumber: pageNum,
              chapterHint: currentChapterHint || undefined,
              text: slice,
            });
          }
        }
      }

      if (onProgress) {
        onProgress(Math.round((pageNum / maxPagesToProcess) * 100));
      }
    }

    return {
      fullText: pageTexts.join('\n\n'),
      pageCount,
      chunks,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function findRelevantReferenceChunks(
  chunks: ReferenceChunk[] | undefined,
  topicTitle: string,
  subtopics: string[],
  maxChunks = 4
): ReferenceChunk[] {
  if (!chunks || chunks.length === 0) return [];

  const stopWords = new Set([
    'and', 'the', 'of', 'in', 'to', 'for', 'with', 'on', 'by', 'an', 'a', 'is', 'are', 'introduction', 'overview', 'basics', 'using',
  ]);

  const queryTerms = `${topicTitle} ${subtopics.join(' ')}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));

  if (queryTerms.length === 0) return chunks.slice(0, maxChunks);

  const scored = chunks.map((chunk) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    for (const term of queryTerms) {
      if (lower.includes(term)) {
        score += term.length > 5 ? 3 : 2;
      }
    }
    if (lower.includes(topicTitle.toLowerCase())) {
      score += 8;
    }
    return { chunk, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxChunks)
    .map((item) => item.chunk);
}
