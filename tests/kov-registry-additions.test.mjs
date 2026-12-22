import test from 'node:test';
import assert from 'node:assert/strict';
import {projectAdditions,recordAdditions} from '../workers/registry/additions.mjs';
const team=(id,name='TEAM')=>({name,kind:'팀',captain:'Captain',url:`https://discord.com/channels/1/${id}/999`,discordRoster:[{id:'1'}]});
test('baseline excludes existing teams; additions survive changes, removal and re-registration',()=>{
 let s=projectAdditions(null,[team('10')],100);assert.equal(s.items.length,0);
 s=projectAdditions(s,[team('10','RENAMED'),team('20','NEW')],200);assert.equal(s.items.length,1);assert.equal(s.items[0].name,'NEW');
 s=projectAdditions(s,[team('10','RENAMED'),team('20','NEW')],300);assert.equal(s.items.length,1);
 s=projectAdditions(s,[team('10')],400);s=projectAdditions(s,[team('10'),team('20','RETURNED')],500);assert.equal(s.items.length,2);assert.equal(s.items[0].detectedAt,500);assert.equal(s.baselineAt,100);
});
test('Premier identities survive name changes and recognize different applicants',()=>{
 const p={...team('30'),registryType:'premier',act:'V26 A6'};let s=projectAdditions(null,[p],100);
 s=projectAdditions(s,[{...p,name:'Changed'},{...p,name:'New',discordRoster:[{id:'2'}]}],200);assert.equal(s.items.length,1);assert.equal(s.items[0].name,'New');
});
test('durable recording avoids writes for unchanged snapshots and caps history',async()=>{
 const db=new Map();let writes=0;const redis=async c=>{if(c[0]==='GET')return db.get(c[1])||null;if((db.get(c[3])||'')!==c[4])return 0;db.set(c[3],c[5]);writes++;return 1;};
 await recordAdditions(redis,'test','formal',[team('10')],100);await recordAdditions(redis,'test','formal',[team('10')],200);assert.equal(writes,1);
 const s=await recordAdditions(redis,'test','formal',Array.from({length:350},(_,i)=>team(String(i+100))),300);assert.equal(s.items.length,300);assert.equal(writes,2);
});
