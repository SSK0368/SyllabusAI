import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getRecent7Days } from '../lib/profileStorage';
import type {
  FriendNotification,
  FriendProfile,
  FriendRequestItem,
  StudentProfile,
} from '../types/syllabus';
import { PetMascotSvg } from './PetMascotSvg';

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile | null;
  friends: FriendProfile[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
  notifications: FriendNotification[];
  onSendFriendRequest: (
    friendName: string
  ) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onAcceptRequest: (requestId: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onRemoveRequest: (requestId: string) => Promise<void>;
  onRemoveFriend: (friendId: string) => Promise<void>;
  onMarkNotificationsRead?: () => Promise<void>;
  onRefreshSocial?: () => Promise<void>;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOpen,
  onClose,
  profile,
  friends,
  incomingRequests,
  outgoingRequests,
  notifications,
  onSendFriendRequest,
  onAcceptRequest,
  onRemoveRequest,
  onRemoveFriend,
  onMarkNotificationsRead,
  onRefreshSocial,
}) => {
  const [activeTab, setActiveTab] = useState<'friends' | 'requests'>('friends');
  const [friendName, setFriendName] = useState('');
  const [sending, setSending] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [selectedFriend, setSelectedFriend] = useState<FriendProfile | null>(null);

  const recent7 = getRecent7Days();
  const activeSet = new Set(profile?.activeDates ?? []);
  const unreadNotifications = notifications.filter((n) => !n.read);

  useEffect(() => {
    if (isOpen) {
      setRequestFeedback(null);
      if (onRefreshSocial) {
        void onRefreshSocial();
      }
    } else {
      setSelectedFriend(null);
    }
  }, [isOpen, onRefreshSocial]);

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = friendName.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setRequestFeedback(null);
    try {
      const result = await onSendFriendRequest(trimmed);
      if (result.ok) {
        setFriendName('');
        setRequestFeedback({
          type: 'success',
          text: result.message || 'Friend request sent!',
        });
      } else {
        setRequestFeedback({
          type: 'error',
          text: result.error || 'Could not send friend request.',
        });
      }
    } finally {
      setSending(false);
    }
  };

  const handleAccept = async (requestId: string) => {
    if (busyRequestId) return;
    setBusyRequestId(requestId);
    setRequestFeedback(null);
    try {
      const res = await onAcceptRequest(requestId);
      if (res.ok) {
        setRequestFeedback({
          type: 'success',
          text: res.message || 'Friend request accepted!',
        });
      } else if (res.error) {
        setRequestFeedback({
          type: 'error',
          text: res.error,
        });
      }
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleRemoveReq = async (requestId: string) => {
    if (busyRequestId) return;
    setBusyRequestId(requestId);
    try {
      await onRemoveRequest(requestId);
    } finally {
      setBusyRequestId(null);
    }
  };

  const liveSelectedFriend = selectedFriend
    ? friends.find((f) => f.id === selectedFriend.id) ?? null
    : null;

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
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-300/75 bg-[#f5f6f9] shadow-2xl dark:border-zinc-800 dark:bg-[#111115]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-300/75 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-zinc-800">
              <div className="flex min-w-0 items-center gap-2.5">
                {liveSelectedFriend ? (
                  <button
                    type="button"
                    onClick={() => setSelectedFriend(null)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-[#e5e8f0] dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All Friends
                  </button>
                ) : (
                  <>
                    <Users className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <h2 className="truncate font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Study Streak &amp; Friends
                    </h2>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedFriend(null);
                  onClose();
                }}
                aria-label="Close friends modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-[#e5e8f0] dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {liveSelectedFriend ? (
                /* Friend Profile View */
                <motion.div
                  key={liveSelectedFriend.id}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-300/75 bg-[#e6e9f1]/85 p-5 dark:border-zinc-800 dark:bg-[#09090b]">
                    <div className="flex items-center gap-4 min-w-0">
                      <PetMascotSvg variant={liveSelectedFriend.petColor} size={64} animated />
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-xl font-bold text-slate-900 dark:text-white">
                          {liveSelectedFriend.name}
                        </h3>
                        {liveSelectedFriend.displayName &&
                          liveSelectedFriend.displayName.toLowerCase() !==
                            liveSelectedFriend.name.toLowerCase() && (
                            <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                              {liveSelectedFriend.displayName}
                            </p>
                          )}
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {liveSelectedFriend.currentStreak} day streak · Best{' '}
                          {liveSelectedFriend.bestStreak} days ·{' '}
                          {liveSelectedFriend.overallProgressPct}% overall
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await onRemoveFriend(liveSelectedFriend.id);
                        setSelectedFriend(null);
                      }}
                      aria-label={`Remove ${liveSelectedFriend.name}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Friend's Active Modules */}
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200 mb-3">
                      Active Study Modules
                    </h4>
                    {liveSelectedFriend.modules.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-300/80 bg-[#e8ebf2]/55 p-4 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-[#09090b]/60 dark:text-zinc-400">
                        {liveSelectedFriend.name} hasn&apos;t added any syllabi yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {liveSelectedFriend.modules.map((mod) => (
                          <div
                            key={mod.subjectName}
                            className="rounded-xl border border-slate-300/75 bg-[#e8ebf2]/75 p-4 dark:border-zinc-800 dark:bg-[#09090b]"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                {mod.subjectName}
                              </p>
                              <span className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                                {mod.progressPct}%
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              {mod.completedTopics} of {mod.totalTopics} topics completed
                            </p>
                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#dfe4ed] dark:bg-slate-800">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${mod.progressPct}%` }}
                                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                                className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-teal-500"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                /* My Streak + Add Friends + Friends / Requests Tabs */
                <>
                  {profile && (
                    <div className="rounded-2xl border border-slate-300/75 bg-[#e6e9f1]/85 p-4 sm:p-5 dark:border-zinc-800 dark:bg-[#09090b]">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <PetMascotSvg variant={profile.petColor} size={52} animated />
                          <div>
                            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                              {profile.name}
                            </p>
                            <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                                <Flame className="h-3.5 w-3.5" />
                                {profile.currentStreak} day streak
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Trophy className="h-3.5 w-3.5 text-indigo-500" />
                                Best: {profile.bestStreak}d
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 7-day study activity strip */}
                        <div className="flex items-center gap-1.5">
                          {recent7.map((d) => {
                            const active = activeSet.has(d.dateStr);
                            return (
                              <div key={d.dateStr} className="flex flex-col items-center gap-1">
                                <span
                                  title={d.dateStr}
                                  className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
                                    active
                                      ? 'border-teal-500 bg-teal-600 text-white'
                                      : 'border-slate-300/80 bg-[#f5f6f9] text-slate-400 dark:border-slate-800 dark:bg-slate-900'
                                  }`}
                                >
                                  {active ? <Check className="h-3.5 w-3.5" /> : d.shortLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Unread Account Notifications */}
                  {unreadNotifications.length > 0 && (
                    <div
                      role="region"
                      aria-label="Friend notifications"
                      className="rounded-xl border border-indigo-300/80 bg-indigo-50/90 p-3.5 dark:border-indigo-500/35 dark:bg-indigo-950/35"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                          <Bell className="h-3.5 w-3.5" />
                          Notifications ({unreadNotifications.length})
                        </span>
                        {onMarkNotificationsRead && (
                          <button
                            type="button"
                            onClick={() => void onMarkNotificationsRead()}
                            className="text-[11px] font-semibold text-indigo-700 hover:underline dark:text-indigo-300 cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <ul className="space-y-1.5">
                        {unreadNotifications.slice(0, 4).map((notif) => (
                          <li
                            key={notif.id}
                            className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-zinc-200"
                          >
                            <span>{notif.message}</span>
                            {notif.type === 'friend_request' && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('requests')}
                                className="shrink-0 font-semibold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                              >
                                View
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Add Friends Section */}
                  <div className="rounded-2xl border border-slate-300/75 bg-[#e8ebf2]/65 p-4 dark:border-zinc-800 dark:bg-[#09090b]/75 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="add-friend-name-input"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-zinc-200"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        Add Friends
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Enter exact username or name
                      </span>
                    </div>

                    <form
                      onSubmit={handleSendRequest}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                    >
                      <input
                        id="add-friend-name-input"
                        type="text"
                        maxLength={40}
                        value={friendName}
                        onChange={(e) => {
                          setFriendName(e.target.value);
                          if (requestFeedback) setRequestFeedback(null);
                        }}
                        placeholder="Enter the friend name"
                        className="min-w-0 flex-1 rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#111115] dark:text-zinc-100"
                      />
                      <button
                        type="submit"
                        disabled={!friendName.trim() || sending}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        {sending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserPlus className="h-4 w-4" />
                        )}
                        Add
                      </button>
                    </form>

                    {requestFeedback && (
                      <div
                        role={requestFeedback.type === 'error' ? 'alert' : 'status'}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                          requestFeedback.type === 'success'
                            ? 'border-emerald-300/80 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'border-rose-300/80 bg-rose-50/90 text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200'
                        }`}
                      >
                        {requestFeedback.type === 'success' ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{requestFeedback.text}</span>
                      </div>
                    )}
                  </div>

                  {/* Friends & Requests Tabs */}
                  <div
                    role="tablist"
                    aria-label="Friends sections"
                    className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300/75 bg-[#e6e9f1]/85 p-1 dark:border-zinc-800 dark:bg-[#09090b]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'friends'}
                      onClick={() => setActiveTab('friends')}
                      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'friends'
                          ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Friends ({friends.length})</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'requests'}
                      onClick={() => setActiveTab('requests')}
                      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        activeTab === 'requests'
                          ? 'bg-[#f8f9fc] text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Bell className="h-3.5 w-3.5" />
                      <span>Requests</span>
                      {incomingRequests.length > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white tabular-nums">
                          {incomingRequests.length}
                        </span>
                      )}
                    </button>
                  </div>

                  {activeTab === 'friends' ? (
                    /* Accepted Friends List */
                    <div className="space-y-2.5">
                      {friends.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300/80 bg-[#e8ebf2]/55 p-5 text-center dark:border-zinc-800 dark:bg-[#09090b]/60">
                          <p className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                            No friends yet. Send a friend request to connect!
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                            Once a classmate accepts your request, their name and study streak appear here.
                          </p>
                        </div>
                      ) : (
                        friends.map((friend) => (
                          <button
                            key={friend.id}
                            type="button"
                            onClick={() => setSelectedFriend(friend)}
                            className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-300/75 bg-[#e8ebf2]/75 p-3.5 text-left transition-colors hover:border-indigo-300 dark:border-zinc-800 dark:bg-[#09090b] dark:hover:border-indigo-500/60 cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <PetMascotSvg variant={friend.petColor} size={42} />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                  {friend.name}
                                </p>
                                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                  {friend.displayName &&
                                  friend.displayName.toLowerCase() !== friend.name.toLowerCase()
                                    ? `${friend.displayName} · `
                                    : ''}
                                  {friend.modules[0]?.subjectName ?? 'Active learner'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3.5 shrink-0 text-xs tabular-nums">
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                <Flame className="h-3.5 w-3.5" />
                                {friend.currentStreak} day streak
                              </span>
                              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                                {friend.overallProgressPct}%
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    /* Requests Tab: Incoming + Outgoing */
                    <div className="space-y-4">
                      <div>
                        <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 tabular-nums">
                          Incoming Requests ({incomingRequests.length})
                        </p>
                        {incomingRequests.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-300/80 bg-[#e8ebf2]/55 p-4 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-[#09090b]/60 dark:text-zinc-400">
                            No incoming friend requests right now.
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {incomingRequests.map((req) => {
                              const isBusy = busyRequestId === req.id;
                              return (
                                <div
                                  key={req.id}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300/75 bg-[#e8ebf2]/80 p-3.5 dark:border-zinc-800 dark:bg-[#09090b]"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <PetMascotSvg variant={req.fromPetColor} size={40} />
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                        {req.fromName}
                                      </p>
                                      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                                        <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                                          <Flame className="h-3 w-3" />
                                          {req.fromCurrentStreak} day streak
                                        </span>
                                        {req.fromDisplayName &&
                                          req.fromDisplayName.toLowerCase() !==
                                            req.fromName.toLowerCase() && (
                                            <span className="truncate">· {req.fromDisplayName}</span>
                                          )}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleAccept(req.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                    >
                                      <UserCheck className="h-3.5 w-3.5" />
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleRemoveReq(req.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-[#f8f9fc] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 cursor-pointer"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {outgoingRequests.length > 0 && (
                        <div>
                          <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 tabular-nums">
                            Sent Requests ({outgoingRequests.length})
                          </p>
                          <div className="space-y-2">
                            {outgoingRequests.map((req) => (
                              <div
                                key={req.id}
                                className="flex items-center justify-between gap-3 rounded-xl border border-slate-300/75 bg-[#e8ebf2]/55 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-[#09090b]/70"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                  <span className="truncate text-xs font-medium text-slate-800 dark:text-zinc-200">
                                    Waiting for {req.toName} to accept
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={busyRequestId === req.id}
                                  onClick={() => void handleRemoveReq(req.id)}
                                  className="shrink-0 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
