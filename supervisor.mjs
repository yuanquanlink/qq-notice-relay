import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const nc=path.join(root,'napcat/NapCat.52230.Shell');
const cfgDir=path.join(nc,'versions/9.9.33-52230/resources/app/napcat/config');
const ps=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const log=event=>fs.appendFileSync(path.join(root,'logs/supervisor.log'),JSON.stringify({time:new Date().toISOString(),event})+'\n');
let credential='',alert=null,last='starting',nap=null,lastNap=0,lastRelay=0,busy=false;
const enabled=()=>read(path.join(root,'app/config.json')).enabled===true;
function launch(file,args,cwd=root){const fd=fs.openSync(path.join(root,'logs/autostart-child.log'),'a');try{return spawn(file,args,{cwd,windowsHide:true,stdio:['ignore',fd,fd],env:{...process.env,NAPCAT_QUICK_ACCOUNT:'3111742157'}});}finally{fs.closeSync(fd);}}
async function api(route,body={},auth=true){const r=await fetch('http://127.0.0.1:6099/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+credential}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});const v=await r.json();if(v.code!==0)throw Error('api-failed');return v.data;}
async function loginStatus(){if(!credential){const w=read(path.join(cfgDir,'webui.json'));const hash=crypto.createHash('sha256').update(w.token+'.napcat').digest('hex');const d=await api('auth/login',{hash},false);if(!d.Credential)throw Error('auth-required');credential=d.Credential;}try{return await api('QQLogin/CheckLoginStatus');}catch(e){credential='';throw e;}}
async function port(p){return new Promise(resolve=>{const s=net.connect(p,'127.0.0.1');s.setTimeout(1500);s.once('connect',()=>{s.destroy();resolve(true)});s.once('error',()=>resolve(false));s.once('timeout',()=>{s.destroy();resolve(false)});});}
function notify(){if(alert&&alert.exitCode===null)return;alert=launch(ps,['-NoProfile','-ExecutionPolicy','Bypass','-STA','-File',path.join(root,'Login-Alert.ps1')]);alert.on('error',()=>log('notification-launch-failed'));}
const boot=Date.now();
async function check(){
 if(busy)return;busy=true;
 try{
 let state='disabled';
 if(enabled()){
  if(!await port(6099)){
   state='napcat-unavailable';
   if(Date.now()-lastNap>60000&&(!nap||nap.exitCode!==null)){lastNap=Date.now();nap=launch(path.join(nc,'NapCatWinBootMain.exe'),[],nc);nap.on('error',()=>log('napcat-launch-failed'));}
  }else{
   try{const s=await loginStatus();state=s.isLogin&&s.coreReady?'online':s.qrLoginAccepted?'initializing':'login-required';}catch{state='status-unavailable';}
  }
  if(state==='online'){
   if(!await port(3001))state='onebot-unavailable';
   else if(!await port(39871)&&Date.now()-lastRelay>30000){
    const f=path.join(root,'app/delivery.json');const d=fs.existsSync(f)?read(f):{};
    if(Object.values(d).some(v=>v.status!=='sent'))state='delivery-review-required';
    else{lastRelay=Date.now();const child=launch(process.execPath,[path.join(root,'app/relay.mjs')],path.join(root,'app'));child.on('error',()=>log('relay-launch-failed'));}
   }
  }
 }
 fs.writeFileSync(path.join(root,'logs/supervisor-status.json'),JSON.stringify({time:new Date().toISOString(),state,enabled:enabled()}));
 if(!['online','disabled','initializing'].includes(state)&&Date.now()-boot>20000)notify();
 if(last!==state){last=state;log(state);}
 }finally{busy=false;}
}
const lock=net.createServer(s=>s.destroy());lock.on('error',()=>process.exit(0));
lock.listen(39872,'127.0.0.1',async()=>{log('started');await check().catch(()=>log('check-failed'));setInterval(()=>check().catch(()=>log('check-failed')),10000);});
