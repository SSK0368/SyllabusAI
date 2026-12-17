import React, { useState } from 'react';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import type { DoubtMessage } from '../types/syllabus';
import { MarkdownRenderer } from './MarkdownRenderer';

interface DoubtChatBoxProps {
  topicTitle: string;
  messages: DoubtMessage[];
  isSending: boolean;
  theme: 'light' | 'dark';
  onSend: (question: string) => void;
}

const STARTER_PROMPTS = [
  'Explain this with an everyday analogy',
  'Give a crisp 5-mark exam answer structure',
  'What edge cases do students miss here?',
];

export const DoubtChatBox: React.FC<DoubtChatBoxProps> = ({
  topicTitle,
  messages,
  isSending,
  theme,
  onSend,
}) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    onSend(trimmed);
  };

  return (
    <section className="mt-10 rounded-2xl border border-slate-300/75 bg-[#e6e9f1]/85 p-5 dark:border-zinc-800 dark:bg-[#111115]/95">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-300/75 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Ask a Doubt · {topicTitle}
          </h3>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Scoped to current topic
        </span>
      </div>

      {messages.length === 0 ? (
        <div className="py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Stuck on a formula, derivation step, or exam question? Ask below or pick a quick prompt:
          </p>
          <div className="flex flex-wrap gap-2">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending}
                onClick={() => onSend(prompt)}
                className="rounded-lg border border-slate-300/80 bg-[#f5f6f9] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-300 dark:hover:border-indigo-500/60 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3.5 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-indigo-600 text-white'
                  : 'mr-auto max-w-[95%] border border-slate-300/75 bg-[#f5f6f9] text-slate-800 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-200'
              }`}
            >
              {msg.role === 'user' ? (
                <p className="whitespace-pre-wrap">{msg.content}</p>
              ) : (
                <MarkdownRenderer content={msg.content} theme={theme} />
              )}
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask anything about ${topicTitle}...`}
          className="flex-1 rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Ask
        </button>
      </form>
    </section>
  );
};
