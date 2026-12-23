import {partnersFor,partnerCards} from './kov-partners.mjs';
import {pastEvents} from './kov-past-events.mjs';
import {historyId} from './kov-archive-catalog.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function sponsorEventExists(state,eventId){return state.tournaments.some(t=>'live-'+t.id===eventId)||pastEvents.some(e=>historyId(e)===eventId);}
export function sponsorIdsFor(state,eventId){
 const configured=state.sponsorSelections?.[eventId];
 return Array.isArray(configured)?configured:eventId==='ascend-final-2026'?['pulsar','wallhack','gga']:[];
}
export function eventSponsors(state,eventId){const ids=new Set(sponsorIdsFor(state,eventId));return partnersFor(state).filter(p=>ids.has(p.id));}
export const sponsorButton=(eventId)=>`<button type="button" class="kp-button small" data-action="select-sponsors" data-event="${esc(eventId)}">대회 스폰서 선택</button>`;
export function sponsorPanel(state,eventId,isAdmin=false,name=''){
 if(!sponsorEventExists(state,eventId))return '';
 const partners=eventSponsors(state,eventId);if(!partners.length&&!isAdmin)return '';
 return `<section class="kh-section kp-panel kp-pad" aria-label="대회 후원 스폰서"><div class="kh-heading"><div><span>TOURNAMENT SPONSORS</span><h2>대회 후원 스폰서</h2>${name?`<p>${esc(name)}</p>`:''}</div>${isAdmin?sponsorButton(eventId):''}</div>${partners.length?partnerCards({partners:partners.map(p=>({...p,description:''}))},false):'<p class="kp-meta">이 대회에 후원하는 스폰서를 선택해 주세요. 선택한 스폰서만 방문자에게 표시됩니다.</p>'}</section>`;
}
export function sponsorSelectionForm(state,eventId){
 const selected=new Set(sponsorIdsFor(state,eventId));
 return `<form id="kp-sponsors-form" class="kp-form" data-event="${esc(eventId)}"><p class="kp-note">등록된 스폰서 중 이 대회를 실제로 후원하는 곳만 선택하세요. 선택하지 않은 스폰서는 이 대회의 홍보 영역에 표시되지 않습니다.</p>${partnersFor(state).map(p=>`<label class="kp-check"><input type="checkbox" name="sponsorIds" value="${esc(p.id)}" ${selected.has(p.id)?'checked':''}>${esc(p.name)} <small>${esc(p.category)}</small></label>`).join('')||'<p>먼저 메인 화면에서 스폰서를 등록해 주세요.</p>'}<button type="submit" class="kp-button primary">대회 스폰서 저장</button></form>`;
}
