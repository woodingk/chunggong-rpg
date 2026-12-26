// 다운로드판 만들기: 코드·그림·글꼴 모양을 HTML 파일 하나에 모두 담는다.
// 받은 사람은 설치 없이 두 번 눌러 브라우저로 열면 되고, 인터넷·서버를 쓰지 않는다(기록은 그 브라우저에 저장).
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import sharp from 'sharp';

const OUT = 'dist-offline/chunggong-rpg.html';
const ASSET_URL = /new URL\((['`])\.\.\/(assets\/[^'`]+)\1\s*,\s*import\.meta\.url\)\.href/g;

const sources = (await readdir('src')).filter(n => n.endsWith('.js'));
const code = Object.fromEntries(await Promise.all(sources.map(async n => [n, await readFile(`src/${n}`, 'utf8')])));

// 코드가 실제로 부르는 그림만 담는다. `${file}` 이 든 주소는 그 폴더의 png 를 모두 담는다.
const wanted = new Set();
for (const text of Object.values(code)) {
  for (const [, , ref] of text.matchAll(ASSET_URL)) {
    if (!ref.includes('${')) { wanted.add(ref); continue; }
    const dir = path.posix.dirname(ref);
    for (const n of await readdir(dir)) if (n.endsWith('.png')) wanted.add(`${dir}/${n}`);
  }
}

// 픽셀이 그대로인 무손실 WebP 로 바꿔 파일 크기를 줄인다(exact: 투명한 곳의 색까지 보존).
const images = {};
await Promise.all([...wanted].map(async file => {
  const webp = await sharp(await readFile(file)).webp({ lossless: true, exact: true, effort: 4 }).toBuffer();
  images[file] = `data:image/webp;base64,${webp.toString('base64')}`;
}));

const bundled = await build({
  entryPoints: ['src/main.js'], bundle: true, write: false, format: 'iife', minify: true, target: 'es2022', charset: 'utf8', legalComments: 'none',
  plugins: [{
    name: 'inline-assets',
    setup(b) {
      b.onLoad({ filter: /[/\\]src[/\\][^/\\]+\.js$/ }, args => {
        let contents = code[path.basename(args.path)];
        if (path.basename(args.path) === 'main.js') contents = contents.split('\n').filter(l => !l.includes("import('./qa.js')")).join('\n');
        contents = contents.replace(ASSET_URL, (_, quote, ref) => `globalThis.CHMR_ASSETS[${quote}${ref}${quote}]`);
        if (contents.includes('import.meta')) throw new Error(`${args.path}: 처리하지 못한 import.meta 가 남았습니다.`);
        return { contents, loader: 'js' };
      });
    },
  }],
});
const script = bundled.outputFiles[0].text;

let html = await readFile('index.html', 'utf8');
for (const [tag, href] of html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)">/g)) {
  const css = await readFile(href, 'utf8');
  if (/url\((?!['"]?data:)/.test(css) || css.includes('</')) throw new Error(`${href}: 파일 하나에 담을 수 없는 내용이 있습니다.`);
  html = html.replace(tag, () => `<style>${css}</style>`);
}
const safe = text => text.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const entry = '<script type="module" src="./src/main.js"></script>';
if (!html.includes(entry)) throw new Error('index.html 의 시작 스크립트를 찾지 못했습니다.');
html = html.replace(entry, () => `<script>globalThis.CHMR_OFFLINE=true;globalThis.CHMR_ASSETS=${JSON.stringify(images)};</script>\n<script>${safe(script)}</script>`);

await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, html);
console.log(`${OUT} · 그림 ${wanted.size}개 · ${((await stat(OUT)).size / 1e6).toFixed(1)}MB`);
