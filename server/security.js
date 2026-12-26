// 비밀번호·복구 코드 저장, 로그인 표시(토큰) 서명, 접속 주소 가림.
import { createHash, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { secretMaterial } from './store.js';

const scryptAsync = promisify(scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 헷갈리는 I·O·0·1 제외

const keys = new Map();
function key(purpose) {
  const material = secretMaterial();
  const id = `${purpose}:${material.length}:${material.slice(-24)}`;
  if (!keys.has(id)) keys.set(id, Buffer.from(hkdfSync('sha256', material, 'chunggong-rpg', purpose, 32)));
  return keys.get(id);
}

export const randomHex = (bytes = 16) => randomBytes(bytes).toString('hex');
export const sha256 = text => createHash('sha256').update(String(text)).digest('hex');
export const hmac = (purpose, text) => createHmac('sha256', key(purpose)).update(String(text)).digest();
export const ipHash = ip => hmac('ip', ip || 'unknown').toString('hex').slice(0, 32);

export function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function hashPassword(password, salt = randomHex(16)) {
  const hash = await scryptAsync(String(password).normalize('NFC'), salt, 32, SCRYPT);
  return { salt, hash: hash.toString('hex') };
}

export async function verifyPassword(password, stored) {
  const { hash } = await hashPassword(password, stored?.salt || 'no-such-account');   // 계정이 없어도 같은 시간을 쓴다
  return !!stored?.hash && safeEqual(hash, stored.hash);
}

export function newRecoveryCode() {
  const raw = Array.from(randomBytes(16), b => RECOVERY_ALPHABET[b % 32]).join('');
  return raw.match(/.{4}/g).join('-');
}
export const normalizeRecoveryCode = code => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const hashRecoveryCode = (code, salt) => sha256(`chunggong-recovery:${salt}:${normalizeRecoveryCode(code)}`);

/** 내용을 읽을 수는 있지만 서버 비밀값 없이는 고칠 수 없는 짧은 문자열. */
export function sign(purpose, payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${hmac(purpose, body).toString('base64url')}`;
}
export function unsign(purpose, token) {
  const [body, mac, extra] = String(token || '').split('.');
  if (!body || !mac || extra !== undefined || !safeEqual(mac, hmac(purpose, body).toString('base64url'))) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}
