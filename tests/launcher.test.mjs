import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';

async function runAgainst(handler) {
  const listener=http.createServer(handler);
  await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
  try {
    const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(listener.address().port)}});
    let output='';
    child.stdout.on('data',chunk=>output+=chunk);
    child.stderr.on('data',chunk=>output+=chunk);
    const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});
    return {code,output};
  } finally {await new Promise(resolve=>listener.close(resolve));}
}
test('duplicate launch reuses the existing game without EADDRINUSE crash',async()=>{
  const index=await readFile('index.html');
  const manifest=await readFile('package.json');
  const result=await runAgainst((req,res)=>res.end(req.url==='/package.json'?manifest:index));
  assert.equal(result.code,0,result.output);
  assert.match(result.output,/already running/);
  assert.doesNotMatch(result.output,/Unhandled/);
});
test('unrelated occupied port reports an actionable error without claiming game is running',async()=>{
  const result=await runAgainst((req,res)=>res.end('another application'));
  assert.equal(result.code,1);
  assert.match(result.output,/another application/);
  assert.doesNotMatch(result.output,/Unhandled|already running/);
});
test('Windows launcher has CRLF lines and only ASCII commands',async()=>{
  const content=await readFile('게임 실행.cmd','utf8');
  assert.equal(content.replaceAll('\r\n','').includes('\n'),false);
  assert.match(content,/cd \/d "%~dp0"/);
  assert.equal([...content].every(c=>c.charCodeAt(0)<128),true);
});
