import test from 'node:test';
import assert from 'node:assert/strict';
import {ManagedRegistry,managedChannels} from '../workers/registry/managed.mjs';
import {validateClaims,koreaSlot} from '../workers/registry/scheduled.mjs';
test('scheduler trusts only the intended main-branch workflow and KST hourly slots',()=>{
 const p={repository_id:'1160777692',repository:'rudtlr2949/valorant-scrims',ref:'refs/heads/main',workflow_ref:'rudtlr2949/valorant-scrims/.github/workflows/registry-sync.yml@refs/heads/main',event_name:'schedule'};
 validateClaims(p);for(const changed of [{repository_id:'1'},{ref:'refs/heads/attacker'},{event_name:'pull_request'},{workflow_ref:'other'}])assert.throws(()=>validateClaims({...p,...changed}),e=>e.status===403);
 assert.equal(koreaSlot(Date.parse('2026-12-31T15:00:00Z')),'2027-01-01T00');
});
test('full checks checkpoint chunks without publishing partial rosters; hourly scans reread changed threads only',async()=>{
 const db=new Map();const redis=async c=>{const [cmd,key,...a]=c;if(cmd==='GET')return db.get(key)||null;if(cmd==='SET'){db.set(key,a[0]);return 'OK';}if(cmd==='HGETALL')return db.get(key)||[];if(cmd==='HSET'){const m=new Map();const old=db.get(key)||[];for(let i=0;i<old.length;i+=2)m.set(old[i],old[i+1]);for(let i=0;i<a.length;i+=2)m.set(a[i],a[i+1]);db.set(key,[...m].flat());return 1;}if(cmd==='HDEL')return 0;if(cmd==='EVAL'){if((db.get(c[3])||'')!==c[4])return 0;db.set(c[3],c[5]);return 1;}throw Error(cmd);};
 const threads=[1,2,3].map(id=>({id:String(id),name:'Team '+id,parent_id:[...managedChannels.keys()][0],last_message_id:'10'})),reads=[];
 let time=100;const make=()=>{const m=new ManagedRegistry({},redis,'chunk',{now:()=>++time});m.inventory=async()=>threads;m.syncPremier=async()=>{m.premier={premierTeams:[]};m.premierDirty=false;};m.readThread=async t=>{reads.push(t.id);return {team:{name:t.name,members:[],url:'https://discord.com/channels/1/'+t.id+'/10'}};};return m;};
 assert.equal((await make().sync({full:true,refreshBefore:100,maxReads:1})).incomplete,true);assert.equal(db.has('chunk:managed:public'),false);
 await make().sync({full:true,refreshBefore:100,maxReads:1});const done=await make().sync({full:true,refreshBefore:100,maxReads:1});assert.equal(done.teams.length,3);assert.deepEqual(reads,['1','2','3']);
 reads.length=0;threads[1].last_message_id='11';await make().sync({full:false,refreshInventory:true,maxReads:1});assert.deepEqual(reads,['2']);
});
