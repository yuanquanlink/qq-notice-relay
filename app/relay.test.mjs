import {test} from 'node:test';import assert from 'node:assert/strict';import {eligible} from './relay.mjs';
const c={enabled:true,sourceGroup:'100',targetGroup:'200'};const e={post_type:'message',message_type:'group',group_id:100,message_id:123,message:[{type:'text',data:{text:'原文'}}]};
test('只接受已明确配置的单向源群',()=>{assert.equal(eligible(e,c),true);assert.equal(eligible({...e,group_id:200},c),false);assert.equal(eligible(e,{...c,enabled:false}),false);assert.equal(eligible(e,{...c,targetGroup:'100'}),false);assert.equal(eligible(e,{...c,sourceGroup:null}),false);assert.equal(eligible({...e,post_type:'notice'},c),false);});

test('自身消息及非文本消息均可处理，缺失消息ID拒绝处理',()=>{assert.equal(eligible({...e,post_type:'message_sent'},c),true);assert.equal(eligible({...e,message:[{type:'file',data:{}}]},c),true);assert.equal(eligible({...e,message_id:undefined},c),false);});
