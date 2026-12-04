export const OFFICIAL_SCHEDULE='https://valorantesports.com/en-US/matches';
// The public schedule embeds EventMatch objects in its server-rendered page.
export function parseOfficialSchedule(html){
 const rows=new Map(); const marker='{"__typename":"EventMatch","id"';
 for(let offset=0;(offset=html.indexOf(marker,offset))!==-1;offset++){
  let depth=0,quoted=false,escaped=false,end=offset;
  for(;end<html.length;end++){
   const c=html[end];
   if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}
   else if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end++;break;}
  }
  try{const e=JSON.parse(html.slice(offset,end));if(!e.id||!Number.isFinite(Date.parse(e.startTime)))continue;
   rows.set(e.id,{id:e.id,startTime:e.startTime,state:e.state,region:e.league?.name||'기타',regionSlug:e.league?.slug||'other',tournament:e.tournament?.name||e.league?.name||'공식 대회',stage:e.blockName||'',bestOf:e.match?.strategy?.count||null,teams:(e.matchTeams||[]).slice(0,2).map(t=>({name:t.name||'TBD',code:t.code||'TBD'}))});
  }catch{}
 }
 return [...rows.values()].sort((a,b)=>Date.parse(a.startTime)-Date.parse(b.startTime));
}
