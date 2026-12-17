import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Moon,
  Sun,
  User,
  UserCheck,
} from 'lucide-react';
import {
  evaluatePasswordStrength,
  getInitials,
  isNicknameAvailable,
  listSavedAccounts,
  registerGoogleAccount,
  signInWithNicknamePassword,
  validateNickname,
} from '../lib/profileStorage';
import type { LocalAccountRecord } from '../types/syllabus';
import { MLParticleBackground, type MLTopologyMode } from './MLParticleBackground';
import { PetMascotSvg } from './PetMascotSvg';

interface OnboardingScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (account: LocalAccountRecord, isNewAccount: boolean) => void;
}

type OnboardingTab = 'new' | 'existing';
type NewJoinerStep = 'google' | 'google_picker' | 'profile';

const GoogleLogoSvg: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.17-4.225 1.17-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.04 21.18 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.03c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.25H1.02A11.97 11.97 0 0 0 0 11.71c0 1.93.46 3.76 1.02 5.46l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.65c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.82 1.02 6.86l4.01 3.14c.98-2.94 3.73-5.35 6.97-5.35Z"
    />
  </svg>
);

const QUICK_GOOGLE_ACCOUNTS = [
  {
    name: 'Krishna Sai',
    email: 'tsskrishna0369@gmail.com',
  },
  {
    name: 'Campus Student',
    email: 'student.campus@gmail.com',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  theme,
  onToggleTheme,
  onAuthenticated,
}) => {
  const [activeTab, setActiveTab] = useState<OnboardingTab>('new');
  const [newStep, setNewStep] = useState<NewJoinerStep>('google');

  // Saved accounts on device (for quick sign-in hints & availability checks)
  const [savedAccounts, setSavedAccounts] = useState<LocalAccountRecord[]>([]);

  // Google account state (Step 1 -> Step 2)
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [customGoogleName, setCustomGoogleName] = useState('');
  const [showCustomGoogleForm, setShowCustomGoogleForm] = useState(false);
  const [googleVerifying, setGoogleVerifying] = useState(false);
  const [googlePickerError, setGooglePickerError] = useState('');

  // New Joiner Step 2 (Nickname & Password)
  const [nickname, setNickname] = useState('');
  const [nicknameAvailable, setNicknameAvailable] = useState<boolean | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [registering, setRegistering] = useState(false);

  // Existing Account Sign In
  const [loginNickname, setLoginNickname] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<{
    message: string;
    code?: 'NOT_FOUND' | 'BAD_PASSWORD' | 'NEEDS_PASSWORD_SETUP';
  } | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    listSavedAccounts().then((list) => {
      setSavedAccounts(list);
    });
  }, []);

  const nicknameValidation = useMemo(() => validateNickname(nickname), [nickname]);
  const passwordStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  // Live nickname availability check
  useEffect(() => {
    let active = true;
    if (!nicknameValidation.valid) {
      setNicknameAvailable(null);
      return;
    }
    isNicknameAvailable(nicknameValidation.normalized).then((avail) => {
      if (active) setNicknameAvailable(avail);
    });
    return () => {
      active = false;
    };
  }, [nicknameValidation.valid, nicknameValidation.normalized]);

  // Dynamic background topology syncs smoothly with onboarding state
  const mlMode: MLTopologyMode = useMemo(() => {
    if (activeTab === 'existing') return 'spiral';
    if (newStep === 'profile') return 'clusters';
    return 'network';
  }, [activeTab, newStep]);

  const handleConfirmGoogleSelection = (name: string, email: string) => {
    const cleanEmail = email.trim();
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'Student';
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setGooglePickerError('Enter a valid Google email address.');
      return;
    }
    setGooglePickerError('');
    setGoogleVerifying(true);
    window.setTimeout(() => {
      setGoogleEmail(cleanEmail);
      setGoogleName(cleanName);
      if (!nickname) {
        const suggested = cleanEmail
          .split('@')[0]
          .replace(/[^a-zA-Z0-9._-]/g, '')
          .slice(0, 16);
        if (suggested.length >= 3) {
          setNickname(suggested);
        }
      }
      setGoogleVerifying(false);
      setShowCustomGoogleForm(false);
      setNewStep('profile');
    }, 360);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisterError('');

    if (!nicknameValidation.valid) {
      setRegisterError(nicknameValidation.error || 'Choose a valid nickname.');
      return;
    }
    if (nicknameAvailable === false) {
      setRegisterError('This nickname is already registered. Try "Already Have Account".');
      return;
    }
    if (newPassword.length < 6) {
      setRegisterError('Password must be at least 6 characters long.');
      return;
    }

    setRegistering(true);
    try {
      const created = await registerGoogleAccount({
        googleEmail,
        googleName,
        nickname: nicknameValidation.normalized,
        password: newPassword,
        petColor: 'indigo',
      });
      onAuthenticated(created, true);
    } catch (err) {
      setRegisterError(
        err instanceof Error ? err.message : 'Unable to create account right now.'
      );
    } finally {
      setRegistering(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!loginNickname.trim()) {
      setLoginError({ message: 'Enter your nickname to sign in.' });
      return;
    }

    setSigningIn(true);
    try {
      const result = await signInWithNicknamePassword(loginNickname, loginPassword);
      if (!result.ok) {
        setLoginError({ message: result.message, code: result.code });
        return;
      }
      onAuthenticated(result.account, false);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchTab = (tab: OnboardingTab) => {
    setActiveTab(tab);
    setRegisterError('');
    setLoginError(null);
    setGooglePickerError('');
  };

  return (
    <div className="relative flex min-h-screen w-full max-w-full items-center justify-center overflow-x-hidden bg-[#eaedf2] px-4 pt-16 pb-10 text-slate-900 transition-colors duration-300 dark:bg-[#09090b] dark:text-zinc-100 sm:px-6 sm:py-10">
      {/* Live Interactive ML Particle Cloud Backdrop */}
      <MLParticleBackground mode={mlMode} theme={theme} variant="onboarding" />

      {/* Subtle Light Mode radial focus spotlight */}
      <div
        aria-hidden="true"
        className="light-workspace-spotlight pointer-events-none fixed inset-0 z-0 opacity-100 transition-opacity duration-300 dark:opacity-0"
      />

      {/* Corner Light/Dark Theme Toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle color theme"
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="fixed top-4 right-4 sm:top-5 sm:right-5 z-20 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300/80 bg-[#f5f6f9]/85 px-3 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md transition-all duration-150 hover:bg-[#e5e8f0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-800 dark:bg-[#111115]/85 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        <span className="hidden sm:inline whitespace-nowrap">
          {theme === 'dark' ? 'Light' : 'Dark'}
        </span>
      </button>

      {/* Glassmorphic Floating Entry Card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full min-w-0 max-w-[460px] rounded-2xl border border-slate-300/75 bg-[#f5f6f9]/82 p-5 shadow-2xl shadow-slate-900/10 backdrop-blur-xl transition-colors duration-300 dark:border-zinc-800/85 dark:bg-[#111115]/78 dark:shadow-black/60 sm:p-8"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.28, delay: 0.05 }}
          >
            <PetMascotSvg variant="indigo" size={62} animated />
          </motion.div>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-[28px]">
            SyllabusAI
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Your interactive AI syllabus &amp; exam mastery workspace
          </p>
        </div>

        {/* Two-Option Segmented Entry Switcher */}
        <div
          role="tablist"
          aria-label="Account entry mode"
          className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-300/70 bg-[#e6e9f1]/85 p-1 dark:border-zinc-800/90 dark:bg-[#09090b]/85"
        >
          {(
            [
              { id: 'new', label: 'New Joiner' },
              { id: 'existing', label: 'Already Have Account' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSwitchTab(tab.id)}
                className={`relative z-10 min-w-0 truncate rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer sm:px-3 sm:text-sm ${
                  isActive
                    ? 'text-slate-900 dark:text-zinc-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="onboarding-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg border border-slate-300/75 bg-[#f8f9fc] shadow-sm dark:border-zinc-700/80 dark:bg-zinc-800/95"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Animated Content Area */}
        <div className="mt-6">
          <AnimatePresence mode="wait">
            {activeTab === 'new' ? (
              <motion.div
                key={`new-${newStep}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {newStep === 'google' && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                      <span>Step 1 of 2 · Connect Google account</span>
                      <span className="font-mono tabular-nums">1 / 2</span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                        Start with your Google account
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                        Link your Google identity first, then claim a unique study nickname and password for quick local sign-in.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setNewStep('google_picker')}
                      className="group flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300/90 bg-[#f8f9fc] px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700/90 dark:bg-[#18181d] dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-[#1f1f26] cursor-pointer"
                    >
                      <GoogleLogoSvg className="h-5 w-5 shrink-0" />
                      <span className="whitespace-nowrap">Continue with Google</span>
                      <ArrowRight className="h-4 w-4 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 dark:text-zinc-500" />
                    </button>

                    <p className="text-center text-xs text-slate-500 dark:text-zinc-400">
                      Already created a nickname?{' '}
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('existing')}
                        className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        Sign in here
                      </button>
                    </p>
                  </div>
                )}

                {newStep === 'google_picker' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCustomGoogleForm(false);
                          setGooglePickerError('');
                          setNewStep('google');
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </button>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                        <GoogleLogoSvg className="h-4 w-4" />
                        <span>Google Sign-In</span>
                      </div>
                    </div>

                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-zinc-50">
                        Choose a Google account
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                        to continue to SyllabusAI
                      </p>
                    </div>

                    {googleVerifying ? (
                      <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-slate-300/75 bg-[#e8ebf2]/85 py-8 dark:border-zinc-800 dark:bg-[#09090b]/80">
                        <Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-indigo-400" />
                        <p className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                          Confirming Google account...
                        </p>
                      </div>
                    ) : !showCustomGoogleForm ? (
                      <div className="space-y-2.5">
                        {QUICK_GOOGLE_ACCOUNTS.map((acct) => (
                          <button
                            key={acct.email}
                            type="button"
                            onClick={() => handleConfirmGoogleSelection(acct.name, acct.email)}
                            className="flex w-full items-center gap-3 rounded-xl border border-slate-300/75 bg-[#f8f9fc]/90 px-3.5 py-2.5 text-left transition-all duration-150 hover:border-indigo-400 hover:bg-[#eef1f7] dark:border-zinc-800 dark:bg-[#0d0d10]/90 dark:hover:border-indigo-500/60 dark:hover:bg-[#17171d] cursor-pointer"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                              {getInitials(acct.name)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                                {acct.name}
                              </p>
                              <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                                {acct.email}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                          </button>
                        ))}

                        <button
                          type="button"
                          onClick={() => setShowCustomGoogleForm(true)}
                          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300/90 bg-transparent px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-400 hover:bg-[#e8ebf2]/60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-indigo-500/60 dark:hover:bg-zinc-900/60 cursor-pointer"
                        >
                          <Mail className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span>Use another Google email</span>
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleConfirmGoogleSelection(customGoogleName, customGoogleEmail);
                        }}
                        className="space-y-3"
                      >
                        <div>
                          <label
                            htmlFor="google-custom-name"
                            className="mb-1 block text-xs font-medium text-slate-700 dark:text-zinc-300"
                          >
                            Full Name
                          </label>
                          <input
                            id="google-custom-name"
                            type="text"
                            autoFocus
                            value={customGoogleName}
                            onChange={(e) => setCustomGoogleName(e.target.value)}
                            placeholder="e.g., Sai Krishna"
                            className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="google-custom-email"
                            className="mb-1 block text-xs font-medium text-slate-700 dark:text-zinc-300"
                          >
                            Google Email
                          </label>
                          <input
                            id="google-custom-email"
                            type="email"
                            required
                            value={customGoogleEmail}
                            onChange={(e) => setCustomGoogleEmail(e.target.value)}
                            placeholder="name@gmail.com"
                            className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                          />
                        </div>

                        {googlePickerError && (
                          <p className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {googlePickerError}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setShowCustomGoogleForm(false);
                              setGooglePickerError('');
                            }}
                            className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            Choose preset
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                          >
                            Confirm Google Account
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {newStep === 'profile' && (
                  <form onSubmit={handleCreateAccount} className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                      <span>Step 2 of 2 · Create profile</span>
                      <span className="font-mono tabular-nums">2 / 2</span>
                    </div>

                    {/* Confirmed Google Account Strip */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/75 bg-[#e6e9f1]/85 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-[#09090b]/85">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                          {getInitials(googleName || googleEmail)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                              {googleName}
                            </p>
                            <GoogleLogoSvg className="h-3.5 w-3.5 shrink-0" />
                          </div>
                          <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                            {googleEmail}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNewStep('google_picker')}
                        className="shrink-0 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                      >
                        Change
                      </button>
                    </div>

                    {/* Enter Nickname */}
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor="new-nickname-input"
                          className="text-xs font-semibold text-slate-800 dark:text-zinc-200"
                        >
                          Enter Nickname
                        </label>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 truncate max-w-[170px]">
                          {nicknameValidation.handlePreview}
                        </span>
                      </div>
                      <div className="relative">
                        <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        <input
                          id="new-nickname-input"
                          type="text"
                          autoFocus
                          maxLength={24}
                          value={nickname}
                          onChange={(e) => {
                            setNickname(e.target.value);
                            setRegisterError('');
                          }}
                          placeholder="e.g., ssk@369"
                          className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                        />
                      </div>
                      <div className="mt-1.5 min-h-[18px] text-[11px]">
                        {nickname.trim() ? (
                          !nicknameValidation.valid ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              {nicknameValidation.error}
                            </span>
                          ) : nicknameAvailable === false ? (
                            <span className="flex items-center justify-between gap-2 text-rose-600 dark:text-rose-400">
                              <span>Nickname already taken</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setLoginNickname(nicknameValidation.normalized);
                                  handleSwitchTab('existing');
                                }}
                                className="font-semibold underline cursor-pointer"
                              >
                                Sign in instead
                              </button>
                            </span>
                          ) : nicknameAvailable === true ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Handle available
                            </span>
                          ) : null
                        ) : (
                          <span className="text-slate-500 dark:text-zinc-400">
                            3–24 characters · letters, numbers, @, ., _, -
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Create Password */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label
                          htmlFor="new-password-input"
                          className="text-xs font-semibold text-slate-800 dark:text-zinc-200"
                        >
                          Create Password
                        </label>
                        {newPassword.length > 0 && (
                          <span
                            className={`text-[11px] font-semibold ${
                              passwordStrength.score === 3
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : passwordStrength.score === 2
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {passwordStrength.label}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        <input
                          id="new-password-input"
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            setRegisterError('');
                          }}
                          placeholder="Minimum 6 characters"
                          className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((s) => !s)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* 3-segment strength bar */}
                      <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
                        {[1, 2, 3].map((level) => {
                          const active = passwordStrength.score >= level;
                          const colorClass =
                            passwordStrength.score === 3
                              ? 'bg-emerald-500'
                              : passwordStrength.score === 2
                              ? 'bg-amber-500'
                              : 'bg-rose-500';
                          return (
                            <span
                              key={level}
                              className={`h-1.5 rounded-full transition-colors duration-200 ${
                                active ? colorClass : 'bg-slate-300/70 dark:bg-zinc-800'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {registerError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-rose-300/80 bg-rose-50/90 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{registerError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={
                        registering ||
                        !nicknameValidation.valid ||
                        nicknameAvailable === false ||
                        newPassword.length < 6
                      }
                      className="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-xs sm:px-5 sm:text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                    >
                      {registering ? (
                        <>
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          <span>Creating workspace...</span>
                        </>
                      ) : (
                        <>
                          <span className="truncate">Create Account &amp; Enter Workspace</span>
                          <ArrowRight className="h-4 w-4 shrink-0" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </motion.div>
            ) : (
              <motion.form
                key="existing"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleSignIn}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-50">
                    Welcome back
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-zinc-400">
                    Sign in with your nickname and password to restore your syllabi, streak, and study progress.
                  </p>
                </div>

                {/* Nickname Field */}
                <div>
                  <label
                    htmlFor="login-nickname-input"
                    className="mb-1 block text-xs font-semibold text-slate-800 dark:text-zinc-200"
                  >
                    Nickname
                  </label>
                  <div className="relative">
                    <UserCheck className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    <input
                      id="login-nickname-input"
                      type="text"
                      autoFocus
                      value={loginNickname}
                      onChange={(e) => {
                        setLoginNickname(e.target.value);
                        setLoginError(null);
                      }}
                      placeholder="e.g., ssk@369"
                      className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <label
                    htmlFor="login-password-input"
                    className="mb-1 block text-xs font-semibold text-slate-800 dark:text-zinc-200"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    <input
                      id="login-password-input"
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setLoginError(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-300/80 bg-[#e8ebf2]/90 py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-[#f8f9fc] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-[#0d0d10]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((s) => !s)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Friendly Inline Error */}
                {loginError && (
                  <div
                    role="alert"
                    className="flex flex-col gap-1.5 rounded-xl border border-rose-300/80 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{loginError.message}</span>
                    </div>
                    {loginError.code === 'NOT_FOUND' && (
                      <button
                        type="button"
                        onClick={() => handleSwitchTab('new')}
                        className="self-start pl-6 font-semibold text-indigo-700 underline dark:text-indigo-300 cursor-pointer"
                      >
                        Switch to New Joiner
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      Sign In
                    </>
                  )}
                </button>

                {/* Quick-fill saved local nicknames on this device */}
                {savedAccounts.length > 0 && (
                  <div className="border-t border-slate-300/65 pt-3 dark:border-zinc-800/80">
                    <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                      Saved on this device:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {savedAccounts.slice(0, 4).map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setLoginNickname(acc.nickname);
                            setLoginError(null);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                            loginNickname.trim().toLowerCase() === acc.nicknameKey
                              ? 'border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-500/70 dark:bg-indigo-950/60 dark:text-indigo-300'
                              : 'border-slate-300/75 bg-[#e8ebf2]/85 text-slate-700 hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b]/85 dark:text-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <span>{acc.nickname}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
