let cached=null,pending=null,loadedAt=0;
async function fetchFeed(force=false){
 if(cached&&!force&&Date.now()-loadedAt<60000)return cached;
 if(pending)return pending;
 pending=(async()=>{const response=await fetch('/api/kov?view=registry-additions',{headers:{Authorization:'Bearer '+(localStorage.getItem('discordToken')||'')}});const data=await response.json();if(!response.ok)throw Error(data.error||'신규 등록 내역을 불러오지 못했습니다.');cached=data;loadedAt=Date.now();return data;})();
 try{return await pending;}finally{pending=null;}
}
const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e;};
const date=t=>new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
class RegistryAdditions extends HTMLElement{
 connectedCallback(){void this.load();}
 async load(force=false){
  const panel=node('section','','kp-panel kp-pad'),head=node('div','','kp-section-head'),title=node('h2','신규 등록 내역'),refresh=node('button','새로고침','kp-button small');refresh.type='button';refresh.onclick=()=>this.load(true);head.append(title,refresh);const status=node('p','등록 내역 확인 중…','kp-meta');status.setAttribute('role','status');panel.append(head,status);this.replaceChildren(panel);
  try{const data=await fetchFeed(force);if(!this.isConnected)return;
   status.textContent=`기존 명단 기준 ${date(data.baselineAt)} · 이후 신규 등록 ${data.items.length}건 · 최근 300건 보관`;
   if(data.syncMode==='scheduled')panel.append(node('p',data.syncHealthy?'예약 동기화 정상 · 마지막 완료 '+date(data.lastSyncAt):'예약 동기화 대기 또는 지연 · 마지막 완료 '+(data.lastSyncAt?date(data.lastSyncAt):'아직 없음'),'kp-note'));
   else if(!data.liveConnected)panel.append(node('p','등록 봇의 실시간 연결이 끊겨 있습니다. 새 등록 반영은 연결 복구 후 확인해 주세요.','kp-note red'));
   if(!data.items.length)panel.append(node('p','기준 명단 이후 새로 등록된 팀이 없습니다.','kp-empty'));
   for(const item of data.items){const row=node('div','','kp-list-row'),info=node('div');info.append(node('strong',item.name),node('p',`${item.category} · 팀장 ${item.captain||'미확인'} · ${item.members}명`,'kp-meta'),node('small',`신규 등록 감지 ${date(item.detectedAt)} KST`));row.append(info);
    if(/^https:\/\/discord\.com\/channels\/\d+\/\d+(?:\/\d+)?$/.test(item.url)){const link=node('a','Discord 원문 ↗','kp-button small');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';row.append(link);}panel.append(row);}
  }catch(error){status.textContent=error.message;}
 }
}
customElements.define('kov-registry-additions',RegistryAdditions);
