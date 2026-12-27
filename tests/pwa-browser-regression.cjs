"use strict";
// Real Chromium service worker, synthetic local site. Node 22+, no dependencies.
// No production URLs, Supabase SDK, credentials or banking data.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os");
const {spawn,spawnSync}=require("node:child_process");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=12000){
  const end=Date.now()+ms;let last;
  while(Date.now()<end){try{const v=await fn();if(v)return v;}catch(e){last=e;}await sleep(100);}
  throw Error("Timeout: "+label+(last?" ("+last.message+")":""));
}
async function main(){
  const root=path.join(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
  const sw=read("sw.js"),reg=read("pwa-register.js");
  let unavailable=false,version=1,requests=[];
  const base="/fixture/";
  const server=http.createServer((req,res)=>{
    requests.push(req.url);
    const u=new URL(req.url,"http://127.0.0.1");
    if(u.pathname===base+"sw.js"||u.pathname===base+"pwa-register.js"){
      res.writeHead(200,{"Content-Type":"text/javascript","Cache-Control":"no-store"});
      res.end(u.pathname.endsWith("/sw.js")?sw+"\n// fixture version "+version:reg);return;
    }
    if(u.pathname===base||u.pathname===base+"index.html"){
      if(unavailable){req.socket.destroy();return;}
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});
      res.end('<!doctype html><meta charset="utf-8"><title>Fixture local</title><p id="online">ONLINE FIXTURE</p><script src="./pwa-register.js" defer></script>');return;
    }
    res.writeHead(404,{"Cache-Control":"no-store"});res.end("fixture 404");
  });
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"mf-pwa-"));
  let child,socket,closeBrowser;
  try{
    await new Promise(r=>server.listen(0,"127.0.0.1",r));
    const origin="http://127.0.0.1:"+server.address().port,url=origin+base;
    const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(x=>spawnSync(x,["--version"],{encoding:"utf8"}).status===0);
    if(!chrome)throw Error("Chromium not found");
    child=spawn(chrome,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--remote-debugging-port=0","--user-data-dir="+dir,"about:blank"],{stdio:"ignore",detached:process.platform!=="win32"});
    const port=await until(()=>{const f=path.join(dir,"DevToolsActivePort");return fs.existsSync(f)&&fs.readFileSync(f,"utf8").split("\n")[0];},"DevTools port");
    const page=await until(async()=>{const targets=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();return targets.find(t=>t.type==="page"&&t.webSocketDebuggerUrl);},"page target");
    socket=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
    let id=0;const pending=new Map();
    socket.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);const cb=pending.get(msg.id);if(!cb)return;pending.delete(msg.id);clearTimeout(cb.timer);msg.error?cb.reject(Error(msg.error.message)):cb.resolve(msg.result);});
    function cdp(method,params={}){
      return new Promise((resolve,reject)=>{
        const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error("CDP timeout "+method));},10000);
        pending.set(n,{resolve,reject,timer});socket.send(JSON.stringify({id:n,method,params}));
      });
    }
    async function evaluate(expression){
      const x=await cdp("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
      if(x.exceptionDetails)throw Error("Evaluation failed: "+expression);
      return x.result.value;
    }
    closeBrowser=()=>cdp("Browser.close");
    await cdp("Page.enable");
    async function go(target){await cdp("Page.navigate",{url:target});}
    const passed=[];function check(v,label){if(!v)throw Error(label);passed.push(label);}
    await go(url);
    await until(()=>evaluate("Boolean(document.getElementById('online'))"),"online fixture");
    await until(()=>evaluate("navigator.serviceWorker.getRegistration().then(r=>Boolean(r?.active&&r.active.state==='activated'))"),"installed worker");
    check(await evaluate("navigator.serviceWorker.getRegistration().then(r=>r.scope)")===url,"Worker activates in intended local scope");
    check(await evaluate("navigator.serviceWorker.controller===null"),"First open not forcibly claimed");
    await go(url+"index.html");
    await until(()=>evaluate("location.pathname.endsWith('/index.html')&&Boolean(document.getElementById('online'))&&Boolean(navigator.serviceWorker.controller)"),"controlled navigation");
    check(await evaluate("navigator.serviceWorker.controller.scriptURL")===url+"sw.js","Second navigation controlled by real worker");
    check(await evaluate("caches.keys().then(k=>k.length)")===0,"Cache Storage empty after online navigation");
    await go(url+"?code=fictitious");
    await until(()=>evaluate("location.search==='?code=fictitious'&&Boolean(document.getElementById('online'))"),"query navigation");
    check(requests.includes(base+"?code=fictitious"),"Authorization-like query reaches server");
    unavailable=true;
    await go(url);
    await until(()=>evaluate("location.search===''&&document.title==='Mis Finanzas sin conexión'"),"real offline fallback");
    check(await evaluate("document.body.innerText.includes('datos financieros no están disponibles sin conexión')&&!document.getElementById('online')"),"Unreachable network shows private-data-free fallback");
    check(await evaluate("caches.keys().then(k=>k.length)")===0,"Cache Storage still empty offline");
    unavailable=false;
    await go(url+"index.html");
    await until(()=>evaluate("Boolean(document.getElementById('online'))&&location.pathname.endsWith('/index.html')"),"reconnected");
    check(await evaluate("Boolean(navigator.serviceWorker.controller)"),"Reconnection restores online navigation");
    version=2;
    await evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)");
    await until(()=>evaluate("navigator.serviceWorker.getRegistration().then(r=>Boolean(r.waiting&&r.waiting.state==='installed'))"),"waiting update");
    check(await evaluate("navigator.serviceWorker.getRegistration().then(r=>r.active===navigator.serviceWorker.controller&&Boolean(r.waiting))"),"New worker waits; open session not forcibly replaced");
    check(await evaluate("caches.keys().then(k=>k.length)")===0,"No Cache Storage after update");
    passed.forEach(n=>console.log("PASS "+n));console.log(passed.length+" live worker checks passed");
  }finally{
    if(child){
      const ended=new Promise(resolve=>{
        if(child.exitCode!==null||child.signalCode!==null)resolve(true);
        else child.once("close",()=>resolve(true));
      });
      // Browser.close gives all renderer/profile processes a chance to flush and exit.
      if(closeBrowser)await Promise.race([closeBrowser().catch(()=>{}),sleep(1500)]);
      const graceful=await Promise.race([ended,sleep(3000).then(()=>false)]);
      if(!graceful){
        if(process.platform!=="win32"){try{process.kill(-child.pid,"SIGKILL");}catch(e){if(e.code!=="ESRCH")throw e;}}
        else child.kill("SIGKILL");
        await ended;
      }
    }
    if(socket)socket.close();
    server.close();
    // Remove only the unique fixture profile; asynchronous Chromium children may
    // finish writing shortly after Browser.close.
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:12,retryDelay:200});
  }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
