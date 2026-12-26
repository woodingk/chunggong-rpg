// Firestore 연결, 짧은 기억(캐시), 하루 사용량 추정. 이 프로젝트에서 데이터베이스를 직접 여는 곳은 여기뿐이다.
import { Firestore, FieldValue } from '@google-cloud/firestore';

const LIVE_TTL_MS = 30_000;   // 운영 설정·공지·전체 보상: 관리자가 바꾸면 최대 30초 뒤 반영
const USAGE_TTL_MS = 120_000;

export const DEFAULT_SETTINGS = Object.freeze({
  max_accounts: 1000,
  signup_enabled: true,
  maintenance_mode: false,
  maintenance_message: '서버 점검 중입니다. 잠시 후 다시 접속해 주세요.',
  device_account_limit: 3,
  usage_warn_pct: 70,
  usage_block_signup_pct: 85,
  usage_block_session_pct: 95,
});
// Firestore 무료 한도(프로젝트당 하루). 태평양 시간 자정에 초기화된다.
export const DAILY_QUOTA = Object.freeze({ reads: 50_000, writes: 20_000 });
export const ACCOUNT_CAP = 3000;   // 랭킹 색인 문서(최대 1MB)에 안전하게 들어가는 계정 수

let db = null;

function credentials() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(text);
}

export const onEmulator = () => !!process.env.FIRESTORE_EMULATOR_HOST;
export const isConfigured = () => onEmulator() || !!process.env.FIREBASE_SERVICE_ACCOUNT;

/** 로그인 표시·접속 주소 해시에 쓰는 비밀값의 재료. 서비스 계정 열쇠에서 얻으므로 따로 입력할 값이 없다. */
export function secretMaterial() {
  if (process.env.CHMR_TOKEN_SECRET) return process.env.CHMR_TOKEN_SECRET;
  const key = credentials()?.private_key;
  if (key) return key;
  if (onEmulator()) return 'emulator-only-secret';
  throw new Error('SERVER_NOT_CONFIGURED');
}

export function getDb() {
  if (db) return db;
  if (onEmulator()) {
    db = new Firestore({ projectId: process.env.GCLOUD_PROJECT || 'demo-chunggong-rpg', ignoreUndefinedProperties: true });
  } else {
    const account = credentials();
    if (!account) throw new Error('SERVER_NOT_CONFIGURED');
    db = new Firestore({
      projectId: account.project_id,
      credentials: { client_email: account.client_email, private_key: account.private_key },
      ignoreUndefinedProperties: true,
      preferRest: true,   // 서버 함수가 새로 켜질 때 gRPC 연결을 만들지 않아 더 빨리 응답한다
    });
  }
  return db;
}

export const refs = {
  player: id => getDb().collection('players').doc(id),
  players: () => getDb().collection('players'),
  secret: id => getDb().collection('secrets').doc(id),
  nickname: name => getDb().collection('nicknames').doc(name),
  device: id => getDb().collection('devices').doc(id),
  devices: () => getDb().collection('devices'),
  rateLimit: id => getDb().collection('rateLimits').doc(id),
  rateLimits: () => getDb().collection('rateLimits'),
  live: () => getDb().collection('config').doc('live'),
  admin: () => getDb().collection('config').doc('admin'),
  ranking: () => getDb().collection('config').doc('ranking'),
  cleanup: () => getDb().collection('config').doc('cleanup'),
  grant: id => getDb().collection('grants').doc(id),
  grants: () => getDb().collection('grants'),
  anomalies: () => getDb().collection('anomalies'),
  audit: () => getDb().collection('audit'),
  usage: day => getDb().collection('usage').doc(day),
};

// ── 사용량 추정 ─────────────────────────────────────────────
// 요청마다 기록하면 기록 자체가 한도를 잡아먹는다. 그래서 일부 요청만 뽑아 그만큼 크게 더한다(평균은 실제 값과 같다).
const SAMPLE = 25;
const tally = { reads: 0, writes: 0 };

export function count(reads, writes = 0) { tally.reads += reads; tally.writes += writes; }

export const quotaDay = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now);

export async function flushUsage(rng = Math.random) {
  const cost = tally.writes + tally.reads / 5;
  if (!cost) return;
  const chance = Math.min(1, cost / SAMPLE);
  const { reads, writes } = tally;
  tally.reads = 0; tally.writes = 0;
  if (rng() >= chance) return;
  await refs.usage(quotaDay()).set({
    reads: FieldValue.increment(Math.round(reads / chance)),
    writes: FieldValue.increment(Math.round(writes / chance) + 1),
    updated_at: Date.now(),
  }, { merge: true });
}

// ── 짧은 기억 ──────────────────────────────────────────────
let live = null, liveAt = 0, usage = null, usageAt = 0;

export async function getLive({ fresh = false } = {}) {
  if (!fresh && live && Date.now() - liveAt < LIVE_TTL_MS) return live;
  const snap = await refs.live().get();
  count(1);
  const data = snap.data() || {};
  live = {
    settings: { ...DEFAULT_SETTINGS, ...data.settings },
    notices: data.notices || [],
    grants: data.grants || [],
  };
  liveAt = Date.now();
  return live;
}

/** 운영 설정·공지·전체 보상을 한 문서 안에서 고친다. */
export async function updateLive(change) {
  const result = await getDb().runTransaction(async tx => {
    const snap = await tx.get(refs.live());
    const data = snap.data() || {};
    const next = {
      settings: { ...DEFAULT_SETTINGS, ...data.settings }, notices: data.notices || [], grants: data.grants || [],
    };
    const out = change(next);
    tx.set(refs.live(), next);
    return out;
  });
  count(1, 1);
  live = null;
  return result;
}

export async function getUsage({ fresh = false } = {}) {
  const day = quotaDay();
  if (fresh || !usage || usage.day !== day || Date.now() - usageAt > USAGE_TTL_MS) {
    const snap = await refs.usage(day).get();
    count(1);
    usage = { day, reads: snap.data()?.reads || 0, writes: snap.data()?.writes || 0 };
    usageAt = Date.now();
  }
  const { settings } = await getLive();
  const pct = (used, quota) => Math.round((used / quota) * 1000) / 10;
  const readPct = pct(usage.reads, DAILY_QUOTA.reads);
  const writePct = pct(usage.writes, DAILY_QUOTA.writes);
  const max = Math.max(readPct, writePct);
  return {
    day, reads: usage.reads, writes: usage.writes,
    read_quota: DAILY_QUOTA.reads, write_quota: DAILY_QUOTA.writes, read_pct: readPct, write_pct: writePct, max_pct: max,
    warn_triggered: max >= settings.usage_warn_pct,
    signup_blocked: max >= settings.usage_block_signup_pct,
    session_blocked: max >= settings.usage_block_session_pct,
  };
}

export async function logAnomaly(event_type, severity, fields) {
  count(0, 1);
  await refs.anomalies().add({ event_type, severity, created_at: Date.now(), ...fields });
}

export function resetCaches() { live = null; usage = null; tally.reads = 0; tally.writes = 0; }

export const iso = ms => (ms ? new Date(ms).toISOString() : null);
