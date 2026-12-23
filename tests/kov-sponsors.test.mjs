import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyCommand,publicState} from '../lib/kov-core.mjs';
import {eventSponsors,sponsorPanel,sponsorSelectionForm} from '../lib/kov-sponsors.mjs';
const admin={id:'staff',isAdmin:true};
const set=(s,eventId,sponsorIds,actor=admin)=>applyCommand(s,{type:'setTournamentSponsors',payload:{eventId,sponsorIds,isAdmin:true}},actor).state;
test('only administrators can select registered sponsors for real events',()=>{
 const s=initialState();for(const actor of [null,{id:'member'}])assert.throws(()=>set(s,'ascend-final-2026',['pulsar'],actor),e=>e.status===(actor?403:401));
 for(const [event,ids] of [['missing',['pulsar']],['ascend-final-2026',['unknown']],['ascend-final-2026',['pulsar','pulsar']],['ascend-final-2026','pulsar']])assert.throws(()=>set(s,event,ids));
 assert.equal(s.sponsorSelections,undefined);
});
test('event selections are isolated, publicly readable and can be cleared without changing registration',()=>{
 let s=set(initialState(),'ascend-final-2026',['pulsar']);s=set(s,'masters-summer-2026',['wallhack']);
 assert.deepEqual(eventSponsors(publicState(s,null),'ascend-final-2026').map(x=>x.id),['pulsar']);
 assert.deepEqual(eventSponsors(s,'masters-summer-2026').map(x=>x.id),['wallhack']);
 s=set(s,'ascend-final-2026',[]);assert.equal(sponsorPanel(s,'ascend-final-2026',false),'');assert.equal(eventSponsors(s,'masters-summer-2026').length,1);
 assert.match(sponsorPanel(s,'ascend-final-2026',true),/대회 스폰서 선택/);assert.equal(s.partners,undefined);
});
test('new tournaments start without inherited sponsors and visitors see only selected brands',()=>{
 let s=initialState();s.tournaments=[{id:'new'}];assert.equal(eventSponsors(s,'live-new').length,0);
 s=set(s,'live-new',['wallhack']);const html=sponsorPanel(s,'live-new',false,'New event');assert.match(html,/WALLHACK/);assert.doesNotMatch(html,/Pulsar|Gen.G|data-action="select-sponsors"|Final/);
 assert.match(sponsorSelectionForm(s,'live-new'),/value="wallhack" checked/);
});
