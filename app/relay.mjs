import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
export function eligible(e,c){return c.enabled===true && /^\d+$/.test(String(c.sourceGroup)) && /^\d+$/.test(String(c.targetGroup)) && String(c.sourceGroup)!==String(c.targetGroup) && ['message','message_sent'].includes(e.post_type) && e.message_type==='group' && String(e.group_id)===String(c.sourceGroup) && e.message_id!==undefined && e.message_id!==null;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const c=JSON.parse(fs.readFileSync(path.join(dir,'config.json'),'utf8'));
 if(!c.enabled){console.log('转发已禁用。请先扫码并明确选择源群和目标群。');process.exit(0);}
 if(!/^\d+$/.test(String(c.sourceGroup))||!/^\d+$/.test(String(c.targetGroup))||String(c.sourceGroup)===String(c.targetGroup))throw Error('群号无效或相同');
 const u=new URL(c.endpoint); if(u.protocol!=='ws:'||u.hostname!=='127.0.0.1')throw Error('仅允许本机 WebSocket');
 u.searchParams.set('access_token',c.token);
 const stateFile=path.join(dir,'delivery.json');
 let state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):{};
 const save=()=>{fs.writeFileSync(stateFile+'.tmp',JSON.stringify(state));fs.renameSync(stateFile+'.tmp',stateFile);};
 const log=(status,id)=>fs.appendFileSync(path.join(dir,'relay.log'),JSON.stringify({time:new Date().toISOString(),status,id})+'\n');
 let chain=Promise.resolve();let pending=new Map();let seq=0;
 function connect(){
  const ws=new WebSocket(u); let live=false;
  ws.addEventListener('open',()=>{live=true;console.log('已连接本机 NapCat');});
  ws.addEventListener('message',({data})=>{let e;try{e=JSON.parse(data);}catch{return;}
   if(e.echo && pending.has(e.echo)){const p=pending.get(e.echo);pending.delete(e.echo);clearTimeout(p.timer);e.status==='ok'?p.resolve(e):p.reject(Error('NapCat 返回失败'));return;}
   if(!JSON.parse(fs.readFileSync(path.join(dir,'config.json'),'utf8')).enabled){ws.close();process.exit(0);}
   if(!live||!eligible(e,c))return;
   const id=String(e.message_id);if(!id||id==='undefined'||state[id])return;
   state[id]={status:'queued',messageId:e.message_id};save();
   chain=chain.then(async()=>{
    if(!JSON.parse(fs.readFileSync(path.join(dir,'config.json'),'utf8')).enabled||!live||ws.readyState!==WebSocket.OPEN){state[id].status='pending_review';save();log('pending_review',id);return;}
    state[id].status='sending';save();
    const echo='relay-'+(++seq);
    try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(echo);reject(Error('响应超时'));},30000);pending.set(echo,{resolve,reject,timer});ws.send(JSON.stringify({action:'forward_group_single_msg',params:{group_id:String(c.targetGroup),message_id:e.message_id},echo}));});state[id]={status:'sent'};save();log('sent',id);}
    catch{state[id].status='pending_review';save();log('pending_review',id);console.error('消息 '+id+' 发送状态需人工核实，已停止后续发送以免漏序或重复。');live=false;ws.close();process.exitCode=1;}
   }).catch(()=>{console.error('队列写入失败，停止发送');process.exit(1);});
  });
  ws.addEventListener('error',()=>console.error('本机连接失败'));
  ws.addEventListener('close',()=>{if(process.exitCode!==1)setTimeout(connect,5000);});
 }
 if(Object.values(state).some(x=>x.status!=='sent'))throw Error('存在待核实消息，请先检查 delivery.json，避免重复发送');
 const lock=net.createServer(socket=>socket.destroy());
 lock.on('error',()=>{console.error('转发助手已运行或本机锁端口被占用');process.exit(1);});
 lock.listen(39871,'127.0.0.1',connect);
}



