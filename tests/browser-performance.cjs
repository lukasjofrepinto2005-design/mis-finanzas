"use strict";
// Real-clock Chromium performance of actual frontend with synthetic data. Node 22+, no dependencies.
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
  const {mockSupabase}=require("./browser-regression.cjs");
  const raw=read("index.html");
  const html=raw.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"><\/script>/,'<script>('+mockSupabase.toString()+')();</script>')
    .replace(/const SUPABASE_URL = "[^"]+";/,'const SUPABASE_URL = "https://example.invalid";')
    .replace(/const SUPABASE_KEY = "[^"]+";/,'const SUPABASE_KEY = "test-only";')
    .replace(/<script src="\.\/pwa-register\.js" defer><\/script>/,'')
    .replace("<head>",'<head><script>window.perfFixture={errors:[],shifts:[]};addEventListener("error",e=>perfFixture.errors.push(String(e.message)));addEventListener("unhandledrejection",e=>perfFixture.errors.push(String(e.reason)));new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)perfFixture.shifts.push({value:e.value,start:e.startTime});}).observe({type:"layout-shift",buffered:true});</script>');
  if(html.includes("cdn.jsdelivr.net")||!html.includes('const SUPABASE_URL = "https://example.invalid";')||!html.includes('const SUPABASE_KEY = "test-only";')||!html.includes("window.perfFixture")||html.includes('<script src="./pwa-register.js"'))throw Error("Fixture substitutions failed");
  const base="/fixture/";
  const server=http.createServer((req,res)=>{
    if(req.url!==base){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'"});
    res.end(html);
  });
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"mf-performance-"));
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
    let id=0;const pending=new Map();const requested=[];
    socket.addEventListener("message",ev=>{const msg=JSON.parse(ev.data);if(msg.method==="Network.requestWillBeSent")requested.push(msg.params.request.url);const cb=pending.get(msg.id);if(!cb)return;pending.delete(msg.id);clearTimeout(cb.timer);msg.error?cb.reject(Error(msg.error.message)):cb.resolve(msg.result);});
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
    await cdp("Page.enable");await cdp("Network.enable");
    for(const [width,height] of [[390,844],[1366,768]]){
      await cdp("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
      await cdp("Page.navigate",{url});
      await until(()=>evaluate("location.href==="+JSON.stringify(url)+"&&document.readyState==='complete'&&Boolean(window.fakeBank)&&Boolean(window.perfFixture)&&!document.getElementById('login').classList.contains('hidden')"),"loaded login");
      const result=await evaluate("("+(async function(){
        const $=id=>document.getElementById(id);
        const sleep=ms=>new Promise(r=>setTimeout(r,ms));
        const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const until=async(fn,label)=>{for(let i=0;i<200;i++){if(fn())return;await sleep(10);}throw Error(label);};
        const assert=(v,msg)=>{if(!v)throw Error(msg);};
        const nrows=id=>$(id).querySelectorAll(".movement-row").length;
        const measure=async(fn)=>{const t=performance.now();await fn();await frame();return Math.round((performance.now()-t)*10)/10;};
        const nav=performance.getEntriesByType("navigation")[0];
        const initial=nav.loadEventEnd-nav.startTime;
        fakeBank.setLargeDataset();
        const login=await measure(async()=>{$("email").value="a@example.invalid";$("password").value="fixture-pass";$("loginForm").requestSubmit();await until(()=>nrows("movementBox")===5&&!$("dashboard").classList.contains("hidden"),"Dashboard did not load");});
        assert(dashboardTransactions.length===1000,"Expected 1000 synthetic movements");
        const switches=[],filters=[];
        for(let i=0;i<6;i++){
          const index=(i+1)%2;
          switches.push(await measure(()=>document.querySelector('[data-account-index="'+index+'"]').click()));
          assert($("accountBalance").textContent===euros(index===0?500:2200),"Wrong account balance");
        }
        const all=await measure(()=>$("toggleMovements").click());
        assert(nrows("movementBox")===500,"Expand all should show 500 movements of selected account");
        $("toggleMovements").click();$("openSearch").click();
        for(const value of ["Fixture-12","Fixture-124","Fixture-9","no-match","Fixture-45","Fixture-499"]){
          filters.push(await measure(()=>{$("movementSearch").value=value;$("movementSearch").dispatchEvent(new Event("input",{bubbles:true}));}));
          if(value==="no-match")assert(nrows("searchResults")===0,"Search should be empty");
          else assert(nrows("searchResults")>0,"Search failed");
        }
        await sleep(100);
        // CLS is maximum session-window sum: <1s between shifts, up to 5s total.
        let cls=0,sum=0,first=-Infinity,last=-Infinity;
        for(const e of perfFixture.shifts){if(e.start-last>=1000||e.start-first>=5000){sum=0;first=e.start;}sum+=e.value;last=e.start;cls=Math.max(cls,sum);}
        assert(perfFixture.errors.length===0,"Uncaught JavaScript error");
        return {viewport:[innerWidth,innerHeight],initialMs:Math.round(initial*10)/10,loginMs:login,switchMs:switches,filterMs:filters,expandMs:all,cls:Math.round(cls*10000)/10000,errors:perfFixture.errors.length};
      }).toString()+")()");
      if(result.viewport[0]!==width||result.viewport[1]!==height)throw Error("Unexpected viewport "+JSON.stringify(result.viewport));
      const external=requested.filter(u=>/^https?:/.test(u)&&!u.startsWith(origin+"/"));
      if(external.length)throw Error("Unexpected external page request");
      const goals={initial:result.initialMs<2000,switch:Math.max(...result.switchMs)<200,filter:Math.max(...result.filterMs)<200,cls:result.cls<=.1};
      console.log("PERFORMANCE "+JSON.stringify({...result,externalRequests:external.length,proposedThresholds:goals}));
      // Thresholds are proposals from the original Codex checklist, not yet approved.
      // Report rather than fail based on host speed; fail functional errors and network.
    }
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
