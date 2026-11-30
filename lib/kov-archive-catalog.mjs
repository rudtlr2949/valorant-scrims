import {ascend2026} from './kov-ascend-2026.mjs';
import {pastEvents} from './kov-past-events.mjs';
import {formatOf} from './kov-formats.mjs';
const ids=['ascend-final-2026','masters-summer-2026','wallhack-event','masters-winter-2026','wdblack-event-2025','masters-2025','kov-cup-2024','masters-2024','lvup-2020','masters-2020'];
export const historyId=event=>event.archiveId||ids[pastEvents.indexOf(event)];
export function historicalArchive(entry){
 if(historyId(entry)===ascend2026.id)return ascend2026;
 const teams=[{id:'winner',name:entry.winner,rank:1,prize:null},...(entry.runnerUp?[{id:'runner',name:entry.runnerUp,rank:2,prize:null}]:[])];
 const score=entry.score?.match(/(\d+)\s*:\s*(\d+)/);const matches=score&&entry.runnerUp?[{id:'final',slot:'grand-final',stage:'grand',label:'결승',teamA:'winner',teamB:'runner',winnerId:'winner',scoreA:Number(score[1]),scoreB:Number(score[2]),bestOf:Math.max(...score.slice(1).map(Number))*2-1,startsAt:null,dateLabel:entry.date||String(entry.year),maps:[],players:[],source:entry.links[0]?.[1],evidence:'기존 대회 결과 출처 기준 · 맵별 기록 추가 대조 필요'}]:[];
 return {id:historyId(entry),name:entry.name,year:entry.year,coverUrl:entry.coverUrl,posterUrl:entry.posterUrl,range:[entry.year,entry.date].filter(Boolean).join(' · '),region:'KOV',scope:'확인된 우승·결승 기록',organizer:'KOV',cashPrize:null,championId:'winner',verifiedAt:'기존 출처 보관',teams,matches,swiss:[],swissQualified:[],direct:[],timeline:[],sponsors:[],broadcasts:[],sources:entry.links.map(([label,url])=>({label,url})),gaps:['전체 대진·당시 명단·맵별 점수와 선수 기록은 원본 자료 대조 후 추가됩니다. 확인되지 않은 기록은 생성하지 않습니다.'],partial:true};
}
export function liveArchive(s,id){
 const t=s.tournaments.find(t=>'live-'+t.id===id&&t.status==='finished');if(!t)return null;
 const hall=s.hall.find(h=>h.tournamentId===t.id);const applications=s.applications.filter(a=>a.tournamentId===t.id&&a.status==='approved');
 const teams=applications.map(a=>({id:a.teamId,name:a.snapshot.name,logoUrl:a.snapshot.logoUrl,rank:hall?.rankings.find(r=>r.teamId===a.teamId)?.rank??99,rankLabel:hall?.rankings.some(r=>r.teamId===a.teamId)?null:'순위 미지정',prize:null,roster:a.snapshot.players.map(p=>({name:p.name,riotId:p.riotId,slot:p.slot}))}));
 const matches=s.matches.filter(m=>m.tournamentId===t.id&&m.status==='finished'&&m.teamB).map(m=>{
  const players=new Map();const maps=m.maps.flatMap((map,mapIndex)=>{if(!map.result)return [];const sub=s.submissions.find(x=>x.matchId===m.id&&x.mapIndex===mapIndex&&x.status==='confirmed');const rows=(sub?.rows||[]).map(r=>({playerId:r.playerId,name:r.riotId,teamId:r.teamId,agents:[r.agent],kills:r.kills,deaths:r.deaths,assists:r.assists,fb:null,fd:null}));
   for(const p of rows){let old=players.get(p.playerId)||{...p,kills:0,deaths:0,assists:0,agents:[]};for(const key of ['kills','deaths','assists'])old[key]+=p[key];old.agents=[...new Set([...old.agents,...p.agents])];players.set(p.playerId,old);}
   return [{name:map.name,scoreA:map.result.roundA,scoreB:map.result.roundB,players:rows,duration:'',pickedBy:map.pickedBy,startSide:map.startSide}];});
  return {...m,label:m.stage==='swiss'?`스위스 R${m.round} · ${m.group}`:m.slot,players:[...players.values()],maps,source:m.manualResult?.source||'',evidence:m.manualResult?.note||'운영진 확정 경기',vetoHistory:m.veto?.history||[]};
 });
 return {id,name:t.name,description:t.description,organizer:"KOV",year:t.year,coverUrl:t.posterUrl,posterUrl:t.posterUrl,range:new Date(t.startAt).toLocaleDateString('ko-KR')+' ~ '+new Date(t.endAt).toLocaleDateString('ko-KR'),region:'KOV',scope:'운영진이 확정한 종료 대회',format:formatOf(t).name,cashPrize:null,prizeLabel:t.prize,championId:hall?.rankings[0]?.teamId,verifiedAt:new Date(hall?.at||t.endAt).toISOString().slice(0,10),teams,matches:matches.filter(m=>m.stage!=='swiss'),swiss:matches.filter(m=>m.stage==='swiss'),swissQualified:[],direct:t.directSeeds||[],timeline:[],sponsors:[],broadcasts:t.broadcastUrl?[{label:'공식 방송',url:t.broadcastUrl}]:[],sources:[],gaps:['선수 통계는 운영진이 검수·확정한 세트만 집계합니다. 점수만 확정한 경기는 선수 통계를 만들지 않습니다.'],mvp:hall?.mvp};
}
export function resolveArchive(id,state){return id===ascend2026.id?ascend2026:id?.startsWith('live-')?liveArchive(state,id):pastEvents.map(historicalArchive).find(e=>e.id===id);}
