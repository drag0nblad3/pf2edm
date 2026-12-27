import type {DegreeOfSuccess,SaveKey,SpellSaveOutcome,SpellSaveOutcomeCondition} from '../../../types/pf2e';

/** Reads "a creature hit by this Strike saves or gains these conditions" from a
 * published passive. Every sentence must be understood: anything else in the
 * text (immunity, cumulative values, healing, removal) leaves it unread. */
export interface ParsedStrikeSaveRider {
 save:SaveKey;dc:number;outcomes:Record<DegreeOfSuccess,SpellSaveOutcome>;
 /** What must happen first. Omitted means any hit. */
 on?:'damage'|'critical';
 living?:true;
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
  const g=/^(.+?)(?: for (1 round|(\d+) minutes?))?$/.exec(group);
  if(!g)return;
  const rounds=g[2]===undefined?undefined:g[3]===undefined?1:Number(g[3])*10;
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
 return unaffected.test(text)?[]:conditions(text.replace(/^The (?:creature|target) is /,''));
};
/** Color before the rule may not carry a number, a link or a rules verb. */
const color=/[\d@[\]]|\b(?:must|can|can't|cannot|bonus|penalty|damage|immune|Strikes?|saves?)\b/;
export function parseStrikeSaveRider(source:string):ParsedStrikeSaveRider|undefined{
 const text=source.replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.([A-Za-z-]+)\]/g,'$1').replace(/\s+/g,' ').trim();
 const growing=/^A (living )?creature that (takes damage from|is hit by) an? [a-z' -]+ must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or become (?:\w+)?\{?(Clumsy|Enfeebled|Stupefied|Drained) 1\}?\. Each time a target fails an additional save against this ability, the condition value increases by 1 \(to a maximum of \5 (\d)\)\. This condition value decreases by 1 every 24 hours\.$/.exec(text);
 if(growing)return {save:growing[3] as SaveKey,dc:Number(growing[4]),...(growing[2]==='takes damage from'?{on:'damage' as const}:{}),...(growing[1]?{living:true as const}:{}),outcomes:undefined as never,failurePenalty:{condition:growing[5] as 'Clumsy',maximum:Number(growing[6])}};
 const deepening=/^When the ([a-z' -]+) damages a living creature with its ([a-z' -]+) Strike, the creature must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)(?:\|options:[a-z:,-]+)?\] save or become (Clumsy|Enfeebled|Stupefied|Drained) (\d)\. Further damage dealt by the \1 increases the condition value by 1 on a failed save, to a maximum of (\w+) (\d)\.$/.exec(text);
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
 const split=/^ save[.;] [Oo]n a failure, (?:it's|the creature is) ([^;.]+); on a critical failure, (?:it's|the creature is) ([^;.]+)\.$/.exec(rest);
 if(split){const f=conditions(split[1]),cf=conditions(split[2]);return f&&cf?four([],f,cf):undefined;}
 const longer=/^ save[.;] [Oo]n a failure, (?:it's|the creature is) ([A-Z][a-z]+) for 1 round, or for (\d+) minutes? on a critical failure\.$/.exec(rest);
 if(longer){
  const f=conditions(longer[1]+' for 1 round'),cf=conditions(longer[1]+' for '+longer[2]+' minute');
  return f&&cf?four([],f,cf):undefined;
 }
}
