import test from 'node:test';
import assert from 'node:assert/strict';
import {demoState,applyCommand,blankScoreboard,publicState,metrics} from '../lib/kov-core.mjs';
test('only administrators can write records; captains and viewers retain public read access',()=>{
 const s=demoState(),m=s.matches[0];m.status='playing';m.maps=[{name:'Ascent'}];
 const payload={matchId:m.id,mapIndex:0,roundA:13,roundB:7,evidenceId:'fixture',isAdmin:true,rows:blankScoreboard(m).map(p=>({...p,agent:'Jett',kills:15,deaths:10,assists:5,reviewed:true}))};
 for(const actor of [null,{id:m.rosterA.captainId,isAdmin:false},{id:'viewer',isAdmin:false}])assert.throws(()=>applyCommand(s,{type:'submitResult',payload},actor),e=>e.status===(actor?403:401));
 assert.equal(s.submissions.length,0);
 const staff={id:'staff',isAdmin:true};let next=applyCommand(s,{type:'submitResult',payload},staff).state;
 assert.equal(metrics(publicState(next,null)).players.length,0);
 assert.throws(()=>applyCommand(next,{type:'reviewResult',payload:{id:next.submissions[0].id,status:'confirmed'}},{id:m.rosterA.captainId,isAdmin:false}),e=>e.status===403);
 next=applyCommand(next,{type:'reviewResult',payload:{id:next.submissions[0].id,status:'confirmed'}},staff).state;
 assert.equal(metrics(publicState(next,null)).players.length,10);
});
