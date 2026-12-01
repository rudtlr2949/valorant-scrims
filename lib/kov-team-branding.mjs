export function teamAbbreviation(team={}){
 team=team||{};
 const name=String(team.name||'').trim();
 const words=name.split(/\s+/).filter(Boolean);
 const value=team.tag||team.abbreviation||(words.length>1?words.map(w=>Array.from(w)[0]).join(''):Array.from(name).slice(0,3).join(''))||'?';
 return Array.from(String(value)).slice(0,4).join('').toUpperCase();
}
// Images are displayed only when a logo was explicitly saved in the team record.
export function teamLogoUrl(team){
 try{const url=new URL(team?.logoUrl);return url.protocol==='https:'?url.href:'';}catch{return '';}
}
