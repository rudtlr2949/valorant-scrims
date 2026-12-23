// GitHub provides a short-lived OIDC token; no Discord or Redis secrets leave Vercel.
const now=new Date(Date.now()+9*3600000),hour=now.getUTCHours(),month=now.toISOString().slice(0,7);
const probe=process.env.KOV_PROBE==='true';
if(!probe&&(now.toISOString()<'2027-01-01T00:00:00.000Z'||month!=='2027-01'&&hour!==0)){console.log('Outside scheduled collection window');process.exit(0);}
const start=Date.now();
for(let batch=0;batch<70;batch++){
 const oidc=await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL+'&audience='+encodeURIComponent('https://valorant-scrims.vercel.app/registry-sync'),{headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
 if(!oidc.ok)throw Error('OIDC token request failed');const {value}=await oidc.json();
 const response=await fetch('https://valorant-scrims.vercel.app/api/kov?view=registry-sync',{method:'POST',headers:{Authorization:'Bearer '+value,'Content-Type':'application/json'},body:JSON.stringify({probe}),signal:AbortSignal.timeout(295000)});
 const data=await response.json();if(!response.ok)throw Error('Registry batch failed: HTTP '+response.status+' '+data.error);
 console.log(JSON.stringify(data));if(probe&&data.ready)process.exit(0);if(data.done){console.log('Runner wall seconds: '+Math.round((Date.now()-start)/1000));process.exit(0);}
}
throw Error('Batch limit reached; retained previous published directory');
