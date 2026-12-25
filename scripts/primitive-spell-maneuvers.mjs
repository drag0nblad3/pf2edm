/** Spells that make a maneuver with a spell attack roll against the maneuver's
 * save DC. The maneuver's own rules come from its published action. */
const clean=html=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\]/g,'$1').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
export const DIRECTIONS=[['north','North',[0,-1]],['northeast','Northeast',[1,-1]],['east','East',[1,0]],['southeast','Southeast',[1,1]],['south','South',[0,1]],['southwest','Southwest',[-1,1]],['west','West',[-1,0]],['northwest','Northwest',[-1,-1]]];
const push=(feet,vector)=>({primitive:'movement.forced',input:{recipient:'recipient',direction:'away',feet,...(vector?{vector}:{})}});
const left=(maneuver,degree)=>({primitive:'maneuver.outcome',input:{recipient:'recipient',maneuver,degree}});
const fall={primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:'1d6',type:'bludgeoning'}],multiplier:1,rounding:'whole-roll'}};
export function maneuver(kind,vector){
 const branches={
  trip:{criticalFailure:[left(kind,'criticalFailure')],failure:[],success:[left(kind,'success')],criticalSuccess:[left(kind,'criticalSuccess'),fall]},
  disarm:{criticalFailure:[left(kind,'criticalFailure')],failure:[],success:[left(kind,'success')],criticalSuccess:[left(kind,'criticalSuccess')]},
  shove:{criticalFailure:[left(kind,'criticalFailure')],failure:[],success:[push(5,vector)],criticalSuccess:[push(10,vector)]},
  reposition:{criticalFailure:[],failure:[],success:[push(5,vector)],criticalSuccess:[push(10,vector)]}}[kind];
 return [{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',defense:kind}},{primitive:'composition.branch',input:{on:'attack-degree',branches}}];
}
export function maneuverRows(sources,hash,requireThat,checkProgram){
 const s=[...sources.values()].find(x=>x.type==='spell'&&x.name==='Telekinetic Maneuver'),sys=s?.system,traits=sys?.traits.value??[];
 requireThat(s?.publication.remaster&&traits.includes('attack')&&sys.time.value==='2'&&sys.target.value==='1 creature'&&clean(sys.description.value).includes('You can attempt to Disarm, Shove, Reposition, or Trip the target using a spell attack roll instead of an Athletics check.'),'Uncorroborated spell maneuver');
 const choices=[['disarm','Disarm',maneuver('disarm')],['shove','Shove',maneuver('shove')],['trip','Trip',maneuver('trip')],...DIRECTIONS.map(([key,label,vector])=>['reposition-'+key,'Reposition '+label.toLowerCase(),maneuver('reposition',vector)])];
 const baseRank=sys.level.value,rangeFt=Number.parseInt(sys.range.value);
 for(const [,,steps] of choices)checkProgram(steps,s.id,baseRank);
 return [{sourceId:s.id,sourceFingerprint:hash(s),name:s.name,publication:s.publication.title,baseRank,cost:2,rangeFt,cantrip:false,focus:false,traits,traditions:sys.traits.traditions,target:'enemy',targetText:sys.target.value,
  castChoice:{alternatives:choices.map(([key,sourceLabel])=>({key,sourceLabel}))},variantRanges:Object.fromEntries(choices.map(([key])=>[key,rangeFt])),
  profiles:Object.fromEntries(Array.from({length:11-baseRank},(_,i)=>[String(baseRank+i),{alternatives:Object.fromEntries(choices.map(([key,,steps])=>[key,steps]))}]))}];
}
