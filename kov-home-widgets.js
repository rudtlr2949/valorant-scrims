import {lookupTeams} from './kov-registered-teams.js';
import {loadOfficialSchedule} from './kov-official-schedule.js';
import {registryNewestFirst,registryDateLabel} from './kov-registry-order.js';
import {registryCategory} from './kov-registry-category.js';
import {teamAbbreviation} from './lib/kov-team-branding.mjs';
import {officialLogoUrl} from './lib/kov-official-schedule.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kst=v=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v));
class HomeRegistry extends HTMLElement{
 connectedCallback(){this.innerHTML='<p class="kh-widget-status" role="status">등록 명단을 확인하고 있습니다…</p>';lookupTeams().then(data=>{
  if(!this.isConnected)return;const teams=registryNewestFirst(data.teams||[]).slice(0,4);
  this.innerHTML=`${data.stale?'<p class="kh-widget-status">최근 저장된 명단 · 실시간 갱신 지연</p>':''}<div class="kh-registry-list">${teams.length?teams.map(t=>`<a href="#kov/registry" class="kh-registry-item"><span class="kh-team-mark" aria-hidden="true">${esc(teamAbbreviation(t))}</span><div><strong>${esc(t.name)}</strong><small>최근 기록 ${esc(registryDateLabel(t))}</small></div><span class="kh-category">${esc(t.registryType==='premier'?'Premier':registryCategory(t))}</span></a>`).join(''):'<p class="kh-widget-status">공개된 등록 명단이 없습니다.</p>'}</div>`;
 }).catch(()=>{if(this.isConnected)this.innerHTML='<p class="kh-widget-status">등록 명단을 불러오지 못했습니다. <a href="#kov/registry">전체 명단에서 다시 확인하기 ↗</a></p>';});}
}
export function selectHomeEsports(matches,now=Date.now()){
 const upcoming=matches.filter(m=>m.state==='inProgress'||m.state!=='completed'&&Date.parse(m.startTime)>=now).sort((a,b)=>(a.state==='inProgress'?0:1)-(b.state==='inProgress'?0:1)||Date.parse(a.startTime)-Date.parse(b.startTime));
 const today=upcoming.filter(m=>kst(m.startTime)===kst(now)||m.state==='inProgress');
 return (today.length?today:upcoming).slice(0,3);
}
class HomeEsports extends HTMLElement{
 connectedCallback(){this.innerHTML='<p class="kh-widget-status" role="status">공식 경기 일정을 확인하고 있습니다…</p>';loadOfficialSchedule().then(data=>{
  if(!this.isConnected)return;const matches=selectHomeEsports(data.matches||[]);
  this.innerHTML=`<div class="kh-esports-list">${matches.length?matches.map(m=>`<a class="kh-esports-item" href="#kov/esports"><div><small class="${m.state==='inProgress'?'kh-live':''}">${m.state==='inProgress'?'LIVE':new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(m.startTime))+' KST'} · BO${esc(m.bestOf||'—')}</small><strong>${[0,1].map(i=>{const t=m.teams[i]||{name:'TBD',code:'TBD'},src=officialLogoUrl(t.logoUrl);return `<span>${src?`<img src="${esc(src)}" alt="" loading="lazy">`:''}${esc(t.name)}</span>`;}).join('<i>vs</i>')}</strong></div><p>${esc(m.tournament)}<small>${esc(m.region)} · ${esc(m.stage)}</small></p><b aria-hidden="true">↗</b></a>`).join(''):'<p class="kh-widget-status">공개된 다음 경기 일정이 없습니다.</p>'}</div><p class="kh-widget-status">공식 일정 조회 ${new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(data.updatedAt))} KST</p>`;
  this.querySelectorAll('img').forEach(img=>{img.onerror=()=>img.remove();});
 }).catch(()=>{if(this.isConnected)this.innerHTML='<p class="kh-widget-status">공식 일정을 불러오지 못했습니다. <a href="#kov/esports">공식 일정 화면에서 확인하기 ↗</a></p>';});}
}
customElements.define('kov-home-registry',HomeRegistry);
customElements.define('kov-home-esports',HomeEsports);
