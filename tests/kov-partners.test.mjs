import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyCommand,publicState} from '../lib/kov-core.mjs';
import {renderHome} from '../lib/kov-home-view.mjs';
import {partnerCards} from '../lib/kov-partners.mjs';
const payload={name:'New partner',url:'https://example.com/',logoUrl:'',category:'협력사',description:'소개',order:4};
const actor={id:'admin',isAdmin:true};
const save=(s,p=payload,a=actor)=>applyCommand(s,{type:'savePartner',payload:p},a,{now:123,id:()=> 'partner-test'}).state;
test('partner additions require authenticated server administrator despite forged payload',()=>{
 const s=initialState();
 for(const [a,status] of [[null,401],[{id:'member',isAdmin:false},403]])assert.throws(()=>save(s,{...payload,isAdmin:true},a),e=>e.status===status);
 assert.equal(s.partners,undefined);
});
test('partner addition preserves legacy defaults, publishes new entry and records audit',()=>{
 const s=save(initialState());assert.equal(s.partners.length,4);assert.equal(s.revision,1);assert.equal(s.audit.length,1);
 assert.equal(publicState(s,null).partners.at(-1).name,payload.name);
 assert.throws(()=>save(s),/이미 등록/);
});
test('invalid partner data is rejected without modifying state',()=>{
 const s=initialState();
 for(const p of [{url:'javascript:alert(1)'},{url:'https://user:password@example.com/'},{logoUrl:'http://example.com/a.png'},{name:''},{category:'invalid'},{order:0},{order:1.5},{description:'a'.repeat(201)}])assert.throws(()=>save(s,{...payload,...p}));
 assert.equal(s.partners,undefined);
});
test('homepage exposes plus control to administrators only and escapes partner content',()=>{
 const opts={state:initialState(),pastEvents:[],catalog:'',historyId:()=>'',now:123};
 assert.match(renderHome({...opts,actor}),/aria-label="협력사 추가"[^>]*>\+<\/button>/);
 for(const a of [null,{id:'member',isAdmin:false}])assert.doesNotMatch(renderHome({...opts,actor:a}),/data-action="add-partner"/);
 const html=partnerCards({partners:[{name:'<script>',description:'<img>',url:'javascript:alert(1)',order:1}]});
 assert.doesNotMatch(html,/<script>|<img>|javascript:/);assert.match(html,/&lt;script&gt;/);
});

test('existing built-in partners edit in place and preserve other cards',()=>{
 let s=save(initialState(),{...payload,id:'pulsar',name:'Pulsar revised',logoUrl:'/api/kov?partnerLogo=aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'});
 assert.equal(s.partners.length,3);assert.equal(s.partners[0].name,'Pulsar revised');assert.equal(s.partners[1].name,'WALLHACK');
 assert.match(partnerCards(s,true),/data-action="edit-partner" data-id="pulsar"/);assert.doesNotMatch(partnerCards(s,false),/edit-partner/);
 assert.match(partnerCards(s),/partnerLogo=aaaaaaaa/);
 assert.throws(()=>save(s,{...payload,id:'missing'}),e=>e.status===404);
 assert.throws(()=>save(s,{...payload,id:'pulsar'},{id:'member'}),e=>e.status===403);
 s=save(s,{...payload,id:'pulsar',logoUrl:''});assert.equal(s.partners[0].logoUrl,'');
});
