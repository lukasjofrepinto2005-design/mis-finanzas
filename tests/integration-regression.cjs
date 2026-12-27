"use strict";
// Cross-feature regressions with synthetic fixtures only. Run: node tests/integration-regression.cjs
async function integrationChecks(html) {
  const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  new Function(script);
  const extract=(a,b)=>{const i=script.indexOf(a),j=script.indexOf(b,i);if(i<0||j<0)throw Error("Missing "+a);return script.slice(i,j);};
  const source=[
    extract("function dateOnly(","function formatDate("),
    extract("function parseAmount(","function renderBankTotal("),
    extract("function moneyCents(","function myboxSummary("),
    extract("function statsDate(","function renderConciliacion("),
    extract("function showLogin(","function euros("),
    extract("async function loadTransactions(","/* SELECTOR PRINCIPAL */"),
    extract('document.getElementById("refreshBank").addEventListener',"setInterval(() => { refreshStoredData()")
  ].join("\n");
  const make=new Function("deps",`const {document,client,fetch}=deps;
  const SUPABASE_URL="https://example.invalid",SUPABASE_KEY="fake";
  let currentUser=null,bankConnected=false,bankAuthEpoch=0,bankRefreshing=false,passiveRefreshing=false,dashboardAccounts=[],dashboardTransactions=[],selectedAccountIndex=0,showAllMovements=false,mybox=null,myboxState="loading",selectedMybox=false,myboxHistoryOpen=false,myboxLoadVersion=0,bankLoadVersion=0,bankLoadError="",statsReady=false,searchType="all",searchPeriod="month",searchCustomDates=false;
  const loginSection=document.getElementById("login"),dashboard=document.getElementById("dashboard"),userbar=document.getElementById("userbar"),message=document.getElementById("message");
  const resetSecurityPanel=()=>{},setSecurityBusy=()=>{},resetSheetPreview=()=>{},setLoginPasswordVisibility=()=>{},closeSearchScreen=()=>{},renderStats=()=>{},renderBankTotal=()=>{},renderAccountDashboard=()=>{},loadMybox=async()=>true;
  const getSelectedAccount=()=>dashboardAccounts[selectedAccountIndex];
  function updateRefreshButton(){const b=document.getElementById("refreshBank");b.disabled=!currentUser||!bankConnected||bankRefreshing||passiveRefreshing;}
  ${source}
  return {login:id=>{currentUser={id};bankConnected=true;updateRefreshButton()},logout:showLogin,load:()=>loadTransactions(currentUser),manual:()=>document.getElementById("refreshBank").handler(),state:()=>({bankLoadError,statsReady,bankRefreshing,rows:dashboardTransactions,accounts:dashboardAccounts,status:document.getElementById("refreshMessage").textContent}),stats:(account,payments)=>statsCalculate(dashboardTransactions,dashboardAccounts,account,null,payments),reconcile:()=>conciliarMesActual(dashboardTransactions,dashboardAccounts,"all","2026-12-27")};`);
  const bal=amount=>({balance_type:"CLBD",balance_amount:{amount,currency:"EUR"}});
  const accounts=[{account_key:"p",account_uid:"1",account_name:"Principal",balances:[bal("500")]},{account_key:"a",account_uid:"2",account_name:"Ahorros",balances:[bal("2200")]}];
  const row=(id,extra={})=>({external_id:id,amount:"50",type:"expense",reporting_type:"Gasto",reporting_category:"Ahorro",transaction_date:"2026-12-10",reporting_date:"2026-12-10",currency:"EUR",description:"RECIBO UNICO MYBOX",...extra});
  const pay={paid_on:"2026-12-10",amount:"50",investment:"45",insurance:"5"};
  function deferred(){let resolve;const promise=new Promise(a=>resolve=a);return{promise,resolve};}
  function setup(){
    const els=new Map(),pages=[],sessions=[],responses=[],filters=[];
    const document={hidden:false,getElementById(id){if(!els.has(id))els.set(id,{textContent:"",value:"",disabled:false,classList:{add(){},remove(){}},replaceChildren(){},addEventListener(_,fn){this.handler=fn}});return els.get(id);}};
    const chain={select(){return this},eq(k,v){filters.push([k,v]);return this},order(){return this},range(){const p=pages.shift()||{data:[]};return p.promise||Promise.resolve(p);}};
    const client={rpc:async()=>({data:[{id:"fake-conn",account_balances:accounts}]}),from:()=>chain,auth:{getSession:()=>sessions.shift()?.promise||Promise.resolve({data:{session:{user:{id:"A"},access_token:"fake"}}})}};
    let fetches=0;
    const fetch=()=>{fetches++;return responses.shift()?.promise||Promise.resolve({ok:true,json:async()=>({ok:true,movimientos_insertados:0})});};
    return{app:make({document,client,fetch}),pages,sessions,responses,filters,fetches:()=>fetches};
  }
  const passed=[];function check(ok,label){if(!ok)throw Error(label);passed.push(label);}
  const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
  {
    const t=setup();t.app.login("A");t.pages.push({data:[row("p:1"),row("a:2")]});
    check(await t.app.load(),"Load both accounts");
    check(t.app.stats("Principal",[pay]).unallocated===5000&&t.app.stats("Ahorros",[pay]).unallocated===5000,"MYBOX ambiguity survives independent account filters");
    check(t.app.stats("all",[pay]).unallocated===10000,"Combined ambiguous saving equals both accounts");
    check(t.app.reconcile().bank===270000&&t.app.reconcile().control===0,"Reconciliation remains consistent");
    t.pages.push({data:[row("p:1"),row("p:1")]});
    check(!await t.app.load()&&!t.app.state().statsReady&&t.app.state().rows.length===0,"Duplicate invalidates published snapshot");
    check(!!t.app.state().bankLoadError,"Failure message retained");
    t.pages.push({data:[row("p:1")]});
    check(await t.app.load()&&!t.app.state().bankLoadError&&t.app.stats("all",[pay]).investment===4500,"Retry restores unique MYBOX attribution");
    t.app.logout();
    check(!t.app.state().bankLoadError&&t.app.state().rows.length===0&&!t.app.state().statsReady,"Logout resets load and statistics");
  }
  {
    const t=setup(),d=deferred();t.app.login("A");t.pages.push(d);const p=t.app.load();await tick();t.app.logout();t.app.login("B");t.pages.push({data:[row("a:new")]});await t.app.load();d.resolve({data:[row("p:old"),row("p:old")]});await p;
    check(t.app.state().rows[0].external_id==="a:new"&&!t.app.state().bankLoadError,"Stale invalid page cannot clear new account");
    check(t.filters.some(([k,v])=>k==="user_id"&&v==="B"),"New load uses new user filter");
  }
  {
    const t=setup(),d=deferred();t.app.login("A");t.sessions.push(d);const p=t.app.manual();t.app.logout();t.app.login("A");d.resolve({data:{session:{user:{id:"A"},access_token:"fake"}}});await p;
    check(t.fetches()===0&&!t.app.state().bankRefreshing,"Same-user relogin cancels preflight manual refresh");
  }
  {
    const t=setup(),old=deferred(),next=deferred();t.app.login("A");t.responses.push(old,next);const p=t.app.manual();await tick();t.app.logout();t.app.login("A");const q=t.app.manual();await tick();old.resolve({ok:true,json:async()=>({ok:true,movimientos_insertados:9})});await p;
    check(t.app.state().bankRefreshing&&t.app.state().status==="Consultando saldos y movimientos...","Old sync cannot overwrite newer refresh");
    t.pages.push({data:[row("p:new")]});next.resolve({ok:true,json:async()=>({ok:true,movimientos_insertados:1})});await q;
    check(!t.app.state().bankRefreshing&&t.app.state().statsReady&&t.app.state().rows[0].external_id==="p:new","New sync loads new snapshot");
  }
  {
    const t=setup();t.app.login("A");t.pages.push({data:[row("x:unknown")]});await t.app.manual();
    check(!t.app.state().statsReady&&t.app.state().status.includes("no se pudo recargar"),"Manual sync distinguishes successful backend call from failed load");
  }
  {
    const categoryRows=new Function(extract("const sheetCategoryNames","function sheetSafeUrl(")+"return sheetCategoryRows")();
    const total=rows=>rows.reduce((s,r)=>s+r.amount,0);
    const sample={categories:[["Alimentación",1000],["Regalo",500],["Cuidado personal",200],["Seguro MYBOX",100]],insurance:100};
    const rows=categoryRows(sample);
    check(total(rows)===1700,"All habitual categories included");
    check(rows.some(x=>x.name==="Regalo"&&x.amount===500),"Non-default gift category preserved");
    check(rows.some(x=>x.name==="Cuidado personal"&&x.amount===200),"Manual category preserved");
    check(!rows.some(x=>x.name==="Seguro MYBOX"),"Identified insurance separated");
    check(Math.abs(rows.reduce((s,x)=>s+x.percent,0)-100)<1e-8,"Complete category percentages");
    check(categoryRows({categories:[["Seguro MYBOX",150]],insurance:100}).find(x=>x.name==="Seguro MYBOX")?.amount===50,"Other expenses in insurance category retained");
    check(categoryRows({categories:[["Regalo",-200],["Otros",200]],insurance:0}).every(x=>x.percent===0),"Zero net total has zero percentages");
    check(total(categoryRows({categories:[["Regalo",-200],["Otros",500]],insurance:0}))===300,"Category refunds remain negative");
    check(categoryRows({categories:[],insurance:0}).length===8,"Empty standard categories remain");
    check(categoryRows({categories:[["Otros",1000]],insurance:0}).filter(x=>x.name==="Otros").length===1,"Standard category not duplicated");
  }
  return passed;
}
if(typeof module!=="undefined"&&require.main===module){
  const fs=require("node:fs"),path=require("node:path");
  integrationChecks(fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8"))
    .then(p=>{p.forEach(n=>console.log("PASS "+n));console.log(p.length+" checks passed");})
    .catch(e=>{console.error(e);process.exitCode=1;});
}
