/** The link spells with which a summoner strengthens their own eidolon. Each is one
 * condition on that eidolon; the sentences it was read from are pinned here. */
const clean=html=>html.replace(/@UUID\[[^\]]*?\.([^.\]]+)\](\{[^}]*\})?/g,'$1').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const LINKS=[
 {spell:'Boost Eidolon',name:'Boosted',duration:{value:1,unit:'round'},value:()=>1,says:["gains a +2 status bonus to damage rolls with their unarmed attacks","the status bonus increases to 2 per weapon damage die, to a maximum of +8 with four weapon damage dice"]},
 {spell:'Reinforce Eidolon',name:'Reinforced',duration:{value:1,unit:'round'},value:rank=>Math.max(1,Math.floor(rank/2)),says:["gains a +1 status bonus to AC and saving throws, plus resistance","equal to half the spell's rank (minimum 1)"]},
 {spell:'Unfetter Eidolon',name:'Unfettered',duration:{value:10,unit:'round'},value:()=>1,says:['your eidolon can travel an unlimited distance away from you and gains a +1 status bonus to saving throws and DCs against any effect that would make them grappled, immobilized, or Restrained']},
];
export function eidolonLinkRows(sources,hash,requireThat,checkProgram){
 const byName=new Map([...sources.values()].filter(s=>s.type==='spell').map(s=>[s.name,s]));
 // Link spells are focus spells, the cantrips among them included.
 return LINKS.map(({spell,name,duration,value,says})=>{
  const s=byName.get(spell),sys=s?.system,traits=sys?.traits.value??[],range=sys?.range.value,cantrip=traits.includes('cantrip'),baseRank=cantrip?0:sys?.level.value;
  requireThat(s?.publication.remaster&&traits.includes('summoner')&&sys.traits.traditions.length===0&&sys.target.value==='your eidolon'&&!sys.duration.sustained&&[duration.value+' round','1 minute'].includes(sys.duration.value),'No link spell '+spell);
  const text=clean(sys.description.value);
  requireThat(says.every(t=>text.includes(t)),'Uncorroborated link spell '+spell);
  const profiles=Object.fromEntries(Array.from({length:11-Math.max(1,baseRank)},(_,i)=>i+Math.max(1,baseRank)).map(rank=>[String(rank),[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:'+name.toLowerCase(),name,value:value(rank),duration}}]]));
  for(const [rank,steps] of Object.entries(profiles))checkProgram(steps,s.id,rank);
  return {sourceId:s.id,sourceFingerprint:hash(s),name:spell,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number.parseInt(range),rangeText:range,cantrip,focus:true,traits,traditions:[],target:'ally',targetText:sys.target.value,profiles,linkedRecipient:'eidolon',directCondition:true};
 });
}
