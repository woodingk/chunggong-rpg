// 하루 한 번 청소: 7일 유예가 지난 계정 삭제, 쓸모가 끝난 시도 제한 기록과 오래된 이상 활동 기록 지우기.
// 따로 예약 작업을 두지 않고, 하루의 첫 접속이 겸사겸사 처리한다.
import { FieldPath } from '@google-cloud/firestore';
import { count, getDb, quotaDay, refs } from './store.js';
import { getIndex } from './ranking.js';

const KEEP_ANOMALIES_MS = 90 * 24 * 60 * 60_000;
let checkedDay = null;

async function deleteAccount(username, now) {
  const devices = await refs.devices().where(new FieldPath('accounts', username, 'slot_active'), '==', true).get();
  count(Math.max(1, devices.size));
  const removed = await getDb().runTransaction(async tx => {
    const player = (await tx.get(refs.player(username))).data();
    if (player?.status !== 'pending_delete' || player.delete_scheduled_at > now) return false;   // 그 사이 취소했으면 그대로 둔다
    const nickname = player.character?.nickname || player.draft?.nickname;
    if (nickname) tx.delete(refs.nickname(nickname));
    tx.delete(refs.secret(username));
    tx.delete(refs.player(username));
    for (const device of devices.docs) {
      const accounts = { ...device.data().accounts };
      delete accounts[username];
      tx.update(device.ref, { accounts, updated_at: now });
    }
    return true;
  });
  count(1, removed ? 3 + devices.size : 0);
  return removed;
}

export async function finalizeDueDeletions() {
  const now = Date.now();
  const due = await refs.players().where('delete_scheduled_at', '<=', now).limit(50).get();
  count(Math.max(1, due.size));
  const removed = [];
  for (const doc of due.docs) if (await deleteAccount(doc.id, now)) removed.push(doc.id);
  if (removed.length) await getIndex({ force: true, remove: removed });
  return removed;
}

async function deleteWhere(query) {
  const old = await query.limit(200).get();
  count(Math.max(1, old.size));
  if (old.empty) return;
  const batch = getDb().batch();
  old.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

export async function dailyCleanup() {
  const day = quotaDay();
  if (checkedDay === day) return false;
  checkedDay = day;
  const ref = refs.cleanup();
  const mine = await getDb().runTransaction(async tx => {
    if ((await tx.get(ref)).data()?.day === day) return false;
    tx.set(ref, { day, at: Date.now() });
    return true;
  });
  count(1, mine ? 1 : 0);
  if (!mine) return false;
  await finalizeDueDeletions();
  await deleteWhere(refs.rateLimits().where('expires_at', '<', Date.now()));
  await deleteWhere(refs.anomalies().where('created_at', '<', Date.now() - KEEP_ANOMALIES_MS));
  return true;
}

export function forgetCleanupDay() { checkedDay = null; }
