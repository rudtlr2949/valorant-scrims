// Durable, administrator-only arrival history. The first complete snapshot is a baseline.
export function projectAdditions(previous, teams, now) {
  const rows=teams.map(t=>({...t,_key:t.registryType==='premier'?'premier:'+t.act+':'+(t.discordRoster?.[0]?.id||t.name):t.url?.match(/discord\.com\/channels\/\d+\/(\d+)/)?.[1]||String(t.name).normalize('NFKC').toLowerCase()}));
  const counts=new Map();for(const t of rows)counts.set(t._key,(counts.get(t._key)||0)+1);
  const entries=rows.map(t=>({key:counts.get(t._key)>1?t._key+':'+t.name.normalize('NFKC').toLowerCase():t._key,name:t.name,category:t.registryType==='premier'?'PREMIER':t.category||t.kind||'TEAM',captain:t.captain||'',url:t.url||'',members:t.discordRoster?.length||t.members?.length||0}));
  const known=new Set(previous?.active||[]);
  const added=previous?entries.filter(t=>!known.has(t.key)).map(t=>({...t,id:t.key+':'+now,detectedAt:now})):[];
  return {baselineAt:previous?.baselineAt||now,active:entries.map(t=>t.key).sort(),items:[...added,...(previous?.items||[])].slice(0,300)};
}
export async function recordAdditions(redis,prefix,scope,teams,now=Date.now()) {
  const key=prefix+':arrivals:'+scope;
  for(let i=0;i<4;i++){
    const raw=await redis(['GET',key]);const previous=raw?JSON.parse(raw):null;
    const next=projectAdditions(previous,teams,now),json=JSON.stringify(next);
    if(raw===json)return next;
    const saved=await redis(['EVAL',"local v=redis.call('GET',KEYS[1]);if (v or '')~=ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2]);return 1",1,key,raw||'',json]);
    if(Number(saved)===1)return next;
  }
  throw new Error('신규 등록 내역이 갱신 중입니다. 다시 조회해 주세요.');
}
