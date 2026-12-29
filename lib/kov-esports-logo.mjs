export default async function esportsLogo(req,res){
 if(req.method!=='GET')return res.status(405).end();const path=String(req.query?.path||new URL(req.url,'https://localhost').searchParams.get('path')||'');
 if(!/^\/img\/[a-zA-Z0-9_-]+\.(?:png|webp|jpe?g)$/i.test(path))return res.status(400).end();
 try{const r=await fetch('https://owcdn.net'+path,{redirect:'error',signal:AbortSignal.timeout(8000)});const type=r.headers.get('content-type')||'';if(!r.ok||!/^image\/(?:png|webp|jpeg)/i.test(type))return res.status(404).end();const data=Buffer.from(await r.arrayBuffer());if(data.length>1048576)return res.status(413).end();res.setHeader('Content-Type',type);res.setHeader('Cache-Control','public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400');return res.status(200).send(data);}catch{return res.status(502).end();}}

