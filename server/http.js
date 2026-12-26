// Vercel 함수와 이 PC의 개발 서버가 함께 쓰는 요청 입구.
import { flushUsage, isConfigured } from './store.js';
import { ipHash } from './security.js';
import { ApiError } from './errors.js';

const MAX_BODY = 64 * 1024;
const BURST = { requests: 60, windowMs: 20_000 };   // 한 사람이 20초에 60번 넘게 부르면 잠시 막는다

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

const recent = new Map();
function tooFast(key) {
  const now = Date.now();
  const slot = recent.get(key);
  if (!slot || now - slot.at > BURST.windowMs) {
    if (recent.size > 5000) recent.clear();
    recent.set(key, { at: now, n: 1 });
    return false;
  }
  return ++slot.n > BURST.requests;
}

function clientIp(request) {
  return request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
}

function describe(err) {
  if (err instanceof ApiError) return [{ error: err.message, code: err.code, ...err.extra }, err.status];
  if (err?.message === 'SERVER_NOT_CONFIGURED') return [{ error: '온라인 서버가 아직 연결되지 않았습니다. 로그인 없이 혼자 하기를 이용해 주세요.', code: 'SERVER_NOT_CONFIGURED' }, 503];
  if (err?.code === 8) return [{ error: '오늘의 무료 서버 사용량을 모두 썼습니다. 오후 5시 무렵(한국 시각) 다시 열립니다.', code: 'USAGE_LIMIT' }, 503];
  if ([4, 10, 14].includes(err?.code)) return [{ error: '서버가 잠시 붐빕니다. 조금 뒤 다시 시도해 주세요.', code: 'SERVER_BUSY' }, 503];
  return [{ error: '서버 처리 중 오류가 발생했습니다.', code: 'SERVER_ERROR' }, 500];
}

/** handler(body, { token, ip }) 를 POST 요청으로 감싼다. 비밀번호·토큰이 남지 않도록 요청 내용은 기록하지 않는다. */
export function endpoint(handler) {
  return async function POST(request) {
    try {
      if (!(request.headers.get('content-type') || '').startsWith('application/json')) return json({ error: '잘못된 요청 형식입니다.', code: 'BAD_REQUEST' }, 415);
      if (!isConfigured()) throw new Error('SERVER_NOT_CONFIGURED');
      const raw = await request.text();
      if (raw.length > MAX_BODY) return json({ error: '요청이 너무 큽니다.', code: 'BAD_REQUEST' }, 413);
      let body;
      try { body = JSON.parse(raw || '{}'); } catch { body = null; }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: '잘못된 요청 형식입니다.', code: 'BAD_REQUEST' }, 400);

      const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
      if (token && tooFast(token.slice(-43))) return json({ error: '요청이 너무 빠릅니다. 잠시 뒤 다시 시도해 주세요.', code: 'TOO_FAST' }, 429);
      return json(await handler(body, { token, ip: ipHash(clientIp(request)) }) ?? {});
    } catch (err) {
      const [body, status] = describe(err);
      if (!(err instanceof ApiError) && body.code !== 'SERVER_NOT_CONFIGURED') console.error('[api]', body.code, err?.stack || err);
      return json(body, status);
    } finally {
      await flushUsage().catch(() => {});
    }
  };
}
