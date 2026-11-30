import test from 'node:test';
import assert from 'node:assert/strict';
import {demoState,applyCommand,standings,publicState,vetoPlan,blankScoreboard} from '../lib/kov-core.mjs';
import {resolveArchive,historyId} from '../lib/kov-archive-catalog.mjs';
import {pastEvents} from '../lib/kov-past-events.mjs';
import {renderArchive} from '../lib/kov-archive-view.mjs';
const now=Date.parse('2026-11-30T08:00:00Z'),admin={id:'demo-admin',name:'admin',isAdmin:true};let seq=0;
const run=(s,type,payload,actor=admin)=>applyCommand(s,{type,payload},actor,{now,id:p=>`${p}-${++seq}`}).state;
function setup(){
 let s=demoState(now);s.matches=[];s.submissions=[];s.hall=[];const t=s.tournaments[0];
 s=run(s,'saveTournament',{...t,format:'ascend',capacity:12,status:'registration'});
 const tid=t.id;s.applications=s.applications.filter(a=>a.tournamentId===tid);for(const a of s.applications)a.status='approved';
 for(let i=0;i<4;i++){const a=structuredClone(s.applications[i]);a.id='extra-app'+i;a.teamId='extra-team'+i;a.seed=9+i;a.snapshot.id=a.teamId;a.snapshot.name='DIRECT '+i;for(const p of a.snapshot.players){p.id+='-direct'+i;p.riotId+='x';}s.applications.push(a);}
 return s;
}
const finish=(s,m)=>run(s,'setOperationalResult',{matchId:m.id,scoreA:Math.ceil(m.bestOf/2),scoreB:0,source:'https://discord.com/channels/1/2/3',note:'운영진 원본 점수 대조 완료'});
test('Ascend 12-team event completes 2-win Swiss and full 8-team playoffs without reset or invented MVP',()=>{
 let s=setup(),tid=s.tournaments[0].id;assert.throws(()=>run(s,'generateSwiss',{tournamentId:tid}),/직행/);
 s=run(s,'setDirectSeeds',{tournamentId:tid,teamIds:s.applications.slice(-4).map(a=>a.teamId)});
 for(let round=1;round<=3;round++){s=run(s,'generateSwiss',{tournamentId:tid});for(const m of s.matches.filter(m=>m.status==='scheduled')){assert.equal(m.bestOf,1);s=finish(s,m);}}
 assert.equal(s.matches.length,10);assert.equal(standings(s,tid).filter(r=>r.wins===2).length,4);
 assert.throws(()=>run(s,'setDirectSeeds',{tournamentId:tid,teamIds:s.applications.slice(-4).map(a=>a.teamId)}),/경기 생성 전/);
 s=run(s,'generatePlayoffs',{tournamentId:tid});assert.equal(s.matches.filter(m=>m.stage!=='swiss').length,14);assert.ok(!s.matches.some(m=>m.slot==='G2'));
 assert.throws(()=>run(s,'finalizeTournament',{tournamentId:tid}),/결승/);
 while(s.matches.some(m=>m.status==='scheduled'))for(const m of s.matches.filter(m=>m.status==='scheduled'))s=finish(s,m);
 s=run(s,'finalizeTournament',{tournamentId:tid,mvpMode:'none'});assert.equal(s.hall[0].mvp,null);assert.equal(s.hall[0].rankings.length,4);
 const archive=resolveArchive('live-'+tid,publicState(s,null));assert.equal(archive.swiss.length,10);assert.equal(archive.matches.length,14);assert.equal(archive.teams.length,12);
 assert.equal(archive.matches.flatMap(m=>m.players).length,0);assert.ok(archive.teams.every(t=>t.roster.every(p=>!('discordId' in p))));
 for(const tab of ['overview','bracket','matches','teams','stats','sources'])assert.doesNotThrow(()=>renderArchive(archive,archive.id,tab));
 assert.throws(()=>run(s,'setOperationalResult',{matchId:s.matches[0].id,scoreA:1,scoreB:0}),/종료된/);
});
test('operational score overrides enforce admin, proof, scores and pending result protection',()=>{
 let s=setup(),tid=s.tournaments[0].id;s=run(s,'setDirectSeeds',{tournamentId:tid,teamIds:s.applications.slice(-4).map(a=>a.teamId)});s=run(s,'generateSwiss',{tournamentId:tid});let m=s.matches[0];
 const payload={matchId:m.id,scoreA:1,scoreB:0,note:'증빙 확인 완료',source:'https://example.com/results'};
 assert.throws(()=>run(s,'setOperationalResult',payload,{id:m.rosterA.captainId}),/운영진/);
 assert.throws(()=>run(s,'setOperationalResult',{...payload,scoreA:2}),/BO/);
 assert.throws(()=>run(s,'setOperationalResult',{...payload,source:'javascript:alert(1)'}),/증빙/);
 s.submissions.push({matchId:m.id,status:'pending'});assert.throws(()=>run(s,'setOperationalResult',payload),/검수/);
 assert.deepEqual(vetoPlan(5,7,true).filter(x=>x.kind==='ban').map(x=>x.side),['A','A']);
});
test('every historical tournament opens the same record screens without invented entrants',()=>{
 for(const event of pastEvents){const id=historyId(event),archive=resolveArchive(id,{tournaments:[]});assert.ok(archive);for(const tab of ['overview','bracket','matches','teams','stats','sources'])assert.doesNotThrow(()=>renderArchive(archive,id,tab));if(id!=='ascend-final-2026'){assert.ok(archive.teams.length<=2);assert.equal(archive.swiss.length,0);}}
});
test('Ascend Swiss starts on its fixed map after both captains are ready and preserves verified player results',()=>{
 let s=setup(),tid=s.tournaments[0].id;s=run(s,'setDirectSeeds',{tournamentId:tid,teamIds:s.applications.slice(-4).map(a=>a.teamId)});s=run(s,'generateSwiss',{tournamentId:tid});let m=s.matches[0];
 s=run(s,'schedule',{matchId:m.id,startsAt:new Date(now).toISOString()});
 for(const side of ['A','B']){const actor={id:m['roster'+side].captainId,name:side};s=run(s,'checkin',{matchId:m.id},actor);s=run(s,'ready',{matchId:m.id},actor);}
 const actor={id:m.rosterA.captainId,name:'A'};s=run(s,'startVeto',{matchId:m.id},actor);m=s.matches.find(x=>x.id===m.id);
 assert.equal(m.status,'playing');assert.equal(m.maps[0].name,'Bind');assert.deepEqual(m.maps[0].startSide,{team:'A',side:'attack'});
 const rows=blankScoreboard(m).map(p=>({...p,kills:15,deaths:10,assists:5,agent:'Jett',reviewed:true}));
 s=run(s,'submitResult',{matchId:m.id,mapIndex:0,roundA:13,roundB:7,rows,evidenceId:'verified-evidence'},actor);s=run(s,'reviewResult',{id:s.submissions.at(-1).id,status:'confirmed'});
 assert.equal(s.matches.find(x=>x.id===m.id).status,'finished');assert.equal(s.submissions.at(-1).rows.length,10);
});
