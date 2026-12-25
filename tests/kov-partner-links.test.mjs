import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyCommand} from '../lib/kov-core.mjs';
import {partnerCards} from '../lib/kov-partners.mjs';
import {partnerChannels,partnerLinkFields} from '../lib/kov-partner-links.mjs';
import {sponsorPanel} from '../lib/kov-sponsors.mjs';
const staff={id:'staff',isAdmin:true};
const payload={id:'pulsar',name:'Pulsar',url:'https://example.com/',logoUrl:'',category:'후원사',order:1,links:{naver:'https://smartstore.naver.com/example',x:'https://x.com/example',instagram:'https://www.instagram.com/example',youtube:'https://www.youtube.com/@example'},primaryLinks:['website','naver','instagram']};
const cmd=(s,type,p,actor=staff)=>applyCommand(s,{type,payload:p},actor).state;
test('partner channels persist, render three primary links and put remaining links under disclosure',()=>{
 const s=cmd(initialState(),'savePartner',payload),p=s.partners[0],html=partnerCards({partners:[p]});
 assert.equal(Object.keys(partnerChannels(p)).length,5);assert.equal((html.match(/class="kh-social-link(?: |")/g)||[]).length,5);assert.match(html,/더 보기 · 2개 채널/);assert.match(html,/제품 보기/);
 assert.match(partnerLinkFields(p),/link-discord/);assert.match(partnerLinkFields(p),/link-tiktok/);assert.match(partnerLinkFields(p),/link-facebook/);
 assert.doesNotMatch(html,/aria-label="Pulsar 디스코드"/);
 const changed=cmd(s,'savePartner',{...payload,name:'Changed',links:undefined,primaryLinks:undefined});assert.equal(changed.partners[0].links.naver,p.links.naver);
});
test('server rejects unsafe links, unknown channels and invalid primary choices',()=>{
 for(const p of [{links:{x:'javascript:alert(1)'}},{links:{x:'https://user:secret@example.com/'}},{links:{unknown:'https://example.com/'}},{primaryLinks:['website','naver','x','youtube']},{primaryLinks:['website','website']},{primaryLinks:['discord']},{primaryLinks:['constructor']}])assert.throws(()=>cmd(initialState(),'savePartner',{...payload,...p}));
 assert.throws(()=>cmd(initialState(),'savePartner',payload,{id:'member'}),e=>e.status===403);
 const s=cmd(initialState(),'savePartner',{...payload,url:'',primaryLinks:['x']});assert.ok(partnerChannels(s.partners[0]).x);assert.equal(partnerChannels(s.partners[0]).website,undefined);
});
test('campaigns stay within their event and expose no unselected social channels',()=>{
 let s=cmd(initialState(),'savePartner',payload);const promotion={channels:['naver'],eventUrl:'https://example.com/event',eventLabel:'후원 이벤트',discountCode:'KOV<10>'};
 s=cmd(s,'setTournamentSponsors',{eventId:'masters-summer-2026',sponsorIds:['pulsar'],promotions:{pulsar:promotion}});
 const html=sponsorPanel(s,'masters-summer-2026');assert.match(html,/후원 이벤트/);assert.match(html,/KOV&lt;10&gt;/);assert.doesNotMatch(html,/x.com|instagram.com|youtube.com|더 보기/);
 assert.doesNotMatch(sponsorPanel(s,'ascend-final-2026'),/후원 이벤트|KOV&lt;10&gt;/);
 for(const p of [{channels:['website','naver'],eventUrl:'https://example.com/event'},{channels:['constructor']},{channels:['discord']},{eventUrl:'http://example.com/'},{discountCode:'a'.repeat(41)}])assert.throws(()=>cmd(s,'setTournamentSponsors',{eventId:'masters-summer-2026',sponsorIds:['pulsar'],promotions:{pulsar:p}}));
});
