import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
const root=path.dirname(fileURLToPath(import.meta.url)),port=Number(process.env.PORT||4173);
const address=`http://127.0.0.1:${port}`;
// 내려받은 그대로라 아직 빌드하지 않았으면 원본 화면을 연다.
const home=address+(existsSync(path.join(root,'dist','index.html'))?'/dist/index.html':'/index.html');
function openGame(){
  if(!process.argv.includes('--open'))return;
  const browser=spawn('explorer.exe',[home],{windowsHide:true,stdio:'ignore'});
  browser.on('error',error=>console.error('Open this address in your browser: '+home,error.message));
  browser.unref();
}
// 온라인 기능 개발용. FIRESTORE_EMULATOR_HOST(모의 데이터베이스)를 켰을 때만 배포판과 같은 api/*.js 를 연결한다.
// 평소처럼 게임만 켜면 api 는 없고, 혼자 하기만 된다.
async function serveApi(name,req,res){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>1e6){res.writeHead(413).end();return;}chunks.push(chunk);}
  const module=await import(`./api/${name}.js`);
  const reply=await module.POST(new Request(address+req.url,{method:'POST',headers:{...req.headers,'x-real-ip':req.socket.remoteAddress},body:Buffer.concat(chunks)}));
  res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.json':'application/json','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{try{let raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const api=/^\/api\/(auth|game|admin)$/.exec(raw);if(api&&req.method==='POST'){if(process.env.FIRESTORE_EMULATOR_HOST)await serveApi(api[1],req,res);else res.writeHead(503,{'Content-Type':types['.json']}).end(JSON.stringify({error:'이 컴퓨터에는 온라인 서버가 없습니다. 로그인 없이 혼자 하기를 눌러 주세요.',code:'SERVER_NOT_CONFIGURED'}));return;}if(raw==='/admin'||raw==='/admin/')raw='/admin/index.html';const name=path.resolve(root,'.'+(raw==='/'?'/index.html':raw));if(!name.startsWith(root+path.sep)||raw.split('/').some(p=>p.startsWith('.'))){res.writeHead(403).end();return;}if(!(await stat(name)).isFile())throw Error('not file');res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(await readFile(name));}catch{res.writeHead(404).end('Not found');}});
server.on('error',async error=>{
  if(error.code==='EADDRINUSE'){
    try{
      for(const name of ['index.html','package.json']){
        const response=await fetch(address+'/'+name,{signal:AbortSignal.timeout(2000)});
        if(!response.ok||await response.text()!==await readFile(path.join(root,name),'utf8'))throw Error('different server');
      }
      console.log('School RPG is already running: '+home);
      openGame();
      return;
    }catch{
      console.error('Port '+port+' is in use by another application. Close that application and try again.');
    }
  }else console.error('Cannot start School RPG: '+error.message);
  process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
  console.log('School RPG: '+home);
  console.log('Keep this window open while playing. Press Ctrl+C to stop.');
  openGame();
});
