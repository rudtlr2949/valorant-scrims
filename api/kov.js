import esportsLogo from '../lib/kov-esports-logo.mjs';
import {scheduledSync} from '../workers/registry/scheduled.mjs';
import {readCachedDirectory,registryRedis} from '../workers/registry/core.mjs';
import {registryNamespace} from '../workers/registry/config.mjs';
import {recordAdditions} from '../workers/registry/additions.mjs';
import {get,put} from '@vercel/blob';
import {createHash,randomUUID} from 'node:crypto';
import officialSchedule from '../lib/kov-official-schedule-api.mjs';
import {initialState,applyCommand,publicState,getMatch,isParticipant,RuleError,ensure} from '../lib/kov-core.mjs';
import {createTournamentRedis} from '../lib/kov-storage.mjs';

const sessions=new Map();
const namespace=()=>process.env.KOV_DATA_NAMESPACE||(process.env.VERCEL_ENV==='preview'?`preview-${process.env.VERCEL_GIT_COMMIT_REF||'local'}`:'production');
const key=suffix=>`kov:{${namespace()}}:${suffix}`;
const configured=()=>!!(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN);
const redis=createTournamentRedis();
export async function identity(req){
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!token)return null;
  ensure(token.length<250,'유효하지 않은 로그인 토큰입니다.',401);
  const hash=createHash('sha256').update(token).digest('hex');let user=sessions.get(hash);
  if(!user||user.expires<Date.now()){
    const response=await fetch('https://discord.com/api/users/@me',{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(8000)});
    ensure(response.ok,'Discord 로그인이 만료되었습니다. 다시 로그인해 주세요.',401);const d=await response.json();ensure(d.id&&d.username,'Discord 계정을 확인할 수 없습니다.',401);
    const ids=(process.env.KOV_ADMIN_DISCORD_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
    const names=(process.env.KOV_ADMIN_DISCORD_NAMES||(ids.length?'':'igyeongsig_')).split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
    user={id:d.id,name:d.username,isAdmin:ids.includes(d.id)||names.includes(d.username.toLowerCase()),expires:Date.now()+30000};
    if(sessions.size>500)sessions.clear();sessions.set(hash,user);
  }
  return {id:user.id,name:user.name,isAdmin:user.isAdmin};
}
async function readState(){
  const raw=await redis(['GET',key('state')]);let state;
  try{state=raw?JSON.parse(raw):initialState();}catch{throw new RuleError('저장된 KOV 데이터 형식을 확인할 수 없습니다. 운영진의 저장소 점검이 필요합니다.',503);}
  ensure(state?.schema===2&&['tournaments','teams','applications','matches','submissions','hall','notifications','audit'].every(k=>Array.isArray(state[k])),'저장된 KOV 데이터 형식이 맞지 않습니다. 기존 데이터는 변경하지 않았습니다.',503);
  return {raw,state};
}
async function saveState(raw,state){
  const json=JSON.stringify(state);ensure(Buffer.byteLength(json)<5*1024*1024,'데이터 보관 한도에 도달했습니다. 저장소를 확장해 주세요.',503);
  return Number(await redis(['EVAL',"local v=redis.call('GET',KEYS[1]); if (v or '')~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,key('state'),raw||'',json]))===1;
}
async function mutate(callback){for(let i=0;i<4;i++){const {raw,state}=await readState();const result=await callback(state);if(await saveState(raw,result.state))return result;}throw new RuleError('다른 사용자가 먼저 변경했습니다. 새로고침 후 다시 시도해 주세요.',409);}
export function validEvidence(image){
  ensure(typeof image==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image),'PNG·JPEG·WebP 이미지를 첨부해 주세요.');
  const bytes=Buffer.from(image.split(',')[1],'base64');ensure(bytes.length>20&&bytes.length<=650000,'스크린샷은 압축 후 650KB 이하여야 합니다.');
  const valid=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP');
  ensure(valid,'지원하지 않는 이미지 형식입니다.');return image;
}
async function sendNotice(id,actor){
  ensure(actor?.isAdmin,'운영진만 알림을 전송할 수 있습니다.',403);const webhook=process.env.KOV_DISCORD_WEBHOOK_URL;
  ensure(webhook&&/^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\//.test(webhook),'Discord 웹훅 환경변수가 연결되지 않았습니다.',503);
  const claimed=await mutate(async s=>{const n=s.notifications.find(n=>n.id===id);ensure(n&&n.status!=='sent','이미 전송되었거나 없는 알림입니다.');ensure(n.status!=='sending','이미 전송 중인 알림입니다.',409);n.status='sending';n.attempts++;n.startedAt=Date.now();n.sentBy=actor.id;s.audit.push({id:randomUUID(),type:'sendNotification',by:actor.id,name:actor.name,at:Date.now(),notificationId:id});s.revision++;return {state:s,output:n};});
  const n=claimed.output;const m=claimed.state.matches.find(m=>m.id===n.matchId);
  const origin=process.env.KOV_PUBLIC_ORIGIN||'https://valorant-scrims.vercel.app';
  const link=`${origin}/#kov/match/${encodeURIComponent(m?.id||'')}`;
  let ok=false;
  try{const response=await fetch(webhook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:`**${n.title}**\n${m?.rosterA?.name||'TBD'} vs ${m?.rosterB?.name||'TBD'}\n${m?.startsAt||''} · BO${m?.bestOf||3}\n${m?.status==='finished'?`${m.scoreA} : ${m.scoreB}\n`:''}${link}`,allowed_mentions:{parse:[]}}),signal:AbortSignal.timeout(10000)});ok=response.ok;}catch{}
  // Ambiguous timeouts are left for manual review, never blindly resent.
  await mutate(async s=>{const item=s.notifications.find(x=>x.id===id);item.status=ok?'sent':'failed';item.finishedAt=Date.now();s.revision++;return {state:s,output:{}};});
  ensure(ok,'Discord 전송이 실패했습니다. 중복 전송을 피하려면 채널에서 수신 여부를 먼저 확인해 주세요.',502);return {sent:true};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  let phase='request';
  try{
    ensure(['GET','POST'].includes(req.method),'지원하지 않는 요청입니다.',405);
    const query=req.query||Object.fromEntries(new URL(req.url||'/api/kov',`https://${req.headers.host||'localhost'}`).searchParams);
    if(query.view==='esports-logo')return esportsLogo(req,res);
    if(query.view==='official-schedule')return officialSchedule(req,res);
    if(query.view==='registry-sync'){ensure(req.method==='POST','POST 요청만 지원합니다.',405);return await scheduledSync(req,res);}
    if(req.method==='GET'&&query.partnerLogo){
      ensure(/^[a-f0-9-]{36}$/.test(query.partnerLogo),'잘못된 로고 요청입니다.');
      const result=await get('partners/logos/'+query.partnerLogo+'.json',{storeId:process.env.KOV_REPORTS_STORE_ID,access:'private'});
      ensure(result?.statusCode===200,'로고를 찾을 수 없습니다.',404);
      const data=await new Response(result.stream).json();const image=validEvidence(data.image);
      res.setHeader('Content-Type',image.slice(5,image.indexOf(';')));res.setHeader('Cache-Control','public, max-age=31536000, immutable');return res.status(200).send(Buffer.from(image.split(',')[1],'base64'));
    }
    phase='identity';const actor=await identity(req);
    if(req.method==='GET'){
      if(query.view==='registry-sync-metrics'){
        ensure(actor,'로그인이 필요합니다.',401);ensure(actor.isAdmin,'운영진만 조회할 수 있습니다.',403);ensure(/^202[0-9]-[01][0-9]$/.test(query.month||''),'월을 지정해 주세요.');
        const prefix=registryNamespace(process.env.KOV_REGISTRY_BOT_TOKEN?.trim()||'');const rows=await registryRedis(['HGETALL',prefix+':scheduled:month:'+query.month]);const runs=[];if(Array.isArray(rows))for(let i=1;i<rows.length;i+=2)runs.push(JSON.parse(rows[i]));return res.status(200).json({month:query.month,runs,scope:'application-measured-lower-bound',note:'Redis 내부 명령·다른 기능·실행 실패로 저장되지 않은 구간·제공자 청구량은 별도 확인 필요'});
      }
      if(query.view==='registry-additions'){
        ensure(actor,'Discord 로그인이 필요합니다.',401);ensure(actor.isAdmin,'운영진만 신규 등록 내역을 볼 수 있습니다.',403);
        const prefix=registryNamespace(process.env.KOV_REGISTRY_BOT_TOKEN?.trim()||'');
        const directory=await readCachedDirectory();ensure(directory&&!directory.stale,'등록 명단을 확인하지 못했습니다. 잠시 후 다시 조회해 주세요.',503);
        const feeds=[];for(const [scope,teams] of [['formal',directory.teams],['premier',directory.premierTeams]]){
          if(!Array.isArray(teams))continue;const raw=await registryRedis(['GET',prefix+':arrivals:'+scope]);
          feeds.push(raw?JSON.parse(raw):await recordAdditions(registryRedis,prefix,scope,teams));
        }
        return res.status(200).json({items:feeds.flatMap(x=>x.items).sort((a,b)=>b.detectedAt-a.detectedAt).slice(0,300),baselineAt:Math.min(...feeds.map(x=>x.baselineAt)),syncMode:directory.syncMode,lastSyncAt:directory.lastSyncAt,syncHealthy:directory.syncHealthy,liveConnected:directory.liveConnected,checkedAt:Date.now()});
      }
      if(query.evidence){
        ensure(actor,'로그인이 필요합니다.',401);const {state}=await readState();const sub=state.submissions.find(x=>x.evidenceId===query.evidence);ensure(sub,'증빙 자료를 찾을 수 없습니다.',404);const m=getMatch(state,sub.matchId);ensure(actor.isAdmin||isParticipant(m,actor),'해당 경기 참가자와 운영진만 증빙을 볼 수 있습니다.',403);
        const item=await redis(['GET',key(`evidence:${query.evidence}`)]);ensure(item,'증빙 보관 기간이 만료되었습니다.',404);const evidence=JSON.parse(item);return res.status(200).json({image:evidence.image});
      }
      phase='storage';let state=initialState();let storageError='',storageCode='';
      if(configured())try{state=(await readState()).state;}catch(error){if(error.status!==503)throw error;storageError=error.message;storageCode=error.code||'STORAGE_UNAVAILABLE';}
      phase='projection';return res.status(200).json({state:publicState(state,actor),actor,storageReady:configured()&&!storageError,storageError,storageCode,stateUnavailable:Boolean(storageError),retryAfter:storageError?300:4,webhookReady:!!process.env.KOV_DISCORD_WEBHOOK_URL});
    }
    ensure(actor,'Discord 로그인이 필요합니다.',401);ensure(configured(),'대회 저장소가 연결되지 않았습니다.',503);
    if(req.headers.origin)ensure(new URL(req.headers.origin).host===req.headers.host,'허용되지 않은 출처입니다.',403);
    const count=await redis(['EVAL',"local n=redis.call('INCR',KEYS[1]);if n==1 then redis.call('EXPIRE',KEYS[1],60) end;return n",1,key(`limit:${actor.id}`)]);ensure(Number(count)<=90,'요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',429);
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body;ensure(body&&typeof body.type==='string','잘못된 요청입니다.');
    if(body.type==='sendNotification')return res.status(200).json(await sendNotice(body.payload?.id,actor));
    if(body.type==='savePartner'&&body.payload?.logoImage){
      ensure(actor.isAdmin,'운영진만 로고를 업로드할 수 있습니다.',403);
      const image=validEvidence(body.payload.logoImage);const {state}=await readState();
      applyCommand(state,body,actor);
      ensure(process.env.KOV_REPORTS_STORE_ID,'이미지 저장소가 연결되지 않았습니다.',503);
      const logoId=randomUUID();await put('partners/logos/'+logoId+'.json',JSON.stringify({image}),{storeId:process.env.KOV_REPORTS_STORE_ID,access:'private',addRandomSuffix:false,contentType:'application/json'});
      body.payload.logoUrl='/api/kov?partnerLogo='+logoId;delete body.payload.logoImage;
    }
    let evidenceId=null;
    if(body.type==='submitResult'){
      ensure(actor.isAdmin,'운영진만 선수·팀 기록을 작성할 수 있습니다.',403);const {state}=await readState();getMatch(state,body.payload?.matchId);
      const image=validEvidence(body.payload.image);evidenceId=randomUUID();body.payload.evidenceId=evidenceId;delete body.payload.image;
      await redis(['SET',key(`evidence:${evidenceId}`),JSON.stringify({owner:actor.id,matchId:m.id,image}),'EX',365*86400]);
    }
    try{
      const result=await mutate(async s=>applyCommand(s,body,actor,{id:p=>`${p}-${randomUUID()}`,now:Date.now()}));
      return res.status(200).json({state:publicState(result.state,actor),output:result.output,actor,storageReady:true});
    }catch(error){if(evidenceId)await redis(['DEL',key(`evidence:${evidenceId}`)]).catch(()=>{});throw error;}
  }catch(error){
    const status=error.status||500;
    if(status===500)console.error('KOV request failed:',error.name,'location:',String(error.stack||'').split('\n').slice(1,4).join('\n'));
    return res.status(status).json({error:status===500?'처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.':error.message,reference:status===500?`KOV_${phase}`:undefined});
  }
}

