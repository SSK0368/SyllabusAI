import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CourseSyllabus,
  FriendModuleSummary,
  FriendNotification,
  FriendProfile,
  FriendRequestItem,
  FriendsSocialState,
  LocalAccountRecord,
  ObjectiveBitsSession,
  PetColorVariant,
  StudentProfile,
} from '../src/types/syllabus.ts';

interface ServerAccountRecord extends LocalAccountRecord {
  passwordHash: string;
}

interface ServerFriendRequestRecord {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  createdAt: number;
}

interface ServerFriendshipEdge {
  friendAccountId: string;
  connectedAt: number;
}

interface PersistedDatabase {
  accountsById: Record<string, ServerAccountRecord>;
  coursesByAccount: Record<string, Record<string, CourseSyllabus>>;
  friendshipsByAccount: Record<string, Record<string, ServerFriendshipEdge>>;
  friendRequests: Record<string, ServerFriendRequestRecord>;
  friendNotificationsByAccount: Record<string, FriendNotification[]>;
  objectiveBitsByAccount: Record<string, Record<string, ObjectiveBitsSession>>;
}

interface TokenPayload {
  sub: string;
  nk: string;
  jti: string;
  iat: number;
  exp: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.syllabusai-data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const revokedJtis = new Set<string>();

function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateString(dt);
}

function getInitials(label: string): string {
  const parts = label
    .trim()
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function validateNicknameServer(raw: string): {
  valid: boolean;
  normalized: string;
  key: string;
  error?: string;
} {
  const trimmed = typeof raw === 'string' ? raw.trim().replace(/\s+/g, '') : '';
  const key = trimmed.toLowerCase();

  if (!trimmed) {
    return { valid: false, normalized: '', key: '', error: 'Enter a nickname.' };
  }
  if (trimmed.length < 3) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      error: 'Nickname must be at least 3 characters.',
    };
  }
  if (trimmed.length > 24) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      error: 'Keep nickname under 24 characters.',
    };
  }
  if (!/^[a-zA-Z0-9._@-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      key,
      error: 'Use letters, numbers, @, ., _, or - only.',
    };
  }
  return { valid: true, normalized: trimmed, key };
}

function hashPasswordServer(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordServer(password: string, storedHash: string): boolean {
  if (!password || typeof password !== 'string' || !storedHash || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== 128) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(password, salt, 64);
    if (expectedBuf.length !== actualBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}

function createEmptyDatabase(): PersistedDatabase {
  return {
    accountsById: {},
    coursesByAccount: {},
    friendshipsByAccount: {},
    friendRequests: {},
    friendNotificationsByAccount: {},
    objectiveBitsByAccount: {},
  };
}

function loadDatabase(): PersistedDatabase {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return createEmptyDatabase();
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    if (!raw.trim()) return createEmptyDatabase();
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    return {
      accountsById: parsed.accountsById ?? {},
      coursesByAccount: parsed.coursesByAccount ?? {},
      friendshipsByAccount: parsed.friendshipsByAccount ?? {},
      friendRequests: parsed.friendRequests ?? {},
      friendNotificationsByAccount: parsed.friendNotificationsByAccount ?? {},
      objectiveBitsByAccount: parsed.objectiveBitsByAccount ?? {},
    };
  } catch {
    return createEmptyDatabase();
  }
}

function saveDatabase(dbState: PersistedDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbState, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

export function sanitizeAccount(acc: ServerAccountRecord): LocalAccountRecord {
  const { passwordHash: _omitted, ...safe } = acc;
  return safe;
}

function signToken(account: ServerAccountRecord): string {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: account.id,
    nk: account.nicknameKey,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(
  token: string
): { valid: true; account: ServerAccountRecord; jti: string } | { valid: false } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encodedPayload)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false };
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<TokenPayload>;
    if (
      !payload.sub ||
      !payload.jti ||
      typeof payload.exp !== 'number' ||
      Date.now() >= payload.exp ||
      revokedJtis.has(payload.jti)
    ) {
      return { valid: false };
    }

    const dbState = loadDatabase();
    const account = dbState.accountsById[payload.sub];
    if (!account || account.nicknameKey !== payload.nk) {
      return { valid: false };
    }

    return { valid: true, account, jti: payload.jti };
  } catch {
    return { valid: false };
  }
}

export function revokeSessionToken(jti: string): void {
  if (jti) {
    revokedJtis.add(jti);
  }
}

export function checkNicknameAvailabilityServer(nickname: string): {
  valid: boolean;
  available: boolean;
  error?: string;
} {
  const check = validateNicknameServer(nickname);
  if (!check.valid) {
    return { valid: false, available: false, error: check.error };
  }
  const dbState = loadDatabase();
  const normalizedWithoutAt = check.key.replace(/^@/, '');
  const exists = Object.values(dbState.accountsById).some(
    (acc) => acc.nicknameKey === check.key || acc.nicknameKey.replace(/^@/, '') === normalizedWithoutAt
  );
  return { valid: true, available: !exists };
}

function recordDailyActivityOnProfile(profile: StudentProfile): StudentProfile {
  const today = getLocalDateString();
  if (profile.lastActiveDate === today && profile.activeDates.includes(today)) {
    return profile;
  }

  const yesterday = getPreviousDateString(today);
  const activeSet = new Set(profile.activeDates ?? []);
  activeSet.add(today);

  let nextStreak = profile.currentStreak || 1;
  if (profile.lastActiveDate === yesterday) {
    nextStreak = Math.max(1, (profile.currentStreak || 0) + 1);
  } else if (profile.lastActiveDate !== today) {
    nextStreak = 1;
  }

  const nextBest = Math.max(profile.bestStreak || 1, nextStreak);
  return {
    ...profile,
    currentStreak: nextStreak,
    bestStreak: nextBest,
    lastActiveDate: today,
    activeDates: Array.from(activeSet).sort().slice(-60),
  };
}

export function registerAccountServer(params: {
  googleEmail: string;
  googleName: string;
  nickname: string;
  password: string;
  petColor?: PetColorVariant;
}):
  | { ok: true; token: string; account: LocalAccountRecord }
  | { ok: false; status: number; code: string; message: string } {
  const cleanEmail = typeof params.googleEmail === 'string' ? params.googleEmail.trim().toLowerCase() : '';
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_EMAIL',
      message: 'Enter a valid Google email address.',
    };
  }

  const cleanName = typeof params.googleName === 'string' ? params.googleName.trim() : '';
  if (!cleanName || cleanName.length < 2) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_NAME',
      message: 'Enter your name for your Google account.',
    };
  }

  const nickCheck = validateNicknameServer(params.nickname);
  if (!nickCheck.valid) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_NICKNAME',
      message: nickCheck.error || 'Choose a valid nickname.',
    };
  }

  if (typeof params.password !== 'string' || params.password.length < 6 || params.password.length > 128) {
    return {
      ok: false,
      status: 400,
      code: 'WEAK_PASSWORD',
      message: 'Password must be between 6 and 128 characters.',
    };
  }

  const dbState = loadDatabase();
  const normalizedWithoutAt = nickCheck.key.replace(/^@/, '');
  const duplicate = Object.values(dbState.accountsById).some(
    (acc) =>
      acc.nicknameKey === nickCheck.key ||
      acc.nicknameKey.replace(/^@/, '') === normalizedWithoutAt
  );
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      code: 'NICKNAME_TAKEN',
      message: 'This nickname is already registered. Try "Already Have Account".',
    };
  }

  const today = getLocalDateString();
  const now = Date.now();
  const accountId = `acct-${now}-${crypto.randomBytes(4).toString('hex')}`;
  const avatarInitials = getInitials(cleanName || nickCheck.normalized);
  const petColor: PetColorVariant =
    params.petColor === 'teal' || params.petColor === 'violet' || params.petColor === 'amber'
      ? params.petColor
      : 'indigo';

  const profile: StudentProfile = {
    id: accountId,
    name: nickCheck.normalized,
    nickname: nickCheck.normalized,
    email: cleanEmail,
    avatarInitials,
    authProvider: 'google',
    petColor,
    currentStreak: 1,
    bestStreak: 1,
    lastActiveDate: today,
    activeDates: [today],
    createdAt: now,
  };

  const record: ServerAccountRecord = {
    id: accountId,
    nickname: nickCheck.normalized,
    nicknameKey: nickCheck.key,
    displayName: cleanName,
    email: cleanEmail,
    avatarInitials,
    authProvider: 'google',
    passwordHash: hashPasswordServer(params.password),
    profile,
    activeCourseId: null,
    createdAt: now,
    updatedAt: now,
  };

  dbState.accountsById[accountId] = record;
  dbState.coursesByAccount[accountId] = {};
  dbState.friendshipsByAccount[accountId] = {};
  dbState.friendNotificationsByAccount[accountId] = [];
  dbState.objectiveBitsByAccount[accountId] = {};
  saveDatabase(dbState);

  return {
    ok: true,
    token: signToken(record),
    account: sanitizeAccount(record),
  };
}

export function loginWithNicknamePasswordServer(
  nicknameInput: string,
  passwordInput: string
):
  | { ok: true; token: string; account: LocalAccountRecord }
  | { ok: false; status: number; code: 'INVALID_CREDENTIALS'; message: string } {
  const trimmedNick = typeof nicknameInput === 'string' ? nicknameInput.trim().replace(/\s+/g, '') : '';
  const key = trimmedNick.toLowerCase();

  if (!key || typeof passwordInput !== 'string' || passwordInput.length === 0) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Account not found or invalid password. Please check your credentials or join as a New Joiner.',
    };
  }

  const dbState = loadDatabase();
  const normalizedWithoutAt = key.replace(/^@/, '');
  const found = Object.values(dbState.accountsById).find(
    (a) =>
      a.nicknameKey === key ||
      a.nicknameKey.replace(/^@/, '') === normalizedWithoutAt
  );

  if (!found || !found.passwordHash || !verifyPasswordServer(passwordInput, found.passwordHash)) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Account not found or invalid password. Please check your credentials or join as a New Joiner.',
    };
  }

  const updatedProfile = recordDailyActivityOnProfile(found.profile);
  const updatedRecord: ServerAccountRecord = {
    ...found,
    profile: updatedProfile,
    updatedAt: Date.now(),
  };

  dbState.accountsById[found.id] = updatedRecord;
  saveDatabase(dbState);

  return {
    ok: true,
    token: signToken(updatedRecord),
    account: sanitizeAccount(updatedRecord),
  };
}

export function updateAccountPasswordServer(
  accountId: string,
  newPassword: string
): { ok: true; account: LocalAccountRecord } | { ok: false; status: number; message: string } {
  if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
    return { ok: false, status: 400, message: 'Password must be between 6 and 128 characters.' };
  }
  const dbState = loadDatabase();
  const existing = dbState.accountsById[accountId];
  if (!existing) {
    return { ok: false, status: 404, message: 'Account not found.' };
  }
  const updated: ServerAccountRecord = {
    ...existing,
    passwordHash: hashPasswordServer(newPassword),
    updatedAt: Date.now(),
  };
  dbState.accountsById[accountId] = updated;
  saveDatabase(dbState);
  return { ok: true, account: sanitizeAccount(updated) };
}

export function updateAccountProfileAndActiveCourseServer(
  accountId: string,
  patch: {
    profile?: StudentProfile;
    activeCourseId?: string | null;
    logActivity?: boolean;
  }
): LocalAccountRecord | null {
  const dbState = loadDatabase();
  const existing = dbState.accountsById[accountId];
  if (!existing) return null;

  let nextProfile = existing.profile;
  if (patch.logActivity) {
    nextProfile = recordDailyActivityOnProfile(nextProfile);
  } else if (patch.profile) {
    nextProfile = {
      ...existing.profile,
      petColor: patch.profile.petColor ?? existing.profile.petColor,
      currentStreak: patch.profile.currentStreak ?? existing.profile.currentStreak,
      bestStreak: patch.profile.bestStreak ?? existing.profile.bestStreak,
      lastActiveDate: patch.profile.lastActiveDate ?? existing.profile.lastActiveDate,
      activeDates: Array.isArray(patch.profile.activeDates)
        ? patch.profile.activeDates
        : existing.profile.activeDates,
    };
  }

  const nextActiveCourseId =
    patch.activeCourseId !== undefined ? patch.activeCourseId : existing.activeCourseId;

  const updated: ServerAccountRecord = {
    ...existing,
    profile: nextProfile,
    activeCourseId: nextActiveCourseId,
    updatedAt: Date.now(),
  };
  dbState.accountsById[accountId] = updated;
  saveDatabase(dbState);
  return sanitizeAccount(updated);
}

function buildLiveFriendProfile(
  viewerAccountId: string,
  friendAccountId: string,
  connectedAt: number,
  dbState: PersistedDatabase
): FriendProfile | null {
  const friendAcc = dbState.accountsById[friendAccountId];
  if (!friendAcc) return null;

  const friendCourses = Object.values(dbState.coursesByAccount[friendAccountId] ?? {}).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );

  const modules: FriendModuleSummary[] = friendCourses.slice(0, 6).map((course) => {
    const totalTopics = course.units.reduce((sum, u) => sum + u.topics.length, 0);
    const completedTopics = course.units.reduce(
      (sum, u) => sum + u.topics.filter((t) => t.completed).length,
      0
    );
    const progressPct =
      totalTopics > 0 ? Math.min(100, Math.round((completedTopics / totalTopics) * 100)) : 0;
    return {
      subjectName: course.subjectName,
      progressPct,
      completedTopics,
      totalTopics,
    };
  });

  const overallProgressPct =
    modules.length > 0
      ? Math.round(modules.reduce((acc, m) => acc + m.progressPct, 0) / modules.length)
      : 0;

  return {
    id: friendAcc.id,
    ownerAccountId: viewerAccountId,
    accountId: friendAcc.id,
    name: friendAcc.nickname,
    displayName: friendAcc.displayName,
    petColor: friendAcc.profile.petColor,
    currentStreak: friendAcc.profile.currentStreak,
    bestStreak: friendAcc.profile.bestStreak,
    overallProgressPct,
    modules,
    addedAt: connectedAt,
  };
}

function hydrateFriendRequestItem(
  req: ServerFriendRequestRecord,
  direction: 'incoming' | 'outgoing',
  dbState: PersistedDatabase
): FriendRequestItem | null {
  const fromAcc = dbState.accountsById[req.fromAccountId];
  const toAcc = dbState.accountsById[req.toAccountId];
  if (!fromAcc || !toAcc) return null;

  return {
    id: req.id,
    direction,
    fromAccountId: fromAcc.id,
    fromName: fromAcc.nickname,
    fromDisplayName: fromAcc.displayName,
    fromPetColor: fromAcc.profile.petColor,
    fromCurrentStreak: fromAcc.profile.currentStreak,
    fromBestStreak: fromAcc.profile.bestStreak,
    toAccountId: toAcc.id,
    toName: toAcc.nickname,
    toDisplayName: toAcc.displayName,
    toPetColor: toAcc.profile.petColor,
    toCurrentStreak: toAcc.profile.currentStreak,
    createdAt: req.createdAt,
  };
}

function buildFriendsSocialState(accountId: string, dbState: PersistedDatabase): FriendsSocialState {
  const edgeMap = dbState.friendshipsByAccount[accountId] ?? {};
  const friends: FriendProfile[] = [];
  for (const edge of Object.values(edgeMap)) {
    const live = buildLiveFriendProfile(accountId, edge.friendAccountId, edge.connectedAt, dbState);
    if (live) friends.push(live);
  }
  friends.sort((a, b) => b.currentStreak - a.currentStreak || a.name.localeCompare(b.name));

  const incomingRequests: FriendRequestItem[] = [];
  const outgoingRequests: FriendRequestItem[] = [];

  for (const req of Object.values(dbState.friendRequests)) {
    if (req.toAccountId === accountId) {
      const hydrated = hydrateFriendRequestItem(req, 'incoming', dbState);
      if (hydrated) incomingRequests.push(hydrated);
    } else if (req.fromAccountId === accountId) {
      const hydrated = hydrateFriendRequestItem(req, 'outgoing', dbState);
      if (hydrated) outgoingRequests.push(hydrated);
    }
  }

  incomingRequests.sort((a, b) => b.createdAt - a.createdAt);
  outgoingRequests.sort((a, b) => b.createdAt - a.createdAt);

  const notifications = [...(dbState.friendNotificationsByAccount[accountId] ?? [])].sort(
    (a, b) => b.createdAt - a.createdAt
  );

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    notifications,
  };
}

export function getFriendsSocialStateServer(accountId: string): FriendsSocialState {
  const dbState = loadDatabase();
  return buildFriendsSocialState(accountId, dbState);
}

export function getWorkspaceForAccountServer(accountId: string): {
  courses: CourseSyllabus[];
  friends: FriendProfile[];
  incomingRequests: FriendRequestItem[];
  outgoingRequests: FriendRequestItem[];
  notifications: FriendNotification[];
  objectiveBits: ObjectiveBitsSession[];
} {
  const dbState = loadDatabase();
  const courses = Object.values(dbState.coursesByAccount[accountId] ?? {}).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
  const social = buildFriendsSocialState(accountId, dbState);
  const objectiveBits = Object.values(dbState.objectiveBitsByAccount[accountId] ?? {}).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
  return {
    courses,
    friends: social.friends,
    incomingRequests: social.incomingRequests,
    outgoingRequests: social.outgoingRequests,
    notifications: social.notifications,
    objectiveBits,
  };
}

function isSafeRecordKey(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    id.length <= 200 &&
    id !== '__proto__' &&
    id !== 'constructor' &&
    id !== 'prototype'
  );
}

export function saveCourseForAccountServer(
  accountId: string,
  course: CourseSyllabus
): { ok: true; course: CourseSyllabus } | { ok: false; status: number; message: string } {
  if (!isSafeRecordKey(course?.id) || !course?.subjectName) {
    return { ok: false, status: 400, message: 'Invalid course payload.' };
  }
  const dbState = loadDatabase();
  if (!dbState.accountsById[accountId]) {
    return { ok: false, status: 404, message: 'Account not found.' };
  }
  if (!dbState.coursesByAccount[accountId]) {
    dbState.coursesByAccount[accountId] = {};
  }
  const scoped: CourseSyllabus = {
    ...course,
    ownerAccountId: accountId,
    updatedAt: course.updatedAt || Date.now(),
  };
  dbState.coursesByAccount[accountId][scoped.id] = scoped;
  saveDatabase(dbState);
  return { ok: true, course: scoped };
}

export function deleteCourseForAccountServer(accountId: string, courseId: string): void {
  if (!isSafeRecordKey(courseId)) return;
  const dbState = loadDatabase();
  if (dbState.coursesByAccount[accountId]) {
    delete dbState.coursesByAccount[accountId][courseId];
  }
  const acc = dbState.accountsById[accountId];
  if (acc && acc.activeCourseId === courseId) {
    dbState.accountsById[accountId] = {
      ...acc,
      activeCourseId: null,
      updatedAt: Date.now(),
    };
  }
  saveDatabase(dbState);
}

function findAccountByExactFriendName(
  dbState: PersistedDatabase,
  rawName: string
): ServerAccountRecord | null {
  const trimmed = typeof rawName === 'string' ? rawName.trim() : '';
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const compactKey = trimmed.replace(/\s+/g, '').toLowerCase();
  const withoutAt = compactKey.replace(/^@/, '');

  const accounts = Object.values(dbState.accountsById);
  const byNickname = accounts.find(
    (acc) =>
      acc.nicknameKey === compactKey ||
      acc.nicknameKey.replace(/^@/, '') === withoutAt
  );
  if (byNickname) return byNickname;

  const byDisplayName = accounts.find(
    (acc) =>
      acc.displayName.trim().toLowerCase() === lower ||
      acc.profile.name.trim().toLowerCase() === lower
  );
  return byDisplayName ?? null;
}

export function sendFriendRequestServer(
  fromAccountId: string,
  rawFriendName: string
):
  | { ok: true; message: string; targetName: string; state: FriendsSocialState }
  | { ok: false; status: number; code: string; message: string } {
  const cleanInput = typeof rawFriendName === 'string' ? rawFriendName.trim() : '';
  if (!cleanInput) {
    return {
      ok: false,
      status: 400,
      code: 'EMPTY_NAME',
      message: 'Please enter a friend name.',
    };
  }

  const dbState = loadDatabase();
  const sender = dbState.accountsById[fromAccountId];
  if (!sender) {
    return { ok: false, status: 404, code: 'ACCOUNT_NOT_FOUND', message: 'Account not found.' };
  }

  const target = findAccountByExactFriendName(dbState, cleanInput);
  if (!target) {
    return {
      ok: false,
      status: 404,
      code: 'USER_NOT_FOUND',
      message: `No user found with name "${cleanInput}". Ask them for their exact nickname or name.`,
    };
  }

  if (target.id === fromAccountId) {
    return {
      ok: false,
      status: 400,
      code: 'SELF_REQUEST',
      message: 'You cannot send a friend request to yourself.',
    };
  }

  if (dbState.friendshipsByAccount[fromAccountId]?.[target.id]) {
    return {
      ok: false,
      status: 409,
      code: 'ALREADY_FRIENDS',
      message: `${target.nickname} is already your friend.`,
    };
  }

  const existingOutgoing = Object.values(dbState.friendRequests).find(
    (r) => r.fromAccountId === fromAccountId && r.toAccountId === target.id
  );
  if (existingOutgoing) {
    return {
      ok: false,
      status: 409,
      code: 'REQUEST_ALREADY_SENT',
      message: `Friend request already sent to ${target.nickname}.`,
    };
  }

  const existingIncoming = Object.values(dbState.friendRequests).find(
    (r) => r.fromAccountId === target.id && r.toAccountId === fromAccountId
  );
  if (existingIncoming) {
    return {
      ok: false,
      status: 409,
      code: 'INCOMING_REQUEST_EXISTS',
      message: `${target.nickname} already sent you a friend request. Check your Requests tab to accept!`,
    };
  }

  const now = Date.now();
  const requestId = `freq-${now}-${crypto.randomBytes(4).toString('hex')}`;
  dbState.friendRequests[requestId] = {
    id: requestId,
    fromAccountId,
    toAccountId: target.id,
    createdAt: now,
  };

  if (!dbState.friendNotificationsByAccount[target.id]) {
    dbState.friendNotificationsByAccount[target.id] = [];
  }
  dbState.friendNotificationsByAccount[target.id].unshift({
    id: `fnotif-${now}-${crypto.randomBytes(3).toString('hex')}`,
    accountId: target.id,
    type: 'friend_request',
    message: `${sender.nickname} sent you a friend request.`,
    fromAccountId: sender.id,
    fromName: sender.nickname,
    requestId,
    read: false,
    createdAt: now,
  });
  dbState.friendNotificationsByAccount[target.id] = dbState.friendNotificationsByAccount[
    target.id
  ].slice(0, 30);

  saveDatabase(dbState);

  return {
    ok: true,
    message: `Friend request sent to ${target.nickname}!`,
    targetName: target.nickname,
    state: buildFriendsSocialState(fromAccountId, dbState),
  };
}

export function acceptFriendRequestServer(
  accountId: string,
  requestId: string
):
  | { ok: true; message: string; state: FriendsSocialState }
  | { ok: false; status: number; message: string } {
  if (!isSafeRecordKey(requestId)) {
    return { ok: false, status: 400, message: 'Invalid request ID.' };
  }

  const dbState = loadDatabase();
  const req = dbState.friendRequests[requestId];
  if (!req || req.toAccountId !== accountId) {
    return { ok: false, status: 404, message: 'Friend request not found.' };
  }

  const sender = dbState.accountsById[req.fromAccountId];
  const recipient = dbState.accountsById[accountId];
  if (!sender || !recipient) {
    delete dbState.friendRequests[requestId];
    saveDatabase(dbState);
    return { ok: false, status: 404, message: 'User account no longer exists.' };
  }

  const now = Date.now();
  if (!dbState.friendshipsByAccount[accountId]) {
    dbState.friendshipsByAccount[accountId] = {};
  }
  if (!dbState.friendshipsByAccount[sender.id]) {
    dbState.friendshipsByAccount[sender.id] = {};
  }

  dbState.friendshipsByAccount[accountId][sender.id] = {
    friendAccountId: sender.id,
    connectedAt: now,
  };
  dbState.friendshipsByAccount[sender.id][accountId] = {
    friendAccountId: accountId,
    connectedAt: now,
  };

  delete dbState.friendRequests[requestId];

  // Clear matching pending notification on recipient & notify sender of acceptance
  if (dbState.friendNotificationsByAccount[accountId]) {
    dbState.friendNotificationsByAccount[accountId] = dbState.friendNotificationsByAccount[
      accountId
    ].filter((n) => n.requestId !== requestId);
  }

  if (!dbState.friendNotificationsByAccount[sender.id]) {
    dbState.friendNotificationsByAccount[sender.id] = [];
  }
  dbState.friendNotificationsByAccount[sender.id].unshift({
    id: `fnotif-${now}-${crypto.randomBytes(3).toString('hex')}`,
    accountId: sender.id,
    type: 'request_accepted',
    message: `${recipient.nickname} accepted your friend request!`,
    fromAccountId: recipient.id,
    fromName: recipient.nickname,
    read: false,
    createdAt: now,
  });
  dbState.friendNotificationsByAccount[sender.id] = dbState.friendNotificationsByAccount[
    sender.id
  ].slice(0, 30);

  saveDatabase(dbState);
  return {
    ok: true,
    message: `You and ${sender.nickname} are now friends!`,
    state: buildFriendsSocialState(accountId, dbState),
  };
}

export function removeFriendRequestServer(
  accountId: string,
  requestId: string
):
  | { ok: true; state: FriendsSocialState }
  | { ok: false; status: number; message: string } {
  if (!isSafeRecordKey(requestId)) {
    return { ok: false, status: 400, message: 'Invalid request ID.' };
  }

  const dbState = loadDatabase();
  const req = dbState.friendRequests[requestId];
  if (!req || (req.toAccountId !== accountId && req.fromAccountId !== accountId)) {
    return { ok: false, status: 404, message: 'Friend request not found.' };
  }

  delete dbState.friendRequests[requestId];

  if (dbState.friendNotificationsByAccount[req.toAccountId]) {
    dbState.friendNotificationsByAccount[req.toAccountId] = dbState.friendNotificationsByAccount[
      req.toAccountId
    ].filter((n) => n.requestId !== requestId);
  }

  saveDatabase(dbState);
  return {
    ok: true,
    state: buildFriendsSocialState(accountId, dbState),
  };
}

export function removeFriendForAccountServer(
  accountId: string,
  friendAccountId: string
): FriendsSocialState {
  if (isSafeRecordKey(friendAccountId)) {
    const dbState = loadDatabase();
    if (dbState.friendshipsByAccount[accountId]) {
      delete dbState.friendshipsByAccount[accountId][friendAccountId];
    }
    if (dbState.friendshipsByAccount[friendAccountId]) {
      delete dbState.friendshipsByAccount[friendAccountId][accountId];
    }
    saveDatabase(dbState);
    return buildFriendsSocialState(accountId, dbState);
  }
  return getFriendsSocialStateServer(accountId);
}

export function markFriendNotificationsReadServer(accountId: string): FriendsSocialState {
  const dbState = loadDatabase();
  const list = dbState.friendNotificationsByAccount[accountId] ?? [];
  dbState.friendNotificationsByAccount[accountId] = list.map((n) => ({ ...n, read: true }));
  saveDatabase(dbState);
  return buildFriendsSocialState(accountId, dbState);
}

export function saveObjectiveBitsForAccountServer(
  accountId: string,
  session: ObjectiveBitsSession
): ObjectiveBitsSession {
  if (!isSafeRecordKey(session?.id)) {
    throw new Error('Invalid session id');
  }
  const dbState = loadDatabase();
  if (!dbState.objectiveBitsByAccount[accountId]) {
    dbState.objectiveBitsByAccount[accountId] = {};
  }
  const scoped: ObjectiveBitsSession = {
    ...session,
    ownerAccountId: accountId,
    updatedAt: session.updatedAt || Date.now(),
  };
  dbState.objectiveBitsByAccount[accountId][scoped.id] = scoped;
  saveDatabase(dbState);
  return scoped;
}

export function deleteObjectiveBitsForAccountServer(accountId: string, sessionId: string): void {
  if (!isSafeRecordKey(sessionId)) return;
  const dbState = loadDatabase();
  if (dbState.objectiveBitsByAccount[accountId]) {
    delete dbState.objectiveBitsByAccount[accountId][sessionId];
    saveDatabase(dbState);
  }
}
