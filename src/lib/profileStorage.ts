import { db } from './db';
import type {
  CourseSyllabus,
  FriendModuleSummary,
  FriendProfile,
  LocalAccountRecord,
  PetColorVariant,
  StudentProfile,
} from '../types/syllabus';

const PROFILE_STORAGE_KEY = 'syllabusai_student_profile_v1';
const ACCOUNTS_STORAGE_KEY = 'syllabusai_accounts_v1';
const ACTIVE_ACCOUNT_ID_KEY = 'syllabusai_active_account_id_v1';
const LOGGED_OUT_KEY = 'syllabusai_logged_out_v1';

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateString(dt);
}

export function getRecent7Days(): { dateStr: string; shortLabel: string }[] {
  const days: { dateStr: string; shortLabel: string }[] = [];
  const today = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - offset);
    days.push({
      dateStr: getLocalDateString(dt),
      shortLabel: dt.toLocaleDateString('en-US', { weekday: 'narrow' }),
    });
  }
  return days;
}

export function getInitials(label: string): string {
  const parts = label
    .trim()
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function validateNickname(raw: string): {
  valid: boolean;
  normalized: string;
  key: string;
  handlePreview: string;
  error?: string;
} {
  const trimmed = raw.trim().replace(/\s+/g, '');
  const key = trimmed.toLowerCase();
  const handlePreview = trimmed
    ? trimmed.includes('@') || trimmed.startsWith('@')
      ? trimmed
      : `@${trimmed}`
    : '@nickname';

  if (!trimmed) {
    return { valid: false, normalized: '', key: '', handlePreview, error: 'Enter a nickname' };
  }
  if (trimmed.length < 3) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      handlePreview,
      error: 'Nickname must be at least 3 characters',
    };
  }
  if (trimmed.length > 24) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      handlePreview,
      error: 'Keep nickname under 24 characters',
    };
  }
  if (!/^[a-zA-Z0-9._@-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      handlePreview,
      error: 'Use letters, numbers, @, ., _, or - only',
    };
  }

  return {
    valid: true,
    normalized: trimmed,
    key,
    handlePreview,
  };
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong';
} {
  if (!password || password.length < 6) {
    return { score: 0, label: 'Too short' };
  }
  let points = 1;
  if (password.length >= 8) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9]/.test(password)) points += 1;

  if (points >= 4) return { score: 3, label: 'Strong' };
  if (points >= 2) return { score: 2, label: 'Fair' };
  return { score: 1, label: 'Weak' };
}

export async function hashPassword(password: string): Promise<string> {
  const normalized = password;
  if (!normalized) return '';
  const salted = `syllabusai_v1::${normalized}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function readAccountsFromLocalStorage(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccountsToLocalStorage(accounts: LocalAccountRecord[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota issues
  }
}

export function getActiveAccountIdSync(): string | null {
  try {
    if (localStorage.getItem(LOGGED_OUT_KEY) === '1') return null;
    return localStorage.getItem(ACTIVE_ACCOUNT_ID_KEY);
  } catch {
    return null;
  }
}

export function setActiveAccountId(accountId: string | null): void {
  try {
    if (accountId) {
      localStorage.setItem(ACTIVE_ACCOUNT_ID_KEY, accountId);
      localStorage.removeItem(LOGGED_OUT_KEY);
    } else {
      localStorage.removeItem(ACTIVE_ACCOUNT_ID_KEY);
      localStorage.setItem(LOGGED_OUT_KEY, '1');
    }
  } catch {
    // ignore
  }
}

export async function listSavedAccounts(): Promise<LocalAccountRecord[]> {
  const [fromDb, fromLs] = await Promise.all([
    db.accounts.toArray().catch(() => [] as LocalAccountRecord[]),
    Promise.resolve(readAccountsFromLocalStorage()),
  ]);

  const merged = new Map<string, LocalAccountRecord>();
  for (const acc of fromLs) {
    if (acc?.id && acc?.nicknameKey) merged.set(acc.id, acc);
  }
  for (const acc of fromDb) {
    if (acc?.id && acc?.nicknameKey) {
      const existing = merged.get(acc.id);
      if (!existing || acc.updatedAt >= existing.updatedAt) {
        merged.set(acc.id, acc);
      }
    }
  }

  const list = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  if (list.length > 0 && fromDb.length !== list.length) {
    await db.accounts.bulkPut(list).catch(() => undefined);
  }
  if (list.length > 0) {
    writeAccountsToLocalStorage(list);
  }
  return list;
}

async function persistAccount(account: LocalAccountRecord): Promise<void> {
  await db.accounts.put(account);
  const all = await listSavedAccounts();
  const next = all.filter((a) => a.id !== account.id);
  next.unshift(account);
  writeAccountsToLocalStorage(next);
}

export function loadProfileSync(): StudentProfile | null {
  try {
    if (localStorage.getItem(LOGGED_OUT_KEY) === '1') return null;
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentProfile;
    if (!parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveStudentProfile(profile: StudentProfile): Promise<void> {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  await db.profile.put(profile);

  const activeAccountId = getActiveAccountIdSync();
  if (activeAccountId) {
    const acc = await db.accounts.get(activeAccountId);
    if (acc) {
      await persistAccount({
        ...acc,
        profile,
        updatedAt: Date.now(),
      });
    }
  }
}

export function recordDailyActivityOnProfile(profile: StudentProfile): StudentProfile {
  const today = getLocalDateString();
  if (profile.lastActiveDate === today && profile.activeDates.includes(today)) {
    return profile;
  }

  const yesterday = getPreviousDateString(today);
  const activeSet = new Set(profile.activeDates);
  activeSet.add(today);

  let nextStreak = profile.currentStreak;
  if (profile.lastActiveDate === yesterday) {
    nextStreak = Math.max(1, profile.currentStreak + 1);
  } else if (profile.lastActiveDate !== today) {
    nextStreak = 1;
  }

  const nextBest = Math.max(profile.bestStreak, nextStreak);
  return {
    ...profile,
    currentStreak: nextStreak,
    bestStreak: nextBest,
    lastActiveDate: today,
    activeDates: Array.from(activeSet).sort().slice(-60),
  };
}

export async function initializeSessionAndMigrateLegacy(): Promise<{
  activeAccount: LocalAccountRecord | null;
  allAccounts: LocalAccountRecord[];
}> {
  let accounts = await listSavedAccounts();

  // Check for legacy pre-multi-account local profile (`local_student` / PROFILE_STORAGE_KEY)
  const rawLegacyLs = (() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StudentProfile) : null;
    } catch {
      return null;
    }
  })();
  const legacyDb = await db.profile.get('local_student').catch(() => undefined);
  const legacyProfile = legacyDb ?? (rawLegacyLs?.id === 'local_student' ? rawLegacyLs : null);

  if (legacyProfile?.name) {
    const nickname = (legacyProfile.nickname || legacyProfile.name).trim();
    const nicknameKey = nickname.toLowerCase();
    const existingAccount = accounts.find(
      (a) => a.isLegacyMigrated || a.nicknameKey === nicknameKey
    );

    if (!existingAccount) {
      const accountId = `acct-legacy-${nicknameKey.replace(/[^a-z0-9]/g, '') || 'student'}`;
      const enrichedProfile: StudentProfile = {
        ...legacyProfile,
        id: accountId,
        nickname,
        avatarInitials: legacyProfile.avatarInitials || getInitials(nickname),
        authProvider: legacyProfile.authProvider || 'local',
      };
      const migratedAccount: LocalAccountRecord = {
        id: accountId,
        nickname,
        nicknameKey,
        displayName: legacyProfile.name,
        email: legacyProfile.email || '',
        avatarInitials: enrichedProfile.avatarInitials,
        authProvider: 'local',
        passwordHash: '', // Migrated from pre-password release
        profile: enrichedProfile,
        isLegacyMigrated: true,
        createdAt: legacyProfile.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      await persistAccount(migratedAccount);

      // Attach any unowned legacy courses to this migrated account
      const unownedCourses = (await db.courses.toArray()).filter((c) => !c.ownerAccountId);
      if (unownedCourses.length > 0) {
        await db.courses.bulkPut(
          unownedCourses.map((c) => ({ ...c, ownerAccountId: accountId }))
        );
      }

      accounts = await listSavedAccounts();

      // Auto-restore active session unless user explicitly logged out
      if (localStorage.getItem(LOGGED_OUT_KEY) !== '1' && !localStorage.getItem(ACTIVE_ACCOUNT_ID_KEY)) {
        setActiveAccountId(accountId);
      }
    }
  }

  const isLoggedOut = localStorage.getItem(LOGGED_OUT_KEY) === '1';
  if (isLoggedOut) {
    return { activeAccount: null, allAccounts: accounts };
  }

  const activeId = getActiveAccountIdSync();
  let active = activeId ? accounts.find((a) => a.id === activeId) ?? null : null;

  if (active) {
    const updatedProfile = recordDailyActivityOnProfile(active.profile);
    if (
      updatedProfile.lastActiveDate !== active.profile.lastActiveDate ||
      updatedProfile.currentStreak !== active.profile.currentStreak
    ) {
      active = { ...active, profile: updatedProfile, updatedAt: Date.now() };
      await persistAccount(active);
    }
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(active.profile));
    } catch {
      // ignore
    }
  }

  return { activeAccount: active, allAccounts: accounts };
}

export async function isNicknameAvailable(nickname: string): Promise<boolean> {
  const { valid, key } = validateNickname(nickname);
  if (!valid) return false;
  const accounts = await listSavedAccounts();
  return !accounts.some((a) => a.nicknameKey === key);
}

export async function registerGoogleAccount(params: {
  googleEmail: string;
  googleName: string;
  nickname: string;
  password: string;
  petColor?: PetColorVariant;
}): Promise<LocalAccountRecord> {
  const nickCheck = validateNickname(params.nickname);
  if (!nickCheck.valid) {
    throw new Error(nickCheck.error || 'Invalid nickname');
  }

  const available = await isNicknameAvailable(nickCheck.normalized);
  if (!available) {
    throw new Error('This nickname is already registered. Try "Already Have Account".');
  }

  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const today = getLocalDateString();
  const accountId = `acct-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const displayName = params.googleName.trim() || nickCheck.normalized;
  const avatarInitials = getInitials(displayName || nickCheck.normalized);
  const passwordHash = await hashPassword(params.password);

  const profile: StudentProfile = {
    id: accountId,
    name: nickCheck.normalized,
    nickname: nickCheck.normalized,
    email: params.googleEmail.trim(),
    avatarInitials,
    authProvider: 'google',
    petColor: params.petColor ?? 'indigo',
    currentStreak: 1,
    bestStreak: 1,
    lastActiveDate: today,
    activeDates: [today],
    createdAt: Date.now(),
  };

  const account: LocalAccountRecord = {
    id: accountId,
    nickname: nickCheck.normalized,
    nicknameKey: nickCheck.key,
    displayName,
    email: params.googleEmail.trim(),
    avatarInitials,
    authProvider: 'google',
    passwordHash,
    profile,
    activeCourseId: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  await persistAccount(account);
  setActiveAccountId(account.id);
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  await seedDefaultFriendsIfEmpty();
  return account;
}

export async function signInWithNicknamePassword(
  nicknameInput: string,
  passwordInput: string
): Promise<
  | { ok: true; account: LocalAccountRecord; passwordNewlySet?: boolean }
  | { ok: false; code: 'NOT_FOUND' | 'BAD_PASSWORD' | 'NEEDS_PASSWORD_SETUP'; message: string }
> {
  const trimmedNick = nicknameInput.trim().replace(/\s+/g, '');
  const key = trimmedNick.toLowerCase();
  const accounts = await listSavedAccounts();
  const found = accounts.find(
    (a) => a.nicknameKey === key || a.nicknameKey === key.replace(/^@/, '') || `@${a.nicknameKey}` === key
  );

  if (!found) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'No account found with this nickname — try New Joiner.',
    };
  }

  let updatedAccount = { ...found };
  let passwordNewlySet = false;

  if (!found.passwordHash && found.isLegacyMigrated) {
    // Legacy migrated account created before passwords existed
    if (passwordInput.trim().length < 4) {
      return {
        ok: false,
        code: 'NEEDS_PASSWORD_SETUP',
        message: 'This migrated local account has no password yet. Enter at least 4 characters to set one and sign in.',
      };
    }
    updatedAccount.passwordHash = await hashPassword(passwordInput);
    passwordNewlySet = true;
  } else {
    const incomingHash = await hashPassword(passwordInput);
    if (!passwordInput || incomingHash !== found.passwordHash) {
      return {
        ok: false,
        code: 'BAD_PASSWORD',
        message: 'Incorrect nickname or password.',
      };
    }
  }

  const nextProfile = recordDailyActivityOnProfile(updatedAccount.profile);
  updatedAccount = {
    ...updatedAccount,
    profile: nextProfile,
    updatedAt: Date.now(),
  };

  await persistAccount(updatedAccount);
  setActiveAccountId(updatedAccount.id);
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
  } catch {
    // ignore
  }

  return { ok: true, account: updatedAccount, passwordNewlySet };
}

export async function updateAccountPassword(
  accountId: string,
  newPassword: string
): Promise<LocalAccountRecord | null> {
  if (newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const existing = await db.accounts.get(accountId);
  if (!existing) return null;
  const updated: LocalAccountRecord = {
    ...existing,
    passwordHash: await hashPassword(newPassword),
    updatedAt: Date.now(),
  };
  await persistAccount(updated);
  return updated;
}

export async function updateAccountActiveCourse(
  accountId: string,
  courseId: string | null
): Promise<void> {
  const existing = await db.accounts.get(accountId);
  if (!existing) return;
  await persistAccount({
    ...existing,
    activeCourseId: courseId,
    updatedAt: Date.now(),
  });
}

export function signOutCurrentAccount(): void {
  setActiveAccountId(null);
  try {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function getCoursesForAccount(
  account: LocalAccountRecord
): Promise<CourseSyllabus[]> {
  const all = await db.courses.orderBy('updatedAt').reverse().toArray();
  return all.filter(
    (c) =>
      c.ownerAccountId === account.id ||
      (!c.ownerAccountId && Boolean(account.isLegacyMigrated))
  );
}

export async function loadOrCreateStudentProfile(): Promise<StudentProfile | null> {
  const { activeAccount } = await initializeSessionAndMigrateLegacy();
  return activeAccount?.profile ?? null;
}

export async function createNewStudentProfile(
  name: string,
  petColor: PetColorVariant = 'indigo'
): Promise<StudentProfile> {
  const today = getLocalDateString();
  const profile: StudentProfile = {
    id: 'local_student',
    name: name.trim(),
    nickname: name.trim(),
    petColor,
    currentStreak: 1,
    bestStreak: 1,
    lastActiveDate: today,
    activeDates: [today],
    createdAt: Date.now(),
  };
  await saveStudentProfile(profile);
  await seedDefaultFriendsIfEmpty();
  return profile;
}

const SAMPLE_FRIENDS: FriendProfile[] = [
  {
    id: 'friend-sample-aarav',
    name: 'Aarav Sharma',
    petColor: 'teal',
    currentStreak: 9,
    bestStreak: 14,
    overallProgressPct: 74,
    addedAt: Date.now() - 86400000 * 4,
    isSample: true,
    modules: [
      { subjectName: 'Data Structures & Algorithms', progressPct: 82, completedTopics: 9, totalTopics: 11 },
      { subjectName: 'Operating Systems', progressPct: 65, completedTopics: 5, totalTopics: 8 },
    ],
  },
  {
    id: 'friend-sample-priya',
    name: 'Priya Reddy',
    petColor: 'violet',
    currentStreak: 5,
    bestStreak: 11,
    overallProgressPct: 58,
    addedAt: Date.now() - 86400000 * 2,
    isSample: true,
    modules: [
      { subjectName: 'Database Management Systems', progressPct: 70, completedTopics: 7, totalTopics: 10 },
      { subjectName: 'Computer Networks', progressPct: 45, completedTopics: 4, totalTopics: 9 },
    ],
  },
  {
    id: 'friend-sample-karthik',
    name: 'Karthik Nair',
    petColor: 'amber',
    currentStreak: 12,
    bestStreak: 12,
    overallProgressPct: 86,
    addedAt: Date.now() - 86400000,
    isSample: true,
    modules: [
      { subjectName: 'Operating Systems (CS402)', progressPct: 90, completedTopics: 7, totalTopics: 8 },
      { subjectName: 'Discrete Mathematics', progressPct: 81, completedTopics: 9, totalTopics: 11 },
    ],
  },
];

export async function seedDefaultFriendsIfEmpty(): Promise<FriendProfile[]> {
  const existing = await db.friends.toArray();
  if (existing.length === 0) {
    await db.friends.bulkPut(SAMPLE_FRIENDS);
    return SAMPLE_FRIENDS;
  }
  return existing.sort((a, b) => b.currentStreak - a.currentStreak);
}

const SUBJECT_POOL = [
  'Data Structures & Algorithms',
  'Operating Systems',
  'Database Management Systems',
  'Computer Networks',
  'Compiler Design',
  'Machine Learning Foundations',
];

const PET_COLORS: PetColorVariant[] = ['indigo', 'teal', 'violet', 'amber'];

function hashName(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export async function addFriendByName(rawName: string): Promise<FriendProfile> {
  const cleanName = rawName.trim();
  const h = hashName(cleanName.toLowerCase());
  const streak = (h % 14) + 2;
  const bestStreak = streak + (h % 6);
  const petColor = PET_COLORS[h % PET_COLORS.length];

  const subj1 = SUBJECT_POOL[h % SUBJECT_POOL.length];
  const subj2 = SUBJECT_POOL[(h + 2) % SUBJECT_POOL.length];

  const mod1Total = 9 + (h % 4);
  const mod1Done = Math.max(2, Math.min(mod1Total, Math.round(mod1Total * (0.35 + ((h % 55) / 100)))));
  const mod1Pct = Math.round((mod1Done / mod1Total) * 100);

  const mod2Total = 8 + ((h >> 2) % 4);
  const mod2Done = Math.max(1, Math.min(mod2Total, Math.round(mod2Total * (0.25 + (((h >> 3) % 60) / 100)))));
  const mod2Pct = Math.round((mod2Done / mod2Total) * 100);

  const modules: FriendModuleSummary[] = [
    { subjectName: subj1, progressPct: mod1Pct, completedTopics: mod1Done, totalTopics: mod1Total },
    { subjectName: subj2, progressPct: mod2Pct, completedTopics: mod2Done, totalTopics: mod2Total },
  ];

  const friend: FriendProfile = {
    id: `friend-${Date.now()}-${h % 1000}`,
    name: cleanName,
    petColor,
    currentStreak: streak,
    bestStreak,
    overallProgressPct: Math.round((mod1Pct + mod2Pct) / 2),
    modules,
    addedAt: Date.now(),
  };

  await db.friends.put(friend);
  return friend;
}

export async function removeFriend(friendId: string): Promise<void> {
  await db.friends.delete(friendId);
}
