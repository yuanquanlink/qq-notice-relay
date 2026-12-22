import fs from 'node:fs';
const c=JSON.parse(fs.readFileSync(new URL('./config.json',import.meta.url),'utf8'));
const u=new URL(c.endpoint);if(u.hostname!=='127.0.0.1'||u.protocol!=='ws:')throw Error('仅允许本机');u.searchParams.set('access_token',c.token);
const ws=new WebSocket(u);const timer=setTimeout(()=>{console.error('连接或查询超时');process.exit(1);},15000);
ws.addEventListener('open',()=>ws.send(JSON.stringify({action:'get_group_list',params:{},echo:'groups-readonly'})));
ws.addEventListener('message',({data})=>{const r=JSON.parse(data);if(r.echo!=='groups-readonly')return;clearTimeout(timer);if(r.status!=='ok'){console.error('查询失败');process.exitCode=1;}else{console.table(r.data.map(g=>({group_id:g.group_id,group_name:g.group_name})));}ws.close();});
ws.addEventListener('error',()=>{clearTimeout(timer);console.error('本机接口不可用，请先登录 NapCat');process.exit(1);});
