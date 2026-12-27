"use strict";
// Run with Node: node tests/pwa-regression.cjs
// No browser, real network, credentials or service worker installation.
async function runPwaChecks(sw, register, manifest, URLImpl) {
  const passed=[];
  function check(condition,name){if(!condition)throw new Error(name);passed.push(name);}
  const scope="https://example.invalid/mis-finanzas/";
  function worker(fail=false){
    const listeners={},calls=[],result={status:200,marker:"network"};
    const self={registration:{scope},addEventListener:(name,fn)=>{listeners[name]=fn}};
    const fetch=async(request,options)=>{calls.push({request,options});if(fail)throw new Error("offline");return result;};
    class FakeResponse{constructor(body,options){this.body=body;this.status=options.status;this.headers=options.headers;}}
    const caches=new Proxy({}, {get(){throw new Error("Cache Storage accessed");}});
    new Function("self","fetch","Response","caches","URL",sw)(self,fetch,FakeResponse,caches,URLImpl);
    return {calls,result,listeners,dispatch(request){let response;listeners.fetch({request,respondWith(value){response=value;}});return response;}};
  }
  const req=(url,method="GET",mode="navigate")=>({url,method,mode});
  const w=worker();
  check(await w.dispatch(req(scope))===w.result,"Home navigation uses network");
  check(await w.dispatch(req(scope+"index.html"))===w.result,"Explicit index uses network");
  check(w.calls.length===2&&w.calls.every(x=>x.options.cache==="no-store"),"Network navigation bypasses cache");
  for(const [request,name] of [
    [req(scope+"?code=fictitious"),"Authorization query bypassed"],
    [req(scope+"index.html?error=fictitious"),"Callback error query bypassed"],
    [req(scope+"other.html"),"Other route bypassed"],
    [req(scope+"sw.js","GET","cors"),"Static asset bypassed"],
    [req(scope,"POST"),"POST bypassed"],
    [req(scope,"GET","cors"),"Non-navigation GET bypassed"],
    [req("https://api.example.invalid/rest/v1/transactions"),"External API bypassed"],
    [req("https://example.invalid/another-app/"),"Outside scope bypassed"],
  ]){
    const n=w.calls.length;
    check(w.dispatch(request)===undefined&&w.calls.length===n,name);
  }
  const offline=await worker(true).dispatch(req(scope));
  check(offline.status===503,"Offline fallback reports unavailable");
  check(offline.headers["Cache-Control"]==="no-store","Offline response not cacheable");
  check(offline.body.includes("Sin conexión")&&offline.body.includes("datos financieros no están disponibles sin conexión"),"Offline fallback contains no financial data view");
  check(!w.listeners.install&&!w.listeners.activate&&!w.listeners.message,"No forced activation handlers");
  async function registration({secure=true,supported=true,reject=false}={}){
    const listeners={},calls=[],warnings=[];
    const navigator=supported?{serviceWorker:{register:async(...args)=>{calls.push(args);if(reject)throw new Error("test");}}}:{};
    const window={isSecureContext:secure,addEventListener(name,fn,opts){listeners[name]={fn,opts};}};
    new Function("navigator","window","console",register)(navigator,window,{warn:x=>warnings.push(x)});
    if(listeners.load){listeners.load.fn();await Promise.resolve();await Promise.resolve();}
    return {listeners,calls,warnings};
  }
  const good=await registration();
  check(good.listeners.load.opts.once===true&&good.calls.length===1,"Registers once after load");
  check(good.calls[0][0]==="./sw.js"&&good.calls[0][1].scope==="./"&&good.calls[0][1].updateViaCache==="none","Relative worker scope and update cache policy");
  check((await registration({secure:false})).calls.length===0,"Insecure context does not register");
  check((await registration({supported:false})).calls.length===0,"Unsupported browser does not register");
  check((await registration({reject:true})).warnings.length===1,"Registration rejection handled");
  const m=JSON.parse(manifest);
  check(m.start_url==="./"&&m.scope==="./"&&m.id==="./"&&m.display==="standalone","Manifest stays within application scope");
  check(["192x192","512x512"].every(size=>m.icons.some(i=>i.sizes===size&&i.type==="image/png")),"Required manifest icon declarations");
  return passed;
}
if(typeof module!=="undefined"&&require.main===module){
  const fs=require("node:fs"),path=require("node:path");
  const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");
  runPwaChecks(read("sw.js"),read("pwa-register.js"),read("manifest.webmanifest"),URL)
    .then(passed=>{for(const name of passed)console.log("PASS "+name);console.log(passed.length+" checks passed");})
    .catch(error=>{console.error(error);process.exitCode=1;});
}
