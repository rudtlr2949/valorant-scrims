import {OFFICIAL_SCHEDULE,parseOfficialSchedule} from '../lib/kov-official-schedule.mjs';
export default async function handler(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 try{
  const upstream=await fetch(OFFICIAL_SCHEDULE,{signal:AbortSignal.timeout(12000),headers:{Accept:'text/html'}});
  if(!upstream.ok)throw Error('upstream');
  const matches=parseOfficialSchedule(await upstream.text());if(!matches.length)throw Error('empty schedule');
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=900, stale-while-revalidate=1800');
  return res.status(200).json({source:OFFICIAL_SCHEDULE,updatedAt:new Date().toISOString(),matches});
 }catch{
  res.setHeader('Cache-Control','public, max-age=30, s-maxage=60');
  return res.status(503).json({error:'공식 일정을 불러오지 못했습니다. 공식 사이트에서 최신 일정을 확인해 주세요.'});
 }
}
