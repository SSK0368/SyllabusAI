import { db, deleteCourseCompletely } from './db';
import type {
  CourseSyllabus,
  FriendNotification,
  FriendProfile,
  FriendRequestItem,
  FriendsSocialState,
  LocalAccountRecord,
  ObjectiveBitsSession,
  PetColorVariant,
  StudentProfile,
} from '../types/syllabus';

// Strictly held in JS memory only (never stored in localStorage or sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}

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

export async function clearLegacyLocalAuthArtifacts(): Promise<void> {
  const legacyKeys = [
    'syllabusai_student_profile_v1',
    'syllabusai_accounts_v1',
    'syllabusai_active_account_id_v1',
    'syllabusai_logged_out_v1',
    'syllabusai_active_course_v1',
  ];
  try {
    for (const k of legacyKeys) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }

  // Purge any unowned or legacy shared records in IndexedDB to enforce zero cross-account leakage
  await Promise.all([
    db.accounts.clear().catch(() => undefined),
    db.profile.clear().catch(() => undefined),
    db.courses
      .filter((c) => !c.ownerAccountId)
      .delete()
      .catch(() => undefined),
    db.friends
      .filter((f) => !f.ownerAccountId)
      .delete()
      .catch(() => undefined),
    db.objectiveBits
      .filter((s) => !s.ownerAccountId)
      .delete()
      .catch(() => undefined),
  ]);
}

export async function isNicknameAvailable(nickname: string): Promise<boolean> {
  const { valid, normalized } = validateNickname(nickname);
  if (!valid) return false;
  try {
    const res = await fetch(
      `/api/auth/check-nickname?nickname=${encodeURIComponent(normalized)}`
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { valid?: boolean; available?: boolean };
    return Boolean(data.valid && data.available);
  } catch {
    return false;
  }
}

export async function registerGoogleAccount(params: {
  googleEmail: string;
  googleName: string;
  nickname: string;
  password: string;
  petColor?: PetColorVariant;
}): Promise<LocalAccountRecord> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      googleEmail: params.googleEmail,
      googleName: params.googleName,
      nickname: params.nickname,
      password: params.password,
      petColor: params.petColor ?? 'indigo',
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    account?: LocalAccountRecord;
    error?: string;
  };

  if (!res.ok || !payload.ok || !payload.token || !payload.account) {
    throw new Error(payload.error || 'Unable to create account right now.');
  }

  setInMemoryAuthToken(payload.token);
  return payload.account;
}

export async function signInWithNicknamePassword(
  nicknameInput: string,
  passwordInput: string
): Promise<
  | { ok: true; account: LocalAccountRecord }
  | { ok: false; code: 'INVALID_CREDENTIALS'; message: string }
> {
  const trimmedNick = nicknameInput.trim().replace(/\s+/g, '');
  if (!trimmedNick || !passwordInput) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message:
        'Account not found or invalid password. Please check your credentials or join as a New Joiner.',
    };
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: trimmedNick,
        password: passwordInput,
      }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      account?: LocalAccountRecord;
      error?: string;
    };

    if (!res.ok || !payload.ok || !payload.token || !payload.account) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        message:
          payload.error ||
          'Account not found or invalid password. Please check your credentials or join as a New Joiner.',
      };
    }

    setInMemoryAuthToken(payload.token);
    return { ok: true, account: payload.account };
  } catch {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'Unable to verify credentials with the server. Please try again.',
    };
  }
}

export async function signOutCurrentAccount(): Promise<void> {
  const token = getInMemoryAuthToken();
  setInMemoryAuthToken(null);
  if (token) {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  }
}

export async function updateAccountPassword(
  newPassword: string
): Promise<LocalAccountRecord | null> {
  if (newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const res = await authFetch('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ newPassword }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    account?: LocalAccountRecord;
    error?: string;
  };
  if (!res.ok || !payload.ok || !payload.account) {
    throw new Error(payload.error || 'Failed to update password.');
  }
  return payload.account;
}

export async function syncAccountProfileAndCourse(patch: {
  profile?: StudentProfile;
  activeCourseId?: string | null;
  logActivity?: boolean;
}): Promise<LocalAccountRecord | null> {
  if (!getInMemoryAuthToken()) return null;
  try {
    const res = await authFetch('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      account?: LocalAccountRecord;
    };
    return res.ok && payload.ok && payload.account ? payload.account : null;
  } catch {
    return null;
  }
}

export async function hydrateWorkspaceForAccount(account: LocalAccountRecord): Promise<{
  courses: CourseSyllabus[];
  friends: FriendProfile[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
  notifications: FriendNotification[];
  objectiveBits: ObjectiveBitsSession[];
}> {
  if (!getInMemoryAuthToken()) {
    return {
      courses: [],
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      notifications: [],
      objectiveBits: [],
    };
  }

  const res = await authFetch('/api/user/workspace');
  if (!res.ok) {
    throw new Error('Unable to load your account workspace.');
  }

  const payload = (await res.json()) as {
    courses?: CourseSyllabus[];
    friends?: FriendProfile[];
    incomingRequests?: FriendRequestItem[];
    outgoingRequests?: FriendRequestItem[];
    notifications?: FriendNotification[];
    objectiveBits?: ObjectiveBitsSession[];
  };

  const serverCourses = (payload.courses ?? []).map((c) => ({
    ...c,
    ownerAccountId: account.id,
  }));
  const serverFriends = (payload.friends ?? []).map((f) => ({
    ...f,
    ownerAccountId: account.id,
  }));
  const serverObjectiveBits = (payload.objectiveBits ?? []).map((s) => ({
    ...s,
    ownerAccountId: account.id,
  }));

  // Replace ONLY this account's cached records in IndexedDB (never touches other accounts!)
  await Promise.all([
    db.courses
      .where('ownerAccountId')
      .equals(account.id)
      .delete()
      .then(() => (serverCourses.length > 0 ? db.courses.bulkPut(serverCourses) : undefined)),
    db.friends
      .where('ownerAccountId')
      .equals(account.id)
      .delete()
      .then(() => (serverFriends.length > 0 ? db.friends.bulkPut(serverFriends) : undefined)),
    db.objectiveBits
      .where('ownerAccountId')
      .equals(account.id)
      .delete()
      .then(() =>
        serverObjectiveBits.length > 0
          ? db.objectiveBits.bulkPut(serverObjectiveBits)
          : undefined
      ),
  ]);

  return {
    courses: serverCourses,
    friends: serverFriends,
    incomingRequests: payload.incomingRequests ?? [],
    outgoingRequests: payload.outgoingRequests ?? [],
    notifications: payload.notifications ?? [],
    objectiveBits: serverObjectiveBits,
  };
}

export async function getCoursesForAccount(
  account: LocalAccountRecord
): Promise<CourseSyllabus[]> {
  const all = await db.courses.orderBy('updatedAt').reverse().toArray();
  return all.filter((c) => c.ownerAccountId === account.id);
}

export async function saveCourseForAccount(
  accountId: string,
  course: CourseSyllabus
): Promise<CourseSyllabus> {
  const scoped: CourseSyllabus = {
    ...course,
    ownerAccountId: accountId,
    updatedAt: course.updatedAt || Date.now(),
  };
  await db.courses.put(scoped);
  if (getInMemoryAuthToken()) {
    await authFetch(`/api/user/courses/${encodeURIComponent(scoped.id)}`, {
      method: 'PUT',
      body: JSON.stringify(scoped),
    }).catch(() => undefined);
  }
  return scoped;
}

export async function deleteCourseForAccount(
  accountId: string,
  courseId: string
): Promise<void> {
  const existing = await db.courses.get(courseId);
  if (existing && existing.ownerAccountId && existing.ownerAccountId !== accountId) {
    return;
  }
  await deleteCourseCompletely(courseId);
  if (getInMemoryAuthToken()) {
    await authFetch(`/api/user/courses/${encodeURIComponent(courseId)}`, {
      method: 'DELETE',
    }).catch(() => undefined);
  }
}

async function syncAccountFriendsCache(
  accountId: string,
  friends: FriendProfile[]
): Promise<FriendProfile[]> {
  const scoped = friends.map((f) => ({ ...f, ownerAccountId: accountId }));
  await db.friends
    .where('ownerAccountId')
    .equals(accountId)
    .delete()
    .then(() => (scoped.length > 0 ? db.friends.bulkPut(scoped) : undefined))
    .catch(() => undefined);
  return scoped;
}

export async function getFriendsForAccount(accountId: string): Promise<FriendProfile[]> {
  const list = await db.friends.where('ownerAccountId').equals(accountId).toArray();
  return list.sort((a, b) => b.currentStreak - a.currentStreak);
}

export async function fetchFriendsSocialState(
  accountId: string
): Promise<FriendsSocialState | null> {
  if (!getInMemoryAuthToken()) return null;
  try {
    const res = await authFetch('/api/user/friends/state');
    if (!res.ok) return null;
    const payload = (await res.json()) as Partial<FriendsSocialState> & { ok?: boolean };
    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      friends,
      incomingRequests: payload.incomingRequests ?? [],
      outgoingRequests: payload.outgoingRequests ?? [],
      notifications: payload.notifications ?? [],
    };
  } catch {
    return null;
  }
}

export async function sendFriendRequestForAccount(
  accountId: string,
  rawFriendName: string
): Promise<
  | { ok: true; message: string; state: FriendsSocialState }
  | { ok: false; code?: string; error: string }
> {
  const cleanName = rawFriendName.trim();
  if (!cleanName) {
    return { ok: false, error: 'Please enter the friend name.' };
  }
  if (!getInMemoryAuthToken()) {
    return { ok: false, error: 'Please sign in to send friend requests.' };
  }

  try {
    const res = await authFetch('/api/user/friends/request', {
      method: 'POST',
      body: JSON.stringify({ friendName: cleanName }),
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<FriendsSocialState> & {
      ok?: boolean;
      message?: string;
      code?: string;
      error?: string;
    };

    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        code: payload.code,
        error: payload.error || 'Unable to send friend request.',
      };
    }

    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      ok: true,
      message: payload.message || 'Friend request sent!',
      state: {
        friends,
        incomingRequests: payload.incomingRequests ?? [],
        outgoingRequests: payload.outgoingRequests ?? [],
        notifications: payload.notifications ?? [],
      },
    };
  } catch {
    return { ok: false, error: 'Network error while sending friend request.' };
  }
}

export async function acceptFriendRequestForAccount(
  accountId: string,
  requestId: string
): Promise<{ ok: true; message: string; state: FriendsSocialState } | { ok: false; error: string }> {
  if (!getInMemoryAuthToken()) {
    return { ok: false, error: 'Sign in required.' };
  }
  try {
    const res = await authFetch(`/api/user/friends/requests/${encodeURIComponent(requestId)}/accept`, {
      method: 'POST',
    });
    const payload = (await res.json().catch(() => ({}))) as Partial<FriendsSocialState> & {
      ok?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok || !payload.ok) {
      return { ok: false, error: payload.error || 'Could not accept friend request.' };
    }
    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      ok: true,
      message: payload.message || 'Friend request accepted!',
      state: {
        friends,
        incomingRequests: payload.incomingRequests ?? [],
        outgoingRequests: payload.outgoingRequests ?? [],
        notifications: payload.notifications ?? [],
      },
    };
  } catch {
    return { ok: false, error: 'Network error while accepting friend request.' };
  }
}

export async function removeFriendRequestForAccount(
  accountId: string,
  requestId: string
): Promise<FriendsSocialState | null> {
  if (!getInMemoryAuthToken()) return null;
  try {
    const res = await authFetch(`/api/user/friends/requests/${encodeURIComponent(requestId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as Partial<FriendsSocialState> & { ok?: boolean };
    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      friends,
      incomingRequests: payload.incomingRequests ?? [],
      outgoingRequests: payload.outgoingRequests ?? [],
      notifications: payload.notifications ?? [],
    };
  } catch {
    return null;
  }
}

export async function markFriendNotificationsReadForAccount(
  accountId: string
): Promise<FriendsSocialState | null> {
  if (!getInMemoryAuthToken()) return null;
  try {
    const res = await authFetch('/api/user/friends/notifications/read', {
      method: 'POST',
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as Partial<FriendsSocialState>;
    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      friends,
      incomingRequests: payload.incomingRequests ?? [],
      outgoingRequests: payload.outgoingRequests ?? [],
      notifications: payload.notifications ?? [],
    };
  } catch {
    return null;
  }
}

export async function removeFriendForAccount(
  accountId: string,
  friendId: string
): Promise<FriendsSocialState | null> {
  const existing = await db.friends.get(friendId);
  if (existing && existing.ownerAccountId && existing.ownerAccountId !== accountId) {
    return null;
  }
  await db.friends.delete(friendId);
  if (!getInMemoryAuthToken()) return null;
  try {
    const res = await authFetch(`/api/user/friends/${encodeURIComponent(friendId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as Partial<FriendsSocialState>;
    const friends = await syncAccountFriendsCache(accountId, payload.friends ?? []);
    return {
      friends,
      incomingRequests: payload.incomingRequests ?? [],
      outgoingRequests: payload.outgoingRequests ?? [],
      notifications: payload.notifications ?? [],
    };
  } catch {
    return null;
  }
}

export async function saveObjectiveBitsForAccount(
  accountId: string,
  session: ObjectiveBitsSession
): Promise<void> {
  const scoped: ObjectiveBitsSession = {
    ...session,
    ownerAccountId: accountId,
    updatedAt: session.updatedAt || Date.now(),
  };
  await db.objectiveBits.put(scoped);
  if (getInMemoryAuthToken()) {
    await authFetch(`/api/user/objective-bits/${encodeURIComponent(scoped.id)}`, {
      method: 'PUT',
      body: JSON.stringify(scoped),
    }).catch(() => undefined);
  }
}

export async function deleteObjectiveBitsForAccount(
  accountId: string,
  sessionId: string
): Promise<void> {
  const existing = await db.objectiveBits.get(sessionId);
  if (existing && existing.ownerAccountId && existing.ownerAccountId !== accountId) {
    return;
  }
  await db.objectiveBits.delete(sessionId);
  if (getInMemoryAuthToken()) {
    await authFetch(`/api/user/objective-bits/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }).catch(() => undefined);
  }
}
