import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseOfficialSchedule,officialLogoUrl} from '../lib/kov-official-schedule.mjs';
import handler from '../lib/kov-official-schedule-api.mjs';
const event={__typename:'EventMatch',id:'1',startTime:'2026-12-04T23:00:00Z',state:'unstarted',league:{name:'Pacific',slug:'pacific'},tournament:{name:'VCT'},matchTeams:[{name:'A "Team" {one}',code:'A'},{name:'B',code:'B'}],match:{strategy:{count:3}}};
test('official page parsing preserves dates and escaped nested names, deduplicating hydration copies',()=>{
 const html=JSON.stringify(event)+JSON.stringify({...event,id:'2',startTime:'2026-12-04T10:00:00Z'})+JSON.stringify(event);
 const rows=parseOfficialSchedule(html);assert.equal(rows.length,2);assert.equal(rows[0].id,'2');assert.equal(rows[1].teams[0].name,event.matchTeams[0].name);assert.equal(rows[1].bestOf,3);
 assert.equal(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(rows[1].startTime)),'2026-12-05');
 assert.deepEqual(parseOfficialSchedule('<html>unavailable</html>'),[]);
});
test('official team and event logos retain safe URLs and fall back to league branding',()=>{
 const row=parseOfficialSchedule(JSON.stringify({...event,league:{...event.league,image:'http://static.lolesports.com/leagues/vct.png'},matchTeams:[{name:'A',code:'A',image:'http://static.lolesports.com/teams/a.png',lightImage:'https://static.lolesports.com/teams/a-white.png'}]}))[0];
 assert.equal(row.logoUrl,'https://static.lolesports.com/leagues/vct.png');
 assert.equal(row.teams[0].logoUrl,'https://static.lolesports.com/teams/a-white.png');
 assert.equal(officialLogoUrl('javascript:alert(1)'),'');assert.equal(officialLogoUrl('http://untrusted.example/logo.png'),'');
});
test('schedule API caches official data and returns explicit failure for missing upstream data',async()=>{
 const previous=globalThis.fetch;let status,body,headers={};
 const res={setHeader(k,v){headers[k]=v;},status(v){status=v;return this;},json(v){body=v;return this;}};
 try{
  globalThis.fetch=async()=>({ok:true,text:async()=>JSON.stringify(event)});
  await handler({method:'GET'},res);assert.equal(status,200);assert.equal(body.matches.length,1);assert.match(headers['Cache-Control'],/s-maxage=900/);
  globalThis.fetch=async()=>({ok:true,text:async()=>'<html></html>'});
  await handler({method:'GET'},res);assert.equal(status,503);assert.ok(body.error);
  await handler({method:'POST'},res);assert.equal(status,405);
 }finally{globalThis.fetch=previous;}
});
