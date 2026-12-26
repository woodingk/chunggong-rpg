import {mkdir,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
for(const file of readdirSync('src').filter(n=>n.endsWith('.js'))){const result=spawnSync(process.execPath,['--check',`src/${file}`],{encoding:'utf8'});if(result.status!==0)throw Error(result.stderr);}
{const adminCheck=spawnSync(process.execPath,['--check','admin/admin.js'],{encoding:'utf8'});if(adminCheck.status!==0)throw Error(adminCheck.stderr);}
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
const skipAssets=new Set(['ASSETS.md','PROMPT.md','prompt.md','campus-reference.png','hurdle-painted-parts-alpha-retry.png','hurdle-painted-parts-alpha-retry-2.png','hurdle-painted-parts-source-v1.png','hurdle-extract-alpha.ps1']);
for(const f of ['src','assets','admin','index.html',...readdirSync('.').filter(n=>n.endsWith('.css'))]){
  await cp(f,`dist/${f}`,{recursive:true,filter:src=>!skipAssets.has(src.split(/[/\\]/).pop())});
}
const main=await readFile('src/main.js','utf8');
const releaseMain=main.split(String.fromCharCode(10)).filter(line=>!line.includes("import('./qa.js')")).join(String.fromCharCode(10));
if(!releaseMain.includes('new Game()'))throw Error('Release entry point is missing');
await writeFile('dist/src/main.js',releaseMain);
await rm('dist/src/qa.js',{force:true});
await rm('dist/src/sports-qa.js',{force:true});
await cp('docs/PLAY-GUIDE.md','dist/PLAY-GUIDE.md');
console.log('Static build ready: dist/ (QA harness excluded)');
