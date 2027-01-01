import type {DegreeOfSuccess,SaveKey,SpellSaveOutcome,SpellSaveOutcomeCondition} from '../../../types/pf2e';

/** Reads "a creature hit by this Strike saves or gains these conditions" from a
 * published passive. Every sentence must be understood: anything else in the
 * text (immunity, cumulative values, healing, removal) leaves it unread. */
export interface ParsedStrikeSaveRider {
 save:SaveKey;dc:number;outcomes:Record<DegreeOfSuccess,SpellSaveOutcome>;
 /** What must happen first. Omitted means any hit. */
 on?:'damage'|'critical';
 living?:true;
 immunitySeconds?:number;
 immunityOn?:'any'|'success';
 increaseExisting?:{condition:'Sickened'|'Stupefied';maximum:number};
 criticalHitValue?:{condition:'Stupefied'|'Clumsy'|'Enfeebled';value:number};
 /** Instead of the outcomes: a failure adds 1 to the condition, which loses 1 a day. */
 failurePenalty?:{condition:'Clumsy'|'Enfeebled'|'Stupefied'|'Drained';maximum:number};
 /** Damage from the named Strike starts the condition. Once it holds, damage from
  * any Strike that lists the rider asks for the save again, and a failure adds 1. */
 growth?:{condition:'Clumsy'|'Enfeebled'|'Stupefied'|'Drained';strike:string;maximum:number};
}
const check=/@Check\[(fortitude|reflex|will)\|dc:(\d+)(?:\|options:[a-z:,-]+)?\]/g;
type Conditions=SpellSaveOutcomeCondition[];
const title=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();
/** "sickened 2 plus Clumsy 1 and Enfeebled 1 for 1 minute": a duration covers
 * its own "plus" group. */
function conditions(raw:string):Conditions|undefined{
 const result:Conditions=[];
 for(const group of raw.trim().split(/ plus /)){
  const g=/^(.+?)(?: for (1 round|(\d+) minutes?|1 hour))?$/.exec(group);
  if(!g)return;
  const rounds=g[2]===undefined?undefined:g[2]==='1 hour'?600:g[3]===undefined?1:Number(g[3])*10;
  for(const item of g[1].split(/,? and |, /)){
   const c=/^([A-Za-z][a-z]+(?:-[A-Z][a-z]+)?)(?: (\d+))?$/.exec(item.trim());
   if(!c)return;
   result.push({name:title(c[1]) as SpellSaveOutcomeCondition['name'],...(c[2]?{value:Number(c[2])}:{}),
    ...(rounds===undefined?{}:{durationRounds:rounds,expiresOn:'caster' as const,expiresAt:'start' as const})});
  }
 }
 return new Set(result.map(c=>c.name)).size===result.length?result:undefined;
}
const outcome=(list:Conditions):SpellSaveOutcome=>({damageMultiplier:0,conditions:list});
const unaffected=/^(?:(?:The|A) (?:creature|target) is )?[Uu]naffected$/;
const branch=(raw:string)=>{
 const text=raw.trim().replace(/\.$/,'');
 return unaffected.test(text)?[]:conditions(text.replace(/^The (?:creature|target) (?:is|becomes) /,''));
};
/** Color before the rule may not carry a number, a link or a rules verb. */
const color=/[\d@[\]]|\b(?:must|can|can't|cannot|bonus|penalty|damage|immune|Strikes?|saves?)\b/;
export function parseStrikeSaveRider(source:string):ParsedStrikeSaveRider|undefined{
 const text=source.replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.([A-Za-z-]+)\]/g,'$1').replace(/\s+/g,' ').trim();
 const growing=/^A (living )?creature that (takes damage from|is hit by) an? [a-z' -]+ must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or become (?:\w+)?\{?(Clumsy|Enfeebled|Stupefied|Drained) 1\}?\. Each time a target fails an additional save against this ability, the condition value increases by 1 \(to a maximum of \5 (\d)\)\. This condition value decreases by 1 every 24 hours\.$/.exec(text);
 if(growing)return {save:growing[3] as SaveKey,dc:Number(growing[4]),...(growing[2]==='takes damage from'?{on:'damage' as const}:{}),...(growing[1]?{living:true as const}:{}),outcomes:undefined as never,failurePenalty:{condition:growing[5] as 'Clumsy',maximum:Number(growing[6])}};
 const deepening=/^When (?:the|a) ([a-z' -]+) damages a living creature with (?:its|a) ([a-z' -]+) Strike, the creature must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)(?:\|options:[a-z:,-]+)?\] save or become (Clumsy|Enfeebled|Stupefied|Drained) (\d)\. Further damage dealt by the \1 increases the (?:[a-z]+ )?condition value by 1 on a failed save, to a maximum of (\w+) (\d)\.$/.exec(text);
 if(deepening&&title(deepening[7])===deepening[5]&&Number(deepening[8])>Number(deepening[6])){
  const condition=deepening[5] as 'Drained',start=outcome([{name:condition,value:Number(deepening[6])}]);
  return {save:deepening[3] as SaveKey,dc:Number(deepening[4]),on:'damage',living:true,outcomes:{criticalSuccess:outcome([]),success:outcome([]),failure:start,criticalFailure:start},
   growth:{condition,strike:deepening[2],maximum:Number(deepening[8])}};
 }
 // A curse that holds for good: it lasts through the fight. What it does to
 // somebody at 0 Hit Points, and the sun that lifts it, are left out.
 const cursed=/^(.*?)Each time a creature is damaged by the ([a-z' -]+)'s ([a-z' -]+) Strike, it must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or become permanently ([A-Z][a-z]+ \d) \(([A-Z][a-z]+ \d) on a critical failure\)[^.\d@]*\. If a creature is reduced to 0 Hit Points from the \2's \3 Strike and fails the saving throw against [a-z ]+, it's petrified\. A creature that spends 8 hours in direct sunlight can attempt a new saving throw to remove the effects of [a-z ]+, even if it has been petrified\.$/.exec(text);
 if(cursed&&!color.test(cursed[1])){
  const f=conditions(cursed[6]),cf=conditions(cursed[7]);
  return f&&cf&&f[0].name===cf[0].name?{save:cursed[4] as SaveKey,dc:Number(cursed[5]),on:'damage',outcomes:{criticalSuccess:outcome([]),success:outcome([]),failure:outcome(f),criticalFailure:outcome(cf)}}:undefined;
 }
 // Fully specified ranged hit and four degrees, including source-scoped immunity.
 const blast=/^When an? [a-z' -]+ hits with (?:its|their) [a-z' -]+ Strike, the [a-z' -]+ explodes loudly\. The target must attempt a (@Check\[(?:fortitude|reflex|will)\|dc:\d+\] save\. Critical Success) The target is unaffected and temporarily immune for (\d+) hours?\. (Success .+)$/.exec(text);
 if(blast){
  const parsed=parseStrikeSaveRider('A creature hit by a Strike must attempt a '+blast[1]+' The target is unaffected. '+blast[3]);
  if(parsed)return {...parsed,immunitySeconds:Number(blast[2])*3600};
 }
 // Some riders impose immunity after any attempted save, rather than a
 // critical success. Only a completely parsed outcome can acquire it.
 const immune=/^(A creature hit by [a-z' -]+) is overwhelmed with [a-z' -]+ and must succeed at a (.+?) After attempting this save, the creature is temporarily immune to [a-z' -]+ for (\d+) hours?\.$/.exec(text);
 if(immune){
  const parsed=parseStrikeSaveRider(immune[1]+' must succeed at a '+immune[2]);
  if(parsed)return {...parsed,immunitySeconds:Number(immune[3])*3600,immunityOn:'any'};
 }
 // Save negates a condition whose severity is determined by the hit degree.
 const hitSeverity=/^A creature hit by [a-z' -]+ Strike is (Stupefied|Clumsy|Enfeebled) (\d) for 1 round \(\1 (\d) on a critical hit\)\. A successful @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save negates this effect and grants temporary immunity to [a-z' -]+ for (\d+) minutes?\.$/.exec(text);
 if(hitSeverity){
  const f=conditions(hitSeverity[1]+' '+hitSeverity[2]+' for 1 round')!;
  return {save:hitSeverity[4] as SaveKey,dc:Number(hitSeverity[5]),outcomes:{criticalSuccess:outcome([]),success:outcome([]),failure:outcome(f),criticalFailure:outcome(f)},immunityOn:'success',immunitySeconds:Number(hitSeverity[6])*60,criticalHitValue:{condition:hitSeverity[1] as 'Stupefied',value:Number(hitSeverity[3])}};
 }
 // An existing effective condition (not necessarily from this attacker)
 // increases by one on a failed save, bounded at the printed maximum.
 const cumulative=/^A (living )?creature struck by [a-z' -]+ must attempt a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save\. On a failure, the creature becomes (Sickened|Stupefied) 1\. If the creature is already (sickened|stupefied), the condition value increases by 1, to a maximum of (sickened|stupefied) (\d)\. Once a creature succeeds at its saving throw, it is temporarily immune for (\d+) hours?\.$/.exec(text);
 if(cumulative&&title(cumulative[5])===cumulative[4]&&cumulative[5]===cumulative[6]){
  const f=outcome([{name:cumulative[4] as 'Sickened',value:1}]);
  return {save:cumulative[2] as SaveKey,dc:Number(cumulative[3]),...(cumulative[1]?{living:true as const}:{}),outcomes:{criticalSuccess:outcome([]),success:outcome([]),failure:f,criticalFailure:f},increaseExisting:{condition:cumulative[4] as 'Sickened',maximum:Number(cumulative[7])},immunityOn:'success',immunitySeconds:Number(cumulative[8])*3600};
 }
 const growingTable=/^The [a-z' -]+ is [a-z-]+\. A creature struck must attempt a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save\. Critical Success The creature is unaffected\. Success The creature becomes (Stupefied|Sickened) 1 for (\d+) minutes?\. Failure The creature becomes (stupefied|sickened) 1\. If it's already \5, its \5 value increases by 1 instead \(to a maximum of \3 (\d)\)\. Critical Failure As failure, plus the creature is ([A-Za-z]+) for (\d+) minutes?\.$/.exec(text);
 if(growingTable&&title(growingTable[5])===growingTable[3]){
  const condition=growingTable[3] as 'Stupefied',f=[{name:condition,value:1}],s=conditions(condition+' 1 for '+growingTable[4]+' minute')!,extra=conditions(growingTable[7]+' for '+growingTable[8]+' minute')!;
  return {save:growingTable[1] as SaveKey,dc:Number(growingTable[2]),outcomes:{criticalSuccess:outcome([]),success:outcome(s),failure:outcome(f),criticalFailure:outcome([...f,...extra])},increaseExisting:{condition,maximum:Number(growingTable[6])}};
 }
 const checks=[...text.matchAll(check)];
 if(checks.length!==1)return;
 const [found]=checks,at=found.index!;
 let lead=text.slice(0,at),rest=text.slice(at+found[0].length);
 const start=lead.search(/(?:^|\. )(?:A (?:living )?creature (?:that is )?(?:critically )?(?:hit|struck|damaged) by|When an? )/);
 if(start<0)return;
 const flavor=lead.slice(0,start?start+1:0);
 if(color.test(flavor))return;
 lead=lead.slice(start?start+2:0);
 const passive=/^A (living )?creature (?:that is )?(critically )?(hit|struck|damaged) by (?!.*\b(?:that|while|if|or that|also)\b)[A-Za-z' -]+ must (?:attempt|succeed at) a $/.exec(lead);
 const active=/^When an? [a-z' -]+ (hits|damages a (living )?creature) with an? [a-z' -]+ Strike, the (?:target|creature) must (?:attempt|succeed at) a $/.exec(lead);
 if(!passive&&!active)return;
 const on=passive?passive[2]?'critical' as const:passive[3]==='damaged'?'damage' as const:undefined:active![1]==='hits'?undefined:'damage' as const;
 const living=!!(passive?passive[1]:active![2]);
 const base={save:found[1] as SaveKey,dc:Number(found[2]),...(on?{on}:{}),...(living?{living:true as const}:{})};
 const four=(s:Conditions,f:Conditions,cf:Conditions,cs:Conditions=[])=>({...base,outcomes:{criticalSuccess:outcome(cs),success:outcome(s),failure:outcome(f),criticalFailure:outcome(cf)}});
 // Four printed degrees.
 const table=/^ save(?: as [A-Za-z ,'-]+)?\. Critical Success (.+?) Success (.+?) Failure (.+?) Critical Failure (.+)$/.exec(rest);
 if(table){
  const [cs,s,f,cf]=table.slice(1).map(branch);
  return cs&&s&&f&&cf?four(s,f,cf,cs):undefined;
 }
 const orList=/^ save or (?:become|be) ([^().]+?)(?: \((?:or )?([^()]+?) on a critical failure\))?(?: (?:from|as) [A-Za-z ,'-]+)?\.$/.exec(rest);
 if(orList&&lead.includes('succeed at')){
  const f=conditions(orList[1]),worse=orList[2]===undefined?[]:conditions(orList[2]);
  if(!f||!worse||worse.some(c=>!f.some(v=>v.name===c.name)))return;
  return four([],f,f.map(c=>worse.find(v=>v.name===c.name)??c));
 }
 const sentences=/^ save\. The creature becomes (.+?) on a failure\. On a critical failure, the creature is (.+?)\.$/.exec(rest);
 if(sentences){const f=conditions(sentences[1]),cf=conditions(sentences[2]);return f&&cf?four([],f,cf):undefined;}
 const split=/^ save[.;] [Oo]n a failure, (?:it's|the creature is) ([^;.]+); on a critical failure, (?:it's|the creature is) ([^;.]+)\.$/.exec(rest);
 if(split){const f=conditions(split[1]),cf=conditions(split[2]);return f&&cf?four([],f,cf):undefined;}
 const longer=/^ save[.;] [Oo]n a failure, (?:it's|the creature is) ([A-Z][a-z]+) for 1 round, or for (\d+) minutes? on a critical failure\.$/.exec(rest);
 if(longer){
  const f=conditions(longer[1]+' for 1 round'),cf=conditions(longer[1]+' for '+longer[2]+' minute');
  return f&&cf?four([],f,cf):undefined;
 }
}
