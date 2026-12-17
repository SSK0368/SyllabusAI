import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { FloatingPetAssistant } from './components/FloatingPetAssistant';
import { FriendsModal } from './components/FriendsModal';
import { LandingPage } from './components/LandingPage';
import { ObjectiveBitsWorkspace } from './components/ObjectiveBitsWorkspace';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SettingsModal } from './components/SettingsModal';
import { SetupWizard } from './components/SetupWizard';
import { StudyDashboard } from './components/StudyDashboard';
import { VerificationPage } from './components/VerificationPage';
import {
  createRecommendedCourse,
  getMostSearchedSyllabi,
  incrementRecommendedSearchCount,
} from './data/demoData';
import {
  type CourseProgressSummary,
  db,
  getCoursesProgressMap,
  loadSettings,
  saveSettings,
  setActiveCourseId,
} from './lib/db';
import {
  acceptFriendRequestForAccount,
  clearLegacyLocalAuthArtifacts,
  deleteCourseForAccount,
  fetchFriendsSocialState,
  getCoursesForAccount,
  hydrateWorkspaceForAccount,
  markFriendNotificationsReadForAccount,
  recordDailyActivityOnProfile,
  removeFriendForAccount,
  removeFriendRequestForAccount,
  saveCourseForAccount,
  sendFriendRequestForAccount,
  signOutCurrentAccount,
  syncAccountProfileAndCourse,
  updateAccountPassword,
} from './lib/profileStorage';
import {
  type AiStatusUpdate,
  checkServerGeminiStatus,
  clearAiStatus,
  subscribeAiStatus,
} from './services/aiService';
import type {
  AppSettings,
  AppView,
  CourseSyllabus,
  FriendNotification,
  FriendProfile,
  FriendRequestItem,
  FriendsSocialState,
  HelpDeskActionTarget,
  LocalAccountRecord,
} from './types/syllabus';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [hasServerGeminiKey, setHasServerGeminiKey] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [activeAccount, setActiveAccount] = useState<LocalAccountRecord | null>(null);
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestItem[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequestItem[]>([]);
  const [friendNotifications, setFriendNotifications] = useState<FriendNotification[]>([]);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);

  const [view, setView] = useState<AppView>('landing');
  const [savedCourses, setSavedCourses] = useState<CourseSyllabus[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, CourseProgressSummary>>({});
  const [searchBoostTick, setSearchBoostTick] = useState(0);
  const [draftCourse, setDraftCourse] = useState<CourseSyllabus | null>(null);
  const [activeCourse, setActiveCourse] = useState<CourseSyllabus | null>(null);
  const [activeTopicTitle, setActiveTopicTitle] = useState<string | undefined>();
  const [quizTriggerCount, setQuizTriggerCount] = useState(0);
  const [notebookLMTriggerCount, setNotebookLMTriggerCount] = useState(0);
  const [aiStatus, setAiStatus] = useState<AiStatusUpdate | null>(null);

  const studentProfile = activeAccount?.profile ?? null;

  useEffect(() => subscribeAiStatus(setAiStatus), []);

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const loadAccountCoursesAndState = useCallback(async (account: LocalAccountRecord) => {
    const courses = await getCoursesForAccount(account);
    setSavedCourses(courses);
    const map = await getCoursesProgressMap(courses);
    setProgressMap(map);

    const lastActiveId = account.activeCourseId;
    if (lastActiveId) {
      const found = courses.find((c) => c.id === lastActiveId);
      if (found) {
        setActiveCourse(found);
        setActiveCourseId(found.id);
        setView('dashboard');
        return;
      }
    }
    setActiveCourse(null);
    setView('landing');
  }, []);

  // Initialize app: check Gemini key status and purge any unowned/legacy localStorage auth artifacts
  useEffect(() => {
    let mounted = true;
    (async () => {
      checkServerGeminiStatus().then((res) => {
        if (mounted) setHasServerGeminiKey(res.hasServerGeminiKey);
      });

      await clearLegacyLocalAuthArtifacts();
      if (mounted) setAuthReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const refreshSavedCourses = useCallback(async () => {
    if (!activeAccount) {
      setSavedCourses([]);
      setProgressMap({});
      return;
    }
    const courses = await getCoursesForAccount(activeAccount);
    setSavedCourses(courses);
    const map = await getCoursesProgressMap(courses);
    setProgressMap(map);
  }, [activeAccount]);

  const refreshProgressMap = useCallback(async () => {
    if (!activeAccount) return;
    const courses = await getCoursesForAccount(activeAccount);
    setSavedCourses(courses);
    const map = await getCoursesProgressMap(courses);
    setProgressMap(map);
  }, [activeAccount]);

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleToggleTheme = () => {
    const nextTheme: 'light' | 'dark' = settings.theme === 'dark' ? 'light' : 'dark';
    handleSaveSettings({ ...settings, theme: nextTheme });
  };

  const applySocialState = useCallback((state: FriendsSocialState) => {
    setFriends(state.friends);
    setIncomingRequests(state.incomingRequests);
    setOutgoingRequests(state.outgoingRequests);
    setFriendNotifications(state.notifications);
  }, []);

  const refreshFriendsSocial = useCallback(async () => {
    if (!activeAccount) return;
    const state = await fetchFriendsSocialState(activeAccount.id);
    if (state) {
      applySocialState(state);
    }
  }, [activeAccount, applySocialState]);

  useEffect(() => {
    if (!activeAccount) return;
    const timer = window.setInterval(() => {
      void refreshFriendsSocial();
    }, 10000);
    const onFocus = () => {
      void refreshFriendsSocial();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [activeAccount, refreshFriendsSocial]);

  const handleAuthenticated = async (account: LocalAccountRecord, isNewAccount: boolean) => {
    setActiveAccount(account);
    setActiveCourse(null);
    setDraftCourse(null);
    setActiveTopicTitle(undefined);
    setActiveCourseId(null);

    if (isNewAccount) {
      await hydrateWorkspaceForAccount(account).catch(() => undefined);
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setFriendNotifications([]);
      setSavedCourses([]);
      setProgressMap({});
      setView('landing');
    } else {
      const workspace = await hydrateWorkspaceForAccount(account).catch(() => ({
        courses: [] as CourseSyllabus[],
        friends: [] as FriendProfile[],
        incomingRequests: [] as FriendRequestItem[],
        outgoingRequests: [] as FriendRequestItem[],
        notifications: [] as FriendNotification[],
        objectiveBits: [],
      }));
      setFriends(workspace.friends);
      setIncomingRequests(workspace.incomingRequests);
      setOutgoingRequests(workspace.outgoingRequests);
      setFriendNotifications(workspace.notifications);
      await loadAccountCoursesAndState(account);
    }
  };

  const handleSignOut = () => {
    void signOutCurrentAccount();
    setActiveAccount(null);
    setActiveCourse(null);
    setDraftCourse(null);
    setActiveTopicTitle(undefined);
    setSavedCourses([]);
    setFriends([]);
    setIncomingRequests([]);
    setOutgoingRequests([]);
    setFriendNotifications([]);
    setProgressMap({});
    setActiveCourseId(null);
    setSettingsOpen(false);
    setFriendsModalOpen(false);
    setView('landing');
  };

  const handleUpdateAccountPassword = async (newPassword: string) => {
    if (!activeAccount) return;
    const updated = await updateAccountPassword(newPassword);
    if (updated) {
      setActiveAccount(updated);
    }
  };

  const handleActivityLogged = useCallback(async () => {
    if (!activeAccount) return;
    const updatedProfile = recordDailyActivityOnProfile(activeAccount.profile);
    if (
      updatedProfile.lastActiveDate !== activeAccount.profile.lastActiveDate ||
      updatedProfile.currentStreak !== activeAccount.profile.currentStreak ||
      updatedProfile.activeDates.length !== activeAccount.profile.activeDates.length
    ) {
      setActiveAccount((prev) => (prev ? { ...prev, profile: updatedProfile } : prev));
      await syncAccountProfileAndCourse({ profile: updatedProfile, logActivity: true });
    }
  }, [activeAccount]);

  const handleLaunchRecommended = async (recommendedId?: string) => {
    if (!activeAccount) return;
    const rec = createRecommendedCourse(recommendedId, activeAccount.id);
    setSearchBoostTick((t) => t + 1);
    const existing = await db.courses.get(rec.id);
    const courseToOpen =
      existing && existing.ownerAccountId === activeAccount.id
        ? existing
        : await saveCourseForAccount(activeAccount.id, rec);

    if (!settings.geminiApiKey && !hasServerGeminiKey && !settings.demoMode) {
      handleSaveSettings({ ...settings, demoMode: true });
    }

    await refreshSavedCourses();
    setActiveCourse(courseToOpen);
    setActiveCourseId(courseToOpen.id);
    setActiveAccount((prev) => (prev ? { ...prev, activeCourseId: courseToOpen.id } : prev));
    await syncAccountProfileAndCourse({ activeCourseId: courseToOpen.id });
    setView('dashboard');
  };

  const handleSendFriendRequest = async (friendName: string) => {
    if (!activeAccount) {
      return { ok: false, error: 'Sign in required to send friend requests.' };
    }
    const res = await sendFriendRequestForAccount(activeAccount.id, friendName);
    if (res.ok) {
      applySocialState(res.state);
      return { ok: true, message: res.message };
    }
    return { ok: false, error: res.error };
  };

  const handleAcceptFriendRequest = async (requestId: string) => {
    if (!activeAccount) {
      return { ok: false, error: 'Sign in required.' };
    }
    const res = await acceptFriendRequestForAccount(activeAccount.id, requestId);
    if (res.ok) {
      applySocialState(res.state);
      return { ok: true, message: res.message };
    }
    return { ok: false, error: res.error };
  };

  const handleRemoveFriendRequest = async (requestId: string) => {
    if (!activeAccount) return;
    const state = await removeFriendRequestForAccount(activeAccount.id, requestId);
    if (state) applySocialState(state);
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!activeAccount) return;
    const state = await removeFriendForAccount(activeAccount.id, friendId);
    if (state) applySocialState(state);
  };

  const handleMarkFriendNotificationsRead = async () => {
    if (!activeAccount) return;
    const state = await markFriendNotificationsReadForAccount(activeAccount.id);
    if (state) applySocialState(state);
  };

  const handleConfirmVerifiedCourse = async (verified: CourseSyllabus) => {
    if (!activeAccount) return;
    const scopedCourse = await saveCourseForAccount(activeAccount.id, {
      ...verified,
      ownerAccountId: activeAccount.id,
    });
    await refreshSavedCourses();
    setActiveCourse(scopedCourse);
    setActiveCourseId(scopedCourse.id);
    setActiveAccount((prev) => (prev ? { ...prev, activeCourseId: scopedCourse.id } : prev));
    await syncAccountProfileAndCourse({ activeCourseId: scopedCourse.id });
    setDraftCourse(null);
    setView('dashboard');
  };

  const handleUpdateActiveCourse = async (updated: CourseSyllabus) => {
    if (!activeAccount) return;
    const scopedUpdated = await saveCourseForAccount(activeAccount.id, {
      ...updated,
      ownerAccountId: activeAccount.id,
    });
    setActiveCourse(scopedUpdated);
    await refreshSavedCourses();
  };

  const handleResumeCourse = async (courseId: string) => {
    if (!activeAccount) return;
    const found = await db.courses.get(courseId);
    if (!found || found.ownerAccountId !== activeAccount.id) return;
    if (courseId.startsWith('rec-course-')) {
      incrementRecommendedSearchCount(courseId.replace(/^rec-course-/, '').replace(/::.*$/, ''));
      setSearchBoostTick((t) => t + 1);
    }
    setActiveCourse(found);
    setActiveCourseId(found.id);
    setActiveAccount((prev) => (prev ? { ...prev, activeCourseId: found.id } : prev));
    await syncAccountProfileAndCourse({ activeCourseId: found.id });
    setView('dashboard');
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!activeAccount) return;
    await deleteCourseForAccount(activeAccount.id, courseId);
    if (activeAccount.activeCourseId === courseId) {
      setActiveCourseId(null);
      setActiveAccount((prev) => (prev ? { ...prev, activeCourseId: null } : prev));
      await syncAccountProfileAndCourse({ activeCourseId: null });
    }
    if (activeCourse?.id === courseId) {
      setActiveCourse(null);
    }
    await refreshSavedCourses();
  };

  const handleBackHome = () => {
    setActiveCourseId(null);
    if (activeAccount) {
      setActiveAccount((prev) => (prev ? { ...prev, activeCourseId: null } : prev));
      void syncAccountProfileAndCourse({ activeCourseId: null });
    }
    refreshProgressMap();
    setView('landing');
  };

  const handleHelpDeskAction = async (action: HelpDeskActionTarget) => {
    switch (action.type) {
      case 'navigate':
        if (action.view === 'landing') handleBackHome();
        else setView(action.view);
        break;
      case 'open_friends':
        setFriendsModalOpen(true);
        break;
      case 'open_settings':
        setSettingsOpen(true);
        break;
      case 'launch_recommended':
        await handleLaunchRecommended(action.syllabusId);
        break;
      case 'open_quiz':
        if (activeCourse) {
          setView('dashboard');
          setQuizTriggerCount((c) => c + 1);
        }
        break;
      case 'open_notebooklm':
        if (activeCourse) {
          setView('dashboard');
          setNotebookLMTriggerCount((c) => c + 1);
        } else {
          await handleLaunchRecommended('rec-cn-cs501');
          setNotebookLMTriggerCount((c) => c + 1);
        }
        break;
      case 'open_objective_bits':
        setView('objective_bits');
        break;
    }
  };

  const recommendedSyllabi = React.useMemo(
    () => getMostSearchedSyllabi(savedCourses),
    [savedCourses, searchBoostTick]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#eaedf2] transition-colors duration-300 dark:bg-[#09090b]" />
    );
  }

  if (!activeAccount || !studentProfile) {
    return (
      <OnboardingScreen
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <>
      {view === 'landing' && (
        <LandingPage
          savedCourses={savedCourses}
          progressMap={progressMap}
          recommendedSyllabi={recommendedSyllabi}
          studentProfile={studentProfile}
          friendsCount={friends.length}
          pendingRequestsCount={incomingRequests.length}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
          onGetStarted={() => setView('setup')}
          onOpenObjectiveBits={() => setView('objective_bits')}
          onSelectRecommended={handleLaunchRecommended}
          onResumeCourse={handleResumeCourse}
          onDeleteCourse={handleDeleteCourse}
          onOpenFriends={() => setFriendsModalOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onSignOut={handleSignOut}
        />
      )}

      {view === 'setup' && (
        <SetupWizard
          settings={settings}
          savedCourses={savedCourses}
          onBackHome={handleBackHome}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleTheme={handleToggleTheme}
          onParsedReady={(draft) => {
            setDraftCourse(draft);
            setView('verify');
          }}
          onQuickSelectRecommended={handleLaunchRecommended}
        />
      )}

      {view === 'verify' && draftCourse && (
        <VerificationPage
          draftCourse={draftCourse}
          onBack={() => setView('setup')}
          onConfirm={handleConfirmVerifiedCourse}
          onAddAnotherSyllabus={() => setView('setup')}
        />
      )}

      {view === 'dashboard' && activeCourse && (
        <StudyDashboard
          course={activeCourse}
          savedCourses={savedCourses}
          settings={settings}
          studentProfile={studentProfile}
          friendsCount={friends.length}
          pendingRequestsCount={incomingRequests.length}
          quizTriggerCount={quizTriggerCount}
          notebookLMTriggerCount={notebookLMTriggerCount}
          onUpdateCourse={handleUpdateActiveCourse}
          onAddSyllabus={() => setView('setup')}
          onSelectCourse={handleResumeCourse}
          onSelectRecommended={handleLaunchRecommended}
          onVideoProgressChanged={refreshProgressMap}
          onBackHome={handleBackHome}
          onOpenObjectiveBits={() => setView('objective_bits')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFriends={() => setFriendsModalOpen(true)}
          onToggleTheme={handleToggleTheme}
          onEnableDemoMode={() => handleSaveSettings({ ...settings, demoMode: true })}
          onActivityLogged={handleActivityLogged}
          onActiveTopicChange={setActiveTopicTitle}
          onSignOut={handleSignOut}
        />
      )}

      {view === 'objective_bits' && (
        <ObjectiveBitsWorkspace
          settings={settings}
          savedCourses={savedCourses}
          studentProfile={studentProfile}
          accountId={activeAccount.id}
          hasActiveCourse={Boolean(activeCourse)}
          onBackHome={handleBackHome}
          onSwitchToSyllabus={() => {
            if (activeCourse) {
              setView('dashboard');
            } else {
              setView('setup');
            }
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFriends={() => setFriendsModalOpen(true)}
          onToggleTheme={handleToggleTheme}
          onEnableDemoMode={() => handleSaveSettings({ ...settings, demoMode: true })}
          onActivityLogged={handleActivityLogged}
        />
      )}

      {/* Non-blocking AI Retry / Fallback Status Toast */}
      {aiStatus && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-auto fixed top-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-2.5 rounded-xl border border-slate-300/85 bg-[#f5f6f9]/95 px-3.5 py-2 text-xs font-medium text-slate-800 shadow-lg backdrop-blur-md dark:border-zinc-700 dark:bg-[#141418]/95 dark:text-zinc-100"
        >
          {aiStatus.kind === 'retrying' ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-600 dark:text-indigo-400" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
          )}
          <span className="truncate">{aiStatus.message}</span>
          <button
            type="button"
            onClick={() => clearAiStatus()}
            aria-label="Dismiss status notice"
            className="ml-1 shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <FloatingPetAssistant
        studentName={studentProfile.nickname || studentProfile.name}
        petColor={studentProfile.petColor}
        currentView={view}
        activeCourseName={activeCourse?.subjectName}
        activeTopicTitle={view === 'dashboard' ? activeTopicTitle : undefined}
        hasActiveCourse={Boolean(activeCourse)}
        settings={settings}
        hideOnMobileOverlap={
          settingsOpen || friendsModalOpen || view === 'setup' || view === 'verify'
        }
        onExecuteAction={handleHelpDeskAction}
      />

      <FriendsModal
        isOpen={friendsModalOpen}
        onClose={() => setFriendsModalOpen(false)}
        profile={studentProfile}
        friends={friends}
        incomingRequests={incomingRequests}
        outgoingRequests={outgoingRequests}
        notifications={friendNotifications}
        onSendFriendRequest={handleSendFriendRequest}
        onAcceptRequest={handleAcceptFriendRequest}
        onRemoveRequest={handleRemoveFriendRequest}
        onRemoveFriend={handleRemoveFriend}
        onMarkNotificationsRead={handleMarkFriendNotificationsRead}
        onRefreshSocial={refreshFriendsSocial}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        hasServerGeminiKey={hasServerGeminiKey}
        activeAccount={activeAccount}
        onSave={handleSaveSettings}
        onSignOut={handleSignOut}
        onUpdatePassword={handleUpdateAccountPassword}
      />
    </>
  );
}
