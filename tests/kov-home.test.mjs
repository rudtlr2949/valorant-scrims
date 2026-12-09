import {test} from 'node:test';
import assert from 'node:assert/strict';
import {homeModel,renderHome} from '../lib/kov-home-view.mjs';
import {initialState} from '../lib/kov-core.mjs';
import {pastEvents} from '../lib/kov-past-events.mjs';
import {ascend2026} from '../lib/kov-ascend-2026.mjs';
import {historyId} from '../lib/kov-archive-catalog.mjs';
const now=Date.parse('2026-12-10T00:05:00+09:00');
const base=()=>({...initialState(),tournaments:[],matches:[],applications:[],teams:[]});
test('home selects Korea calendar day, expired registration, and live games across midnight correctly',()=>{
 const s=base();s.tournaments=[{id:'expired',status:'registration',deadline:'2026-12-09T00:00:00+09:00'},{id:'open',status:'registration',deadline:'2026-12-11T00:00:00+09:00'},{id:'live',status:'ongoing'}];
 s.matches=[{id:'yesterday',status:'scheduled',startsAt:'2026-12-09T23:59:00+09:00'},{id:'today',status:'scheduled',startsAt:'2026-12-10T00:01:00+09:00'},{id:'live',status:'playing',startsAt:'2026-12-09T23:00:00+09:00'},{id:'cancelled',status:'cancelled',startsAt:'2026-12-10T01:00:00+09:00'}];
 const m=homeModel(s,null,now);assert.deepEqual(m.active.map(x=>x.id),['live','open']);assert.deepEqual(m.today.map(x=>x.id),['live','today']);
});
test('personal home isolates participating identities and only offers captain tasks to captain',()=>{
 const s=base(),a={id:'captain'},r={name:'My team',captainId:'captain',players:[{discordId:'member'}]};
 s.matches=[{id:'ours',rosterA:r,status:'scheduled',checkin:{},ready:{},startsAt:'2026-12-10T10:00:00+09:00'},{id:'other',rosterA:{captainId:'stranger'},status:'scheduled'}];
 assert.deepEqual(homeModel(s,a,now).mine.map(x=>x.id),['ours']);assert.deepEqual(homeModel(s,{id:'outsider'},now).mine,[]);
 const opts={state:s,pastEvents:[],archive:null,historyId,catalog:'',now};
 assert.match(renderHome({...opts,actor:a}),/체크인 필요/);assert.doesNotMatch(renderHome({...opts,actor:{id:'member',name:'Member'}}),/체크인 필요/);
});
test('empty production home shows verified archive fallback, all main sections, no fabricated upcoming event or champion badge',()=>{
 const s=base(),before=JSON.stringify(s);const html=renderHome({state:s,actor:null,pastEvents,archive:ascend2026,historyId,catalog:'<div>catalog</div>',now});
 assert.match(html,/Rio Company/);assert.match(html,/현재 진행·모집 중인 대회가 없습니다/);assert.match(html,/#kov\/archive\/ascend-final-2026\/match\//);
 for(const id of ['today','my','results','news','registry','esports','champions','catalog','partners'])assert.ok(html.includes('id="kh-'+id+'"'),id);
 assert.doesNotMatch(html,/참가 접수 중|우승 2회|champion-badge|undefined/);assert.equal(JSON.stringify(s),before);
});
test('home escapes team and tournament content and ignores unsafe poster links',()=>{
 const s=base();s.tournaments=[{id:'x',status:'ongoing',name:'<script>bad</script>',posterUrl:'javascript:alert(1)',description:'<img onerror=bad>',bestOf:3}];
 const html=renderHome({state:s,actor:null,pastEvents:[],historyId,catalog:'',now});assert.doesNotMatch(html,/<script>|javascript:/);assert.match(html,/&lt;script&gt;/);
});
