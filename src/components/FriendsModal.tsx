import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Flame,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getRecent7Days } from '../lib/profileStorage';
import type { FriendProfile, StudentProfile } from '../types/syllabus';
import { PetMascotSvg } from './PetMascotSvg';

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile | null;
  friends: FriendProfile[];
  onAddFriend: (name: string) => Promise<FriendProfile>;
  onRemoveFriend: (friendId: string) => Promise<void>;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOpen,
  onClose,
  profile,
  friends,
  onAddFriend,
  onRemoveFriend,
}) => {
  const [friendName, setFriendName] = useState('');
  const [adding, setAdding] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<FriendProfile | null>(null);

  const recent7 = getRecent7Days();
  const activeSet = new Set(profile?.activeDates ?? []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = friendName.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    try {
      const added = await onAddFriend(trimmed);
      setFriendName('');
      setSelectedFriend(added);
    } finally {
      setAdding(false);
    }
  };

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
                {selectedFriend ? (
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

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {selectedFriend ? (
                /* Friend Profile View */
                <motion.div
                  key={selectedFriend.id}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-300/75 bg-[#e6e9f1]/85 p-5 dark:border-zinc-800 dark:bg-[#09090b]">
                    <div className="flex items-center gap-4">
                      <PetMascotSvg variant={selectedFriend.petColor} size={64} animated />
                      <div>
                        <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                          {selectedFriend.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {selectedFriend.currentStreak} day streak · Best {selectedFriend.bestStreak} days · {selectedFriend.overallProgressPct}% overall
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await onRemoveFriend(selectedFriend.id);
                        setSelectedFriend(null);
                      }}
                      aria-label={`Remove ${selectedFriend.name}`}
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
                    <div className="space-y-3">
                      {selectedFriend.modules.map((mod) => (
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
                  </div>
                </motion.div>
              ) : (
                /* My Streak + Friends List */
                <>
                  {profile && (
                    <div className="rounded-2xl border border-slate-300/75 bg-[#e6e9f1]/85 p-5 dark:border-zinc-800 dark:bg-[#09090b]">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <PetMascotSvg variant={profile.petColor} size={56} animated />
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

                  {/* Add Friend Input */}
                  <form onSubmit={handleAdd} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      maxLength={36}
                      value={friendName}
                      onChange={(e) => setFriendName(e.target.value)}
                      placeholder="Enter friend's name to add..."
                      className="min-w-0 flex-1 rounded-xl border border-slate-300/80 bg-[#f8f9fc] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-800 dark:bg-[#09090b] dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      disabled={!friendName.trim() || adding}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4" />
                      Add Friend
                    </button>
                  </form>

                  {/* Friends List */}
                  <div>
                    <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400 mb-3 tabular-nums">
                      Friends ({friends.length}) · Click anyone to view their study progress
                    </p>
                    <div className="space-y-2.5">
                      {friends.map((friend) => (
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
                                {friend.modules[0]?.subjectName ?? 'Active learner'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                              <Flame className="h-3.5 w-3.5" />
                              {friend.currentStreak}d
                            </span>
                            <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                              {friend.overallProgressPct}%
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
