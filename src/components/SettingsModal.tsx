import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  User,
  X,
  Youtube,
} from 'lucide-react';
import type { AppSettings, LocalAccountRecord } from '../types/syllabus';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  hasServerGeminiKey: boolean;
  activeAccount?: LocalAccountRecord | null;
  onSave: (next: AppSettings) => void;
  onSignOut?: () => void;
  onUpdatePassword?: (newPassword: string) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  hasServerGeminiKey,
  activeAccount,
  onSave,
  onSignOut,
  onUpdatePassword,
}) => {
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey);
  const [youtubeApiKey, setYoutubeApiKey] = useState(settings.youtubeApiKey);
  const [demoMode, setDemoMode] = useState(settings.demoMode);
  const [theme, setTheme] = useState<'light' | 'dark'>(settings.theme);
  const [showGemini, setShowGemini] = useState(false);
  const [showYoutube, setShowYoutube] = useState(false);

  const [showPasswordEditor, setShowPasswordEditor] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setGeminiApiKey(settings.geminiApiKey);
      setYoutubeApiKey(settings.youtubeApiKey);
      setDemoMode(settings.demoMode);
      setTheme(settings.theme);
      setShowPasswordEditor(false);
      setNewPassword('');
      setPasswordStatus('');
    }
  }, [isOpen, settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      geminiApiKey: geminiApiKey.trim(),
      youtubeApiKey: youtubeApiKey.trim(),
      demoMode,
      theme,
    });
    onClose();
  };

  const handleSavePassword = async () => {
    if (!onUpdatePassword) return;
    if (newPassword.length < 6) {
      setPasswordStatus('Password must be at least 6 characters.');
      return;
    }
    await onUpdatePassword(newPassword);
    setNewPassword('');
    setShowPasswordEditor(false);
    setPasswordStatus('Password updated.');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-300/75 bg-[#f5f6f9] p-4 sm:p-6 shadow-xl dark:border-zinc-800 dark:bg-[#111115]"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-300/75 dark:border-zinc-800">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
                  Workspace Settings
                </h2>
                <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
                  Account, appearance, and API keys stored locally in your browser.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-[#e5e8f0] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {/* Account & Session */}
              {activeAccount && (
                <div className="rounded-xl border border-slate-300/75 bg-[#e6e9f1]/85 p-4 dark:border-zinc-800 dark:bg-[#09090b]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                        {activeAccount.avatarInitials || <User className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                          {activeAccount.nickname}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                          {activeAccount.email
                            ? activeAccount.email
                            : activeAccount.isLegacyMigrated && !activeAccount.passwordHash
                            ? 'Migrated local account · No password set yet'
                            : 'Local study account'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onUpdatePassword && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordEditor((s) => !s);
                            setPasswordStatus('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-[#f8f9fc] px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#dfe4ed] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap cursor-pointer"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {activeAccount.passwordHash ? 'Password' : 'Set Password'}
                        </button>
                      )}
                      {onSignOut && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSignOut();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/80 bg-rose-50/90 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/60 whitespace-nowrap cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sign Out / Switch
                        </button>
                      )}
                    </div>
                  </div>

                  {showPasswordEditor && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-300/70 pt-3 dark:border-zinc-800">
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-300/80 bg-[#f8f9fc] px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#111115] dark:text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={handleSavePassword}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save Password
                      </button>
                    </div>
                  )}

                  {passwordStatus && (
                    <p className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {passwordStatus}
                    </p>
                  )}
                </div>
              )}

              {/* Demo Mode Switch */}
              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-300/75 bg-[#e6e9f1]/85 p-4 dark:border-zinc-800 dark:bg-[#09090b]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Built-in Demo Mode</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Explore complete college syllabi, structured notes, Mermaid diagrams, quizzes, and curated video guides without needing external API keys.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={demoMode}
                  onClick={() => setDemoMode((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    demoMode
                      ? 'bg-indigo-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      demoMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Gemini API Key */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label
                    htmlFor="gemini-key-input"
                    className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    Gemini API Key
                  </label>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {hasServerGeminiKey ? 'Server key active (optional override)' : 'Optional if using Demo Mode'}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="gemini-key-input"
                    type={showGemini ? 'text' : 'password'}
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-3.5 py-2.5 pr-11 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGemini((s) => !s)}
                    aria-label={showGemini ? 'Hide Gemini key' : 'Show Gemini key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showGemini ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* YouTube Data API v3 Key */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                  <label
                    htmlFor="youtube-key-input"
                    className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    <Youtube className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    YouTube Data API v3 Key
                  </label>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Optional · Falls back to curated guides
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="youtube-key-input"
                    type={showYoutube ? 'text' : 'password'}
                    value={youtubeApiKey}
                    onChange={(e) => setYoutubeApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-3.5 py-2.5 pr-11 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowYoutube((s) => !s)}
                    aria-label={showYoutube ? 'Hide YouTube key' : 'Show YouTube key'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showYoutube ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Appearance */}
              <div>
                <span className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                  Appearance
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#e2e6ee] p-1 dark:bg-[#09090b]">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      theme === 'light'
                        ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="h-4 w-4" />
                    Light Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="h-4 w-4" />
                    Dark Mode
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-300/75 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-[#e5e8f0] dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap cursor-pointer"
                >
                  <Monitor className="h-4 w-4" />
                  Save Settings
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

