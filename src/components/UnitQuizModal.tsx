import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import type { UnitQuizCache } from '../types/syllabus';

interface UnitQuizModalProps {
  isOpen: boolean;
  unitTitle: string;
  quiz: UnitQuizCache | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onSubmitQuiz: () => void;
  onResetQuiz: () => void;
  onRegenerateQuiz: () => void;
  onContinueDemoMode?: () => void;
}

export const UnitQuizModal: React.FC<UnitQuizModalProps> = ({
  isOpen,
  unitTitle,
  quiz,
  loading,
  error,
  onClose,
  onSelectAnswer,
  onSubmitQuiz,
  onResetQuiz,
  onRegenerateQuiz,
  onContinueDemoMode,
}) => {
  const total = quiz?.questions.length ?? 0;
  const answeredCount = quiz ? Object.keys(quiz.selectedAnswers).length : 0;
  const correctCount =
    quiz && quiz.submitted
      ? quiz.questions.filter((q) => quiz.selectedAnswers[q.id] === q.correctIndex).length
      : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9] shadow-2xl dark:border-zinc-800 dark:bg-[#111115]"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-300/75 px-6 py-4 dark:border-zinc-800">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  Quick Unit Assessment
                </p>
                <h2 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                  {unitTitle}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={loading}
                  onClick={onRegenerateQuiz}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  New Questions
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close quiz modal"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-[#e5e8f0] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
                  <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Generating conceptual MCQs for {unitTitle}...
                  </p>
                </div>
              ) : error ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                  <p className="text-xs leading-relaxed">{error}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {onContinueDemoMode && (
                      <button
                        type="button"
                        onClick={onContinueDemoMode}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        Continue in Demo Mode
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onRegenerateQuiz}
                      className="rounded-lg border border-amber-400 px-3.5 py-2 text-xs font-semibold hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40 cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>
                </div>
              ) : quiz ? (
                <div className="space-y-6">
                  {quiz.submitted && (
                    <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/50">
                      <div>
                        <p className="font-display text-lg font-bold tabular-nums text-indigo-900 dark:text-indigo-100">
                          Score: {correctCount} / {total} ({Math.round((correctCount / total) * 100)}%)
                        </p>
                        <p className="text-xs text-indigo-700 dark:text-indigo-300">
                          Review explanations below to reinforce weak spots.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onResetQuiz}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        Retry Quiz
                      </button>
                    </div>
                  )}

                  {quiz.questions.map((q, qIdx) => {
                    const selected = quiz.selectedAnswers[q.id];
                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-300/75 bg-[#e8ebf2]/55 p-4 dark:border-zinc-800 dark:bg-[#0d0d10]"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-1.5">
                            Q{qIdx + 1}.
                          </span>
                          {q.question}
                        </p>

                        <div className="mt-3 space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = selected === optIdx;
                            const isCorrect = q.correctIndex === optIdx;

                            let optionStyle =
                              'border-slate-300/80 bg-[#f5f6f9] hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b] dark:hover:border-indigo-500/60';
                            if (quiz.submitted) {
                              if (isCorrect) {
                                optionStyle =
                                  'border-teal-500 bg-teal-50 text-teal-900 dark:border-teal-700 dark:bg-teal-950/40 dark:text-teal-200';
                              } else if (isSelected && !isCorrect) {
                                optionStyle =
                                  'border-red-400 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200';
                              }
                            } else if (isSelected) {
                              optionStyle =
                                'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-200';
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quiz.submitted}
                                onClick={() => onSelectAnswer(q.id, optIdx)}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${optionStyle}`}
                              >
                                <span>{opt}</span>
                                {quiz.submitted && isCorrect && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                                )}
                                {quiz.submitted && isSelected && !isCorrect && (
                                  <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {quiz.submitted && (
                          <p className="mt-3 rounded-lg bg-[#e6e9f1] p-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                            <span className="font-semibold">Explanation:</span> {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {quiz && !loading && !quiz.submitted && (
              <div className="flex items-center justify-between border-t border-slate-300/75 px-6 py-4 dark:border-zinc-800">
                <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {answeredCount} of {total} answered
                </span>
                <button
                  type="button"
                  disabled={answeredCount < total}
                  onClick={onSubmitQuiz}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  Check Answers
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
