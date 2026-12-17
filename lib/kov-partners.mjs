export const DEFAULT_PARTNERS=[
 {id:'pulsar',name:'Pulsar Gaming Gears',url:'https://www.pulsar.gg/',logoUrl:'',category:'후원사',description:'KOV Ascend League 2026: Final',order:1},
 {id:'wallhack',name:'WALLHACK',url:'https://wallhack.com/',logoUrl:'',category:'후원사',description:'KOV Ascend League 2026: Final',order:2},
 {id:'gga',name:'Gen.G Global Academy',path:'archive/ascend-final-2026/overview',logoUrl:'',category:'아카데미',description:'KOV Ascend League 2026: Final · 대회 기록',order:3}
];
export const PARTNER_CATEGORIES=['협력사','후원사','아카데미','기타'];
export function partnersFor(state){return [...(Array.isArray(state.partners)?state.partners:DEFAULT_PARTNERS)].sort((a,b)=>(a.order||0)-(b.order||0));}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safe(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function partnerCards(state){return `<div class="kh-partners">${partnersFor(state).map(p=>{
 const url=safe(p.url),href=url||(p.id==='gga'&&p.path==='archive/ascend-final-2026/overview'?'#kov/'+p.path:'');
 const image=safe(p.logoUrl);return `<a class="kh-partner-card" ${href?`href="${esc(href)}"`:''} ${url?'target="_blank" rel="noopener noreferrer"':''}><span class="kh-partner-logo" aria-hidden="true">${image?`<img src="${esc(image)}" alt="" loading="lazy">`:''}<span>${esc(p.name?.slice(0,3).toUpperCase())}</span></span><span class="kh-partner-copy"><small>${esc(p.category||'협력사')}</small><strong>${esc(p.name)}</strong>${p.description?`<span>${esc(p.description)}</span>`:''}</span><span aria-hidden="true">↗</span></a>`;
 }).join('')}</div>`;}
