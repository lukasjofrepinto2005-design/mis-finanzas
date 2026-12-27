"use strict";
// Real headless Chromium, with synthetic auth/data and no application network access.
// Run: node tests/browser-regression.cjs
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {spawn,spawnSync}=require("node:child_process");
function mockSupabase(){
  let user=null,authListener=null,duplicate=false;
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Madrid",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const account=(key,name,amount)=>({account_key:key,account_uid:key+"-uid",account_name:name,balances:[{balance_type:"CLBD",balance_amount:{amount,currency:"EUR"}}]});
  const accounts=[account("p","Principal","500"),account("a","Ahorros","2200")];
  const makeRow=(key,i,description)=>({external_id:key+":"+i,amount:"10",currency:"EUR",type:"expense",category:"Alimentación",reporting_type:"Gasto",reporting_category:"Alimentación",transaction_date:today,reporting_date:today,description,merchant:""});
  let largeRows=null;
  window.fakeBank={setDuplicate:v=>{duplicate=v},setLargeDataset:()=>{largeRows=Array.from({length:1000},(_,i)=>makeRow(i<500?"p":"a",i,"Fixture-"+i));}};
  const session=()=>user?{user,access_token:"test-only"}:null;
  window.supabase={createClient(url,key){
    if(url!=="https://example.invalid"||key!=="test-only")throw Error("Unexpected real configuration");
    return {
      auth:{
        getSession:async()=>({data:{session:session()}}),
        getUser:async()=>({data:{user}}),
        onAuthStateChange:fn=>{authListener=fn;},
        signInWithPassword:async({email,password})=>{
          if(password!=="fixture-pass")return{error:{message:"test invalid"}};
          user={id:email.startsWith("a@")?"A":"B",email,email_confirmed_at:today};
          return{data:{user,session:session()}};
        },
        signOut:async()=>{user=null;authListener?.("SIGNED_OUT",null);return{};},
        signInWithPasskey:async()=>({error:{code:"passkey_disabled"}}),
        passkey:{list:async()=>({data:[{id:"fake-"+user.id,friendly_name:"Llave-"+user.id}]})}
      },
      rpc:async name=>{
        if(name!=="obtener_cuentas_panel"||!user)throw Error("Unexpected RPC");
        return{data:[{id:"fixture-"+user.id,account_balances:accounts}]};
      },
      from(table){
        const filters={};
        const q={select(){return q;},eq(k,v){filters[k]=v;return q;},order(){return q;},
          limit(){
            if(!user||filters.user_id!==user.id)throw Error("Missing user filter");
            if(table==="bank_connections")return Promise.resolve({data:[{status:"connected"}]});
            if(table==="mybox_contracts")return Promise.resolve({data:[]});
            throw Error("Unexpected table");
          },
          range(from,to){
            if(table!=="transactions"||!user||filters.user_id!==user.id||filters.bank_connection_id!=="fixture-"+user.id)throw Error("Invalid transaction scope");
            const rows=user.id==="A"?[...Array.from({length:6},(_,i)=>{const t=makeRow("p",i,"Compra-A-"+i);if(i===4||i===5)t.category=t.reporting_category=i===4?"Regalo":"Cuidado personal";return t;}),makeRow("a",1,"Ahorro-A")]:[makeRow("p",1,"Compra-B")];
            const source=largeRows||rows;
            if(duplicate)source.push(source[0]);
            return Promise.resolve({data:source.slice(from,to+1)});
          }};
        return q;
      }
    };
  }};
}
async function runBrowserChecks(){
  const output=document.createElement("pre");output.id="browser-test-result";document.body.append(output);
  const passed=[],errors=[];
  window.addEventListener("error",e=>errors.push(String(e.message)));
  window.addEventListener("unhandledrejection",e=>errors.push(String(e.reason)));
  const $=id=>document.getElementById(id);
  const hidden=id=>$(id).classList.contains("hidden");
  const check=(ok,name)=>{if(!ok)throw Error(name);passed.push(name);};
  const until=async(fn,label)=>{for(let i=0;i<80;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error("Timeout: "+label);};
  const login=async(email,password="fixture-pass")=>{
    $("email").value=email;$("password").value=password;$("loginForm").requestSubmit();
  };
  const nrows=id=>$(id).querySelectorAll(".movement-row").length;
  try{
    await new Promise(r=>setTimeout(r,0));
    check(!hidden("login")&&hidden("dashboard"),"Initial login view");
    await login("a@example.invalid","wrong");
    await until(()=>$("message").textContent.includes("No se pudo iniciar"),"invalid login");
    check(hidden("dashboard"),"Invalid login keeps dashboard hidden");
    await login("a@example.invalid");
    await until(()=>nrows("movementBox")===5,"first user movements");
    check(!hidden("dashboard")&&hidden("login")&&$("password").value==="","Successful login and password cleared");
    check($("accountBalance").textContent===euros(500)&&$("bankTotal").textContent===euros(2700),"Principal and total balances");
    check(nrows("movementBox")===5,"Five recent movements");
    const chartLabels=[...$("statsContent").querySelectorAll(".stats-bar-label")];
    check(chartLabels.some(el=>el.textContent.includes("Regalo")&&el.textContent.includes(euros(10)))&&chartLabels.some(el=>el.textContent.includes("Cuidado personal")&&el.textContent.includes(euros(10))),"Chart displays new and manual category amounts");
    const giftBar=chartLabels.find(el=>el.textContent.includes("Regalo"));
    check(giftBar.nextElementSibling.querySelector(".stats-bar").style.width==="25%","Category chart bar proportional to highest amount");
    document.querySelector('[data-sheet-tab="categories"]').click();
    const categoryRows=[...$("sheetContent").querySelectorAll("tbody tr")];
    check(categoryRows.some(el=>el.cells[0].textContent==="Regalo"&&el.cells[1].textContent===euros(10))&&categoryRows.some(el=>el.cells[0].textContent==="Cuidado personal"&&el.cells[1].textContent===euros(10)),"Integrated table displays same category amounts");
    document.querySelector('[data-sheet-tab="summary"]').click();
    const viewport=document.documentElement.clientWidth;
    const visibleFits=id=>{const el=$(id),r=el.getBoundingClientRect();return r.width>0&&r.left>=-1&&r.right<=viewport+1;};
    check(document.documentElement.scrollWidth<=viewport+1,"Dashboard has no page-wide horizontal overflow");
    check(["accountBalance","bankTotal","openSearch","statsAccount","statsPeriod","sheetAccount","sheetPeriod"].every(visibleFits),"Balances and selectors fit viewport");
    check(["email","password"].every(id=>Boolean(document.querySelector('label[for="'+id+'"]'))),"Login fields have explicit labels");
    document.querySelector('[data-sheet-tab="movements"]').click();
    const scroll=$("sheetContent").querySelector(".sheet-scroll");
    check(scroll&&scroll.clientWidth<=viewport&&getComputedStyle(scroll).overflowX==="auto","Wide movement table scrolls within its container");
    check(document.documentElement.scrollWidth<=viewport+1,"Movement table does not widen page");
    $("openSearch").focus();
    check(document.activeElement===$("openSearch")&&getComputedStyle($("openSearch")).outlineStyle!=="none","Keyboard focus indicator visible");
    $("openSearch").click();
    check(document.activeElement===$("movementSearch"),"Opening search focuses text field");
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    await until(()=>!searchBackPending,"escape history");
    check(hidden("searchScreen"),"Escape closes search");
    document.querySelector('[data-sheet-tab="summary"]').click();


    $("toggleMovements").click();check(nrows("movementBox")===6,"Expand all movements");
    $("toggleMovements").click();check(nrows("movementBox")===5,"Collapse movements");
    document.querySelector('[data-account-index="1"]').click();
    check($("accountBalance").textContent===euros(2200)&&$("movementBox").textContent.includes("Ahorro-A"),"Savings account stays separate");
    $("openSearch").click();check(!hidden("searchScreen")&&$("searchBalance").textContent===euros(2200),"Search uses selected account");
    document.querySelector('[data-search-account-index="0"]').click();
    $("movementSearch").value="Compra-A-3";$("movementSearch").dispatchEvent(new Event("input",{bubbles:true}));
    check(nrows("searchResults")===1&&$("searchResults").textContent.includes("Compra-A-3"),"Search filters real DOM rows");
    $("closeSearchBottom").click();await until(()=>!searchBackPending,"search history");
    check(hidden("searchScreen"),"Bottom close restores dashboard");
    $("openSearch").click();$("closeSearch").click();await until(()=>!searchBackPending,"search history 2");
    check(hidden("searchScreen"),"Top close restores dashboard");
    $("securityToggle").click();await until(()=>$("passkeyList").textContent.includes("Llave-A"),"fake passkey list");
    check(!hidden("securityPanel"),"Security panel shows current user's simulated key");
    $("statsAccount").value="Ahorros";$("statsAccount").dispatchEvent(new Event("change"));
    $("logout").click();await until(()=>hidden("dashboard")&&!hidden("login"),"logout");
    check($("movementBox").textContent===""&&$("statsContent").textContent===""&&$("passkeyList").textContent==="","Logout clears financial and security DOM");
    check($("statsAccount").value==="Principal"&&$("movementSearch").value==="","Logout resets filters");
    await login("b@example.invalid");
    await until(()=>$("movementBox").textContent.includes("Compra-B"),"second user");
    check(!$("movementBox").textContent.includes("Compra-A")&&!$("useremail").textContent.includes("a@example"),"Second user has no prior user rows");
    $("securityToggle").click();await until(()=>$("passkeyList").textContent.includes("Llave-B"),"second key list");
    check(!$("passkeyList").textContent.includes("Llave-A"),"Second user has no prior simulated keys");
    fakeBank.setDuplicate(true);await loadTransactions(currentUser,true);
    check($("accountBalance").textContent==="No disponible"&&$("bankTotal").textContent==="No disponible"&&$("movementBox").textContent.includes("duplicados"),"Duplicate invalidates visible balances and rows");
    fakeBank.setDuplicate(false);await loadTransactions(currentUser,true);
    check($("movementBox").textContent.includes("Compra-B")&&$("accountBalance").textContent===euros(500),"Valid retry restores panel");
    check(errors.length===0,"No uncaught browser errors");
    output.textContent="PASS:"+JSON.stringify(passed);
  }catch(e){output.textContent="FAIL:"+String(e.message)+"; completed="+JSON.stringify(passed)+"; errors="+JSON.stringify(errors);}
}
async function main(){
  const raw=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  const replaced=raw.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"><\/script>/,'<script>('+mockSupabase.toString()+')();</script>')
    .replace(/const SUPABASE_URL = "[^"]+";/,'const SUPABASE_URL = "https://example.invalid";')
    .replace(/const SUPABASE_KEY = "[^"]+";/,'const SUPABASE_KEY = "test-only";')
    .replace(/<script src="\.\/pwa-register\.js" defer><\/script>/,'<script>window.addEventListener("load",()=>('+runBrowserChecks.toString()+')());</script>');
  if(!replaced.includes("const SUPABASE_KEY = \"test-only\";")||!replaced.includes("const SUPABASE_URL = \"https://example.invalid\";")||replaced.includes("cdn.jsdelivr.net")||!replaced.includes("mockSupabase")||!replaced.includes("runBrowserChecks"))throw Error("Fixture substitutions failed");
  const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(x=>spawnSync(x,["--version"],{encoding:"utf8"}).status===0);
  if(!chrome)throw Error("Chrome/Chromium not installed");
  const server=http.createServer((req,res)=>{
    if(req.url!=="/"){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'"});res.end(replaced);
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"mf-browser-"));
  try{
    const child=spawn(chrome,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--user-data-dir="+dir,"--window-size="+(process.env.MF_VIEWPORT||"1366,768"),"--force-device-scale-factor=1","--virtual-time-budget=12000","--dump-dom","http://127.0.0.1:"+server.address().port+"/"]);
    let stdout="",stderr="";
    child.stdout.on("data",b=>stdout+=b);child.stderr.on("data",b=>stderr+=b);
    const code=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill("SIGKILL");reject(Error("Browser timeout"));},45000);child.on("error",e=>{clearTimeout(timer);reject(e);});child.on("close",c=>{clearTimeout(timer);resolve(c);});});
    const result=stdout.match(/<pre id="browser-test-result">([^<]*)<\/pre>/)?.[1];
    if(code!==0||!result?.startsWith("PASS:"))throw Error("Browser regression failed: "+(result||stderr.slice(-1000)||"No result"));
    const passed=JSON.parse(result.slice(5));passed.forEach(n=>console.log("PASS "+n));console.log(passed.length+" browser checks passed");
  }finally{server.close();fs.rmSync(dir,{recursive:true,force:true,maxRetries:12,retryDelay:150});}
}
module.exports={mockSupabase};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
