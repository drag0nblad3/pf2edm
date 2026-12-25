/** Spells whose caster chooses how many rays to fire by how many actions they spend.
 * Each ray is its own spell attack against its own target, and the multiple attack
 * penalty rises only after the last of them. The sentences are pinned here. */
const clean=html=>html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const RAYS=[
 {spell:'Blazing Bolt',type:'fire',casts:[[1,rank=>rank+'d6'],[2,rank=>2*rank+'d6'],[3,rank=>2*rank+'d6']],says:['Make a spell attack roll against a single creature. On a hit, the target takes 2d6 fire damage, and on a critical hit, the target takes double damage',
  'For each additional action you use when Casting the Spell, you can fire an additional ray at a different target, to a maximum of three rays targeting three different targets for 3 actions',"you don't increase your multiple attack penalty until after you make all the spell attack rolls",
  'If you spend 2 or more actions Casting the Spell, the damage increases to 4d6 fire damage on a hit','The damage to each target increases by 1d6 for the 1-action version, or by 2d6 for the 2-action and 3-action versions']},
];
const attack=(formula,type)=>{
 const damage=multiplier=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll'}}];
 return [{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},
  {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:damage(1),criticalSuccess:damage(2)}}}];
};
export function rayRows(sources,hash,requireThat,checkProgram){
 const byName=new Map([...sources.values()].filter(s=>s.type==='spell').map(s=>[s.name,s]));
 return RAYS.map(({spell,type,casts,says})=>{
  const s=byName.get(spell),sys=s?.system,traits=sys?.traits.value??[],text=clean(sys?.description.value??'');
  requireThat(s?.publication.remaster&&sys.time.value==='1 to 3'&&traits.includes('attack')&&!sys.defense?.save&&says.every(t=>text.includes(t)),'Uncorroborated rays '+spell);
  const baseRank=sys.level.value,common={rangeFt:Number.parseInt(sys.range.value),traits,target:'enemy',targetText:sys.target.value};
  const actionCasts=casts.map(([cost,formula])=>({cost,...common,...(cost>1?{sharedTargets:cost}:{}),profiles:Object.fromEntries(Array.from({length:11-baseRank},(_,i)=>i+baseRank).map(rank=>[String(rank),attack(formula(rank),type)]))}));
  for(const cast of actionCasts)for(const [rank,steps] of Object.entries(cast.profiles))checkProgram(steps,s.id,rank);
  return {sourceId:s.id,sourceFingerprint:hash(s),name:spell,publication:s.publication.title,baseRank,cantrip:false,focus:false,traditions:sys.traits.traditions,...actionCasts[0],actionCasts};
 });
}
