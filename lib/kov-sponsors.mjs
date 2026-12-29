import {PARTNER_CHANNELS,partnerChannels,primaryChannels} from './kov-partner-links.mjs';
import {partnersFor,partnerCards,partnerCategoryLabel} from './kov-partners.mjs';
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
 return `<section class="kh-section kp-panel kp-pad" aria-label="대회 후원 스폰서"><div class="kh-heading"><div><span>TOURNAMENT SPONSORS</span><h2>대회 후원 스폰서</h2>${name?`<p>${esc(name)}</p>`:''}</div>${isAdmin?sponsorButton(eventId):''}</div>${partners.length?partnerCards({partners:partners.map(p=>({...p,description:''}))},false,{eventPromotions:state.sponsorPromotions?.[eventId]||{}}):'<p class="kp-meta">이 대회에 후원하는 스폰서를 선택해 주세요. 선택한 스폰서만 방문자에게 표시됩니다.</p>'}</section>`;
}
export function sponsorSelectionForm(state,eventId){
 const selected=new Set(sponsorIdsFor(state,eventId));
 return `<form id="kp-sponsors-form" class="kp-form" data-event="${esc(eventId)}"><p class="kp-note">실제 후원사만 선택하세요. 각 스폰서의 홍보 링크는 이벤트 링크를 포함해 최대 2개입니다. 등록된 채널이 없으면 먼저 메인에서 스폰서를 수정하세요.</p>${partnersFor(state).map((p,i)=>{const available=partnerChannels(p),promo=state.sponsorPromotions?.[eventId]?.[p.id]||{},chosen=new Set(promo.channels||primaryChannels(p).slice(0,2));return `<fieldset class="kp-field wide" data-sponsor-row="${i}" data-sponsor-id="${esc(p.id)}"><legend><label class="kp-check"><input type="checkbox" name="sponsorIds" value="${esc(p.id)}" ${selected.has(p.id)?'checked':''}>${esc(p.name)} <small>${esc(partnerCategoryLabel(p.category))}</small></label></legend><div class="kp-actions">${PARTNER_CHANNELS.filter(([key])=>available[key]).map(([key,label])=>`<label class="kp-check"><input name="channel-${i}" type="checkbox" value="${key}" ${chosen.has(key)?'checked':''}>${label}</label>`).join('')}</div><div class="kp-form-grid"><label class="kp-field wide">대회 전용 이벤트 주소<input type="url" name="eventUrl-${i}" pattern="https://.*" maxlength="2000" value="${esc(promo.eventUrl)}" placeholder="https://…"></label><label class="kp-field">이벤트 버튼 문구<input name="eventLabel-${i}" maxlength="40" value="${esc(promo.eventLabel||'이벤트 참여')}"></label><label class="kp-field">할인코드<input name="discountCode-${i}" maxlength="40" value="${esc(promo.discountCode)}"></label></div></fieldset>`;}).join('')}<button type="submit" class="kp-button primary">대회 스폰서 저장</button></form>`;
}

