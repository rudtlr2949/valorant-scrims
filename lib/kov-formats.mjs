export const TOURNAMENT_FORMATS = {
 legacy: {name:'기존 방식 · 스위스 3승 → 4강',swissWins:3,swissLosses:3,playoffSize:4,reset:true},
 ascend: {name:'Ascend FINAL · 스위스 2승 → 직행 포함 8강',swissWins:2,swissLosses:2,playoffSize:8,reset:false},
};
export const formatOf=t=>TOURNAMENT_FORMATS[t.format||'legacy']||TOURNAMENT_FORMATS.legacy;
export function playoffLayout(size=4,reset=true){
 const edges=size===8?[
 ['U5','upper',[['U1','winner'],['U2','winner']]],['U6','upper',[['U3','winner'],['U4','winner']]],
 ['L1','lower',[['U1','loser'],['U3','loser']]],['L2','lower',[['U2','loser'],['U4','loser']]],
 ['U7','upper',[['U5','winner'],['U6','winner']]],
 ['L3','lower',[['U5','loser'],['L1','winner']]],['L4','lower',[['U6','loser'],['L2','winner']]],
 ['L5','lower',[['L3','winner'],['L4','winner']]],['L6','lower',[['U7','loser'],['L5','winner']]],
 ['G1','grand',[['U7','winner'],['L6','winner']]],
 ]:[['U3','upper',[['U1','winner'],['U2','winner']]],['L1','lower',[['U1','loser'],['U2','loser']]],['L2','lower',[['L1','winner'],['U3','loser']]],['G1','grand',[['U3','winner'],['L2','winner']]]];
 if(reset)edges.push(['G2','grand',[['G1','loser'],['G1','winner']]]);
 return edges;
}
export const playoffColumns=t=>formatOf(t).playoffSize===8?
 [['승자조 1라운드',['U1','U2','U3','U4']],['승자조 2라운드',['U5','U6']],['승자조 결승',['U7']],['패자조 1라운드',['L1','L2']],['패자조 2라운드',['L3','L4']],['패자조 준결승·결승',['L5','L6']],['최종 결승',['G1']]]:
 [['승자조',['U1','U2','U3']],['패자조',['L1','L2']],['최종 결승',['G1','G2']]];
