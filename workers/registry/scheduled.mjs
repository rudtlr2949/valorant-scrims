import {createRemoteJWKSet,jwtVerify} from 'jose';
import {randomUUID} from 'node:crypto';
import {registryRedis} from './core.mjs';
import {registryNamespace} from './config.mjs';
import {DiscordRegistryClient} from './live.mjs';
import {ManagedRegistry,premierManagementChannel} from './managed.mjs';
import {directoryProjection} from './offline.mjs';
import {saveSnapshot} from './snapshot.mjs';
const audience='https://valorant-scrims.vercel.app/registry-sync';
const keys=createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
export function validateClaims(p){
 if(p.repository_id!=='1160777692'||p.repository!=='rudtlr2949/valorant-scrims'||p.ref!=='refs/heads/main'||p.workflow_ref!=='rudtlr2949/valorant-scrims/.github/workflows/registry-sync.yml@refs/heads/main'||!['schedule','workflow_dispatch'].includes(p.event_name))throw Object.assign(Error('허용되지 않은 예약 작업입니다.'),{status:403});
}
export const koreaSlot=now=>new Date(now+9*3600000).toISOString().slice(0,13);
export async function scheduledSync(req,res){
 const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
 let claims;try{claims=(await jwtVerify(token,keys,{issuer:'https://token.actions.githubusercontent.com',audience,algorithms:['RS256'],maxTokenAge:'10m'})).payload;}catch{throw Object.assign(Error('예약 작업 인증이 필요합니다.'),{status:401});}validateClaims(claims);
 if(req.body?.probe===true)return res.status(200).json({ready:true,mode:'scheduled',startAt:'2027-01-01T00:00:00+09:00'});
 const started=Date.now(),prefix=registryNamespace(process.env.KOV_REGISTRY_BOT_TOKEN?.trim()||''),slot=koreaSlot(started),runKey=prefix+':scheduled:run:'+slot,lease=prefix+':worker',owner=randomUUID();
 if(!await registryRedis(['SET',lease,owner,'NX','EX',300]))return res.status(409).json({error:'다른 동기화 작업이 실행 중입니다.'});
 let run;const stats={redisCommands:0,redisBytes:0,discordRequests:0,discordBytes:0};
 const redis=async c=>{const r=await registryRedis(c);stats.redisCommands++;stats.redisBytes+=Buffer.byteLength(JSON.stringify(c))+Buffer.byteLength(JSON.stringify(r)||'');return r;};
 try{
  run=JSON.parse(await redis(['GET',runKey])||'null');if(run?.status==='complete')return res.status(200).json({done:true,slot,alreadyComplete:true});
  if(!run){const lastFull=await redis(['GET',prefix+':scheduled:last-full']);const previousStatus=JSON.parse(await redis(['GET',prefix+':scheduled:status'])||'null');run={slot,startedAt:started,lastSuccessAt:previousStatus?.lastSuccessAt||null,full:slot.endsWith('T00')||lastFull!==slot.slice(0,10),status:'running',batches:0,metrics:{wallMs:0,redisCommands:0,redisBytes:0,discordRequests:0,discordBytes:0}};}
  await redis(['SET',runKey,JSON.stringify(run),'EX',70*86400]);
  const client=new DiscordRegistryClient(process.env.KOV_REGISTRY_BOT_TOKEN?.trim(),{fetcher:async(url,options)=>{stats.discordRequests++;const response=await fetch(url,options);stats.discordBytes+=(await response.clone().arrayBuffer()).byteLength;return response;}});
  const collector=new ManagedRegistry(client,redis,prefix);
  if(!run.full||run.batches>0){const previous=JSON.parse(await redis(['GET',prefix+':managed:premier'])||'null');const latest=await client.request('/channels/'+premierManagementChannel+'/messages?limit=1');const marker=latest[0]?.id||'';const saved=await redis(['GET',prefix+':scheduled:premier-marker']);if(previous&&saved===marker){collector.premier=previous;collector.premierDirty=false;}else run.premierMarker=marker;}
  const result=await collector.sync({full:run.full,refreshInventory:true,refreshBefore:run.startedAt,maxReads:40});
  if(run.premierMarker)await redis(['SET',prefix+':scheduled:premier-marker',run.premierMarker]);
  if(!result.incomplete){await saveSnapshot(directoryProjection(result,collector.premier));run.status='complete';run.completedAt=Date.now();if(run.full)await redis(['SET',prefix+':scheduled:last-full',slot.slice(0,10)]);}
  run.batches++;stats.wallMs=Date.now()-started;for(const [key,value] of Object.entries(stats))run.metrics[key]=(run.metrics[key]||0)+value;
  run.rssMB=Math.round(process.memoryUsage().rss/1048576);await redis(['SET',runKey,JSON.stringify(run),'EX',70*86400]);
  await redis(['HSET',prefix+':scheduled:month:'+slot.slice(0,7),slot,JSON.stringify(run)]);
  await redis(['EXPIRE',prefix+':scheduled:month:'+slot.slice(0,7),370*86400]);
  await redis(['SET',prefix+':scheduled:status',JSON.stringify({mode:'scheduled',lastSuccessAt:run.completedAt||run.lastSuccessAt||null,slot,status:run.status,full:run.full})]);
  await registryRedis.flush(true);return res.status(200).json({done:run.status==='complete',slot,full:run.full,batches:run.batches,metrics:run.metrics});
 }catch(error){if(run){run.status='failed';run.failedAt=Date.now();run.metrics.wallMs+=Date.now()-started;for(const [key,value] of Object.entries(stats))run.metrics[key]=(run.metrics[key]||0)+value;await registryRedis(['HSET',prefix+':scheduled:month:'+slot.slice(0,7),slot,JSON.stringify(run)]).catch(()=>{});}throw error;
 }finally{await registryRedis(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end;return 0",1,lease,owner]).catch(()=>{});}
}
