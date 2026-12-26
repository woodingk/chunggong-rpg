// 모의 Firestore 를 켠다. Firebase 계정·인터넷·실제 프로젝트를 쓰지 않고, 끄면 내용도 사라진다.
//   node scripts/emulator.mjs            모의 데이터베이스만
//   node scripts/emulator.mjs --serve    모의 데이터베이스 + 게임 서버(http://127.0.0.1:4173)
//   node scripts/emulator.mjs --test     모의 데이터베이스 + 서버 자동 테스트
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const HOST = '127.0.0.1';
const PORT = Number(process.env.EMULATOR_PORT || 8085);
const mode = process.argv[2] || '';

function findJar() {
  const dir = process.env.FIREBASE_EMULATORS_PATH || path.join(os.homedir(), '.cache', 'firebase', 'emulators');
  try {
    const jar = readdirSync(dir).filter(n => /^cloud-firestore-emulator-v[\d.]+\.jar$/.test(n)).sort().pop();
    if (jar) return path.join(dir, jar);
  } catch { /* 아래 안내로 */ }
  console.error('Firestore 모의 서버가 없습니다. 먼저 실행하세요: npx firebase-tools setup:emulators:firestore (Java 21 이상 필요)');
  process.exit(1);
}

const isOpen = () => new Promise(resolve => {
  const socket = net.connect(PORT, HOST, () => { socket.destroy(); resolve(true); });
  socket.on('error', () => resolve(false));
});

if (await isOpen()) { console.error(`${PORT} 포트를 이미 다른 프로그램이 쓰고 있습니다. EMULATOR_PORT 로 다른 번호를 정하세요.`); process.exit(1); }
const java = spawn('java', ['-Xmx512m', '-jar', findJar(), '--host', HOST, '--port', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'] });
java.on('error', err => { console.error('Java 를 실행하지 못했습니다:', err.message); process.exit(1); });
let child = null;
const stop = code => { child?.kill(); java.kill(); process.exit(code); };
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
java.on('exit', code => { child?.kill(); process.exit(code ?? 1); });

for (let i = 0; !(await isOpen()); i++) {
  if (i > 150) { console.error('모의 데이터베이스가 켜지지 않았습니다.'); stop(1); }
  await new Promise(r => setTimeout(r, 100));
}
const env = { ...process.env, FIRESTORE_EMULATOR_HOST: `${HOST}:${PORT}`, GCLOUD_PROJECT: 'demo-chunggong-rpg' };
if (mode === '--test') {
  const files = process.argv.slice(3);
  child = spawn(process.execPath, ['--test', '--test-concurrency=4', ...(files.length ? files : readdirSync('tests/server').filter(n => n.endsWith('.test.mjs')).map(n => `tests/server/${n}`))], { env, stdio: 'inherit' });
  child.on('exit', code => stop(code ?? 1));
} else if (mode === '--serve') {
  child = spawn(process.execPath, ['server.mjs'], { env: { ADMIN_SETUP_CODE: 'local-setup-code', ...env }, stdio: 'inherit' });
  child.on('exit', code => stop(code ?? 1));
} else console.log(`FIRESTORE_EMULATOR_HOST=${HOST}:${PORT}`);
