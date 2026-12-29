import {partnerChannels,primaryChannels,channelButton,safePartnerLink} from './kov-partner-links.mjs';
export const DEFAULT_PARTNERS=[
 {id:'pulsar',name:'Pulsar Gaming Gears',url:'https://www.pulsar.gg/',logoUrl:'',category:'후원사',description:'KOV Ascend League 2026: Final',order:1},
 {id:'wallhack',name:'WALLHACK',url:'https://wallhack.com/',logoUrl:'',category:'후원사',description:'KOV Ascend League 2026: Final',order:2},
 {id:'gga',name:'Gen.G Global Academy',path:'archive/ascend-final-2026/overview',logoUrl:'',category:'아카데미',description:'KOV Ascend League 2026: Final · 대회 기록',order:3}
];
export const partnerCategoryLabel=category=>category==='아카데미'?'Academy':category;
export const PARTNER_CATEGORIES=['협력사','후원사','아카데미','기타'];
export function partnersFor(state){return [...(Array.isArray(state.partners)?state.partners:DEFAULT_PARTNERS)].filter(p=>!p.deletedAt).sort((a,b)=>(a.order||0)-(b.order||0));}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safe(v){if(/^\/api\/kov\?partnerLogo=[a-f0-9-]{36}$/.test(v||''))return v;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function partnerCards(state,isAdmin=false,options={}){return `<div class="kh-partners">${partnersFor(state).map(p=>{
 const url=safePartnerLink(p.url),href=url||(p.id==='gga'&&p.path==='archive/ascend-final-2026/overview'?'#kov/'+p.path:'');
 const promotion=options.eventPromotions?.[p.id],eventMode=Boolean(options.eventPromotions);
 const channels=partnerChannels(p),primary=eventMode?(promotion?.channels||primaryChannels(p).slice(0,2)):primaryChannels(p);
 const more=Object.keys(channels).filter(key=>!primary.includes(key));
 const eventUrl=safePartnerLink(promotion?.eventUrl);
 const buttons=primary.slice(0,eventUrl?1:eventMode?2:3).map(key=>channelButton(p,key)).join('');
 const extra=eventUrl?`<a class="kh-social-link kh-sponsor-event" href="${esc(eventUrl)}" target="_blank" rel="noopener noreferrer">${esc(promotion.eventLabel||'이벤트 참여')} ↗</a>`:'';
 const image=safe(p.logoUrl);return `<div class="kh-partner-wrap"><div class="kh-partner-card"><a class="kh-partner-brand" ${href?`href="${esc(href)}"`:''} ${url?'target="_blank" rel="noopener noreferrer"':''}><span class="kh-partner-logo" aria-hidden="true">${image?`<img src="${esc(image)}" alt="" loading="lazy">`:''}<span>${esc(p.name?.slice(0,3).toUpperCase())}</span></span><span class="kh-partner-copy"><small>${esc(partnerCategoryLabel(p.category||'협력사'))}</small><strong>${esc(p.name)}</strong>${p.description?`<span>${esc(p.description)}</span>`:''}</span><span aria-hidden="true">↗</span></a><div class="kh-social-links">${buttons}${extra}</div>${!eventMode&&more.length?`<details class="kh-social-more"><summary>더 보기 · ${more.length}개 채널</summary><div class="kh-social-links">${more.map(key=>channelButton(p,key)).join('')}</div></details>`:''}${eventMode&&promotion?.discountCode?`<p class="kh-discount">할인코드 <strong>${esc(promotion.discountCode)}</strong></p>`:''}</div>${isAdmin?`<button type="button" class="kh-partner-edit" data-action="edit-partner" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 수정">수정</button><button type="button" class="kh-partner-delete" data-action="delete-partner" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 삭제">삭제</button>`:''}</div>`;
 }).join('')}</div>`;}

export function partnerLogoStrip(state){
 const partners=partnersFor(state).filter(p=>safe(p.logoUrl));if(!partners.length)return '';
 const items=partners.map(p=>{const href=safePartnerLink(p.url)||'#kov/sponsors';return '<a class="kh-logo-item" href="'+esc(href)+'" '+(href.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':'')+' aria-label="'+esc(p.name)+'"><img src="'+esc(safe(p.logoUrl))+'" alt="'+esc(p.name)+'" loading="lazy"></a>';}).join('');
 return '<section class="kh-logo-strip" aria-label="스폰서·협력사 로고"><button type="button" class="kh-logo-pause" data-action="toggle-sponsor-motion" aria-pressed="false">로고 순환 일시정지</button><div class="kh-logo-window"><div class="kh-logo-track"><div class="kh-logo-group">'+items+'</div><div class="kh-logo-group" aria-hidden="true" inert>'+items+'</div></div></div></section>';
}

