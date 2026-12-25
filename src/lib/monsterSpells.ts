import {isDniEmbeddedAbility,isDniSpell} from './compendium/contentDni';
import type { EnemyAbility } from '../types/pf2e';
import {lookupCompendiumSpell,spellFromCompendium} from './pf2eRulesCompendium';
const supported=new Set(['daze','electric arc','telekinetic projectile','void warp','frostbite','needle darts']);
/** A single published spellcasting entry is enough to cast verified at-will cantrips.
 * Do not infer ranked slots, innate frequencies or mixed-entry DC assignments. */
export function publishedEnemyCantrip(name:string,level:number,notes:readonly string[]):EnemyAbility|undefined{
 const hit=lookupCompendiumSpell(name);if(!hit?.t.includes('cantrip')||!supported.has(name.toLowerCase()))return;
 const entries=notes.filter(n=>n.startsWith('Manual spellcasting:'));
 if(entries.length!==1)return;
 const match=entries[0].match(/\(DC (\d+), attack ([+-]?\d+)\)\./);
 if(!match)return;
 const spell=spellFromCompendium(hit,{id:'innate-0-'+name.trim().toLowerCase().replace(/[^a-z0-9]/g,'_'),name:hit.n,rank:0,tradition:'innate',isFocus:false,isCantrip:true,isInnate:true},Math.max(1,Math.ceil(level/2)));
 if(spell.manualOnly||spell.actions!==2||!spell.damageFormula)return;
 return {name,actions:2,type:'spell',description:spell.description,rangeFt:spell.rangeFt,dc:Number(match[1]),spellAttackBonus:Number(match[2]),spell};
}

/** Owner entry and embedded spell occurrence, rather than the display name
 * of the creature's spellcasting entry, determine rank and daily stock. */
import {compiledCriticalRecharges} from './rules/imports/compiledCreatureStrikes';
import casting from '../data/compendium/creature-spells.json';
import {reviewedAtomicDirectSaveSource} from './pf2eRulesCompendium';
export type CastingTradition='arcane'|'divine'|'occult'|'primal';
export interface CreatureSpellFact {name:string;itemId:string;entryId:string;spellSourceId:string;rank:number;dc:number;attack:number;dailyUses:number|null;tradition:string|null}
/** A spell as its creature casts it. Rank 0 is a cantrip or a focus spell, which
 * rises with the creature. A pool is slots or focus points several spells share. */
export interface CreatureCasting extends CreatureSpellFact {kind:'innate'|'prepared'|'spontaneous'|'focus';pool?:{id:string;limit:number}}
interface CastingRecord {entries:{id:string;kind:CreatureCasting['kind'];tradition:string|null;dc:number;attack:number;slots?:Record<string,number>;points?:number}[];spells:[string,string,number,string,number,number|null][]}
const records=casting.records as unknown as Readonly<Record<string,CastingRecord>>;
const traditionOf=(t:string|null|undefined):CastingTradition|undefined=>t==='arcane'||t==='divine'||t==='occult'||t==='primal'?t:undefined;
const castings=new Map<string,readonly CreatureCasting[]>();
/** Everything a published creature can cast, read from its spellcasting entries. */
export function creatureCastings(root:string):readonly CreatureCasting[]{
 const known=castings.get(root);if(known)return known;
 const record=Object.hasOwn(records,root)?records[root]:undefined;
 const rows=(record?.spells??[]).map(([name,itemId,index,spellSourceId,rank,dailyUses]):CreatureCasting=>{
  const {id,kind,tradition,dc,attack,slots,points}=record!.entries[index],limit=kind==='focus'?Math.max(1,points??0):slots?.[rank]??0;
  // Focus cantrips cost no point, and a slot rank the creature lacks casts nothing.
  const cantrip=!!lookupCompendiumSpell(name)?.t.includes('cantrip');
  return {name,itemId,entryId:id,spellSourceId,rank,dc,attack,dailyUses:kind==='spontaneous'&&rank>0?limit:dailyUses,tradition,kind,
   ...(kind==='focus'&&!cantrip?{pool:{id:'focus',limit}}:kind==='spontaneous'&&rank>0?{pool:{id:id+':'+rank,limit}}:{})};
 });
 castings.set(root,rows);
 return rows;
}
const rankedOf=(root:string,kind:CreatureCasting['kind'])=>creatureCastings(root).filter(s=>s.kind===kind&&s.rank>0);
export const publishedInnateSpellFacts=(root:string):readonly CreatureSpellFact[]=>rankedOf(root,'innate');
export function publishedInnateSpellFact(root:string,name:string):CreatureSpellFact|undefined{
 const matches=publishedInnateSpellFacts(root).filter(s=>s.name===name);
 return matches.length===1?matches[0]:undefined;
}
export const publishedPreparedSpellFacts=(root:string):readonly CreatureSpellFact[]=>rankedOf(root,'prepared');
/** This creature's prepared save spells are abilities of their own in games
 * already saved. Every other creature casts them through the shared spell route. */
const preparedSaveRoots=new Set(['pathfinder-npc-core:SK7BA4K7ALWtfNBe']);
/** Spells cast from one pool of spontaneous slots. The stock is the pool's. */
function pooledSpellFacts(root:string):readonly CreatureSpellFact[]{
 const slots=compiledCriticalRecharges.get(root)?.slots;
 return slots?slots.spells.map(s=>({name:s.name,itemId:s.itemId,entryId:slots.entryId,spellSourceId:s.spellSourceId,rank:slots.rank,dc:slots.dc,attack:slots.attack,dailyUses:slots.count,tradition:slots.tradition})):[];
}
export function publishedPreparedSaveFact(root:string,name:string):CreatureSpellFact|undefined{
 const rows=(preparedSaveRoots.has(root)?publishedPreparedSpellFacts(root):pooledSpellFacts(root)).filter(s=>s.name===name);return rows.length===1?rows[0]:undefined;
}
/** The one spell the live game casts from the pool. Uses are counted by spell, so
 * a second one would double the slots; then none is cast. */
export function publishedPooledSpell(root:string,level:number):string|undefined{
 const playable=pooledSpellFacts(root).filter(f=>preparedSaveSpell(root,f.name,level));
 return playable.length===1?playable[0].name:undefined;
}
export function publishedEnemyPreparedSaveSpell(root:string,name:string,level:number):EnemyAbility|undefined{
 return preparedSaveRoots.has(root)||publishedPooledSpell(root,level)===name?preparedSaveSpell(root,name,level):undefined;
}
function preparedSaveSpell(root:string,name:string,level:number):EnemyAbility|undefined{
 const fact=publishedPreparedSaveFact(root,name),hit=lookupCompendiumSpell(name);
 if(!fact||!hit||hit.sourceId!==fact.spellSourceId||!fact.dailyUses||isDniSpell(undefined,fact.spellSourceId))return;
 const tradition=traditionOf(fact.tradition);if(!tradition)return;
 const spell=spellFromCompendium(hit,{id:'prepared-'+fact.itemId,name:hit.n,rank:fact.rank,tradition,isFocus:false,isCantrip:false,isInnate:false},fact.rank);
 if(!reviewedAtomicDirectSaveSource(spell,level)||spell.actions!==2||spell.saveModifiers||spell.saveImmunity||spell.healFormula||spell.persistentDamage||spell.conditionApplied||spell.castVariants||spell.lightEffect||spell.summonSubtype||spell.damageComponents?.some(p=>p.category&&p.category!=='normal'))return;
 return {name,actions:2,type:'spell',description:spell.description,rangeFt:spell.rangeFt,dc:fact.dc,spellAttackBonus:fact.attack,spell,frequency:{kind:'scope',scope:'day',limit:fact.dailyUses}};
}
/** Exclusions apply only to an exact owned embedded ability or innate spell
 * occurrence. Preserve the published statblock for reference and census. */
export function isDniMonsterAbility(root:string|undefined,ability:EnemyAbility):boolean{
 if(!root)return false;
 if(isDniEmbeddedAbility(root,ability.name))return true;
 const fact=publishedInnateSpellFact(root,ability.name)??publishedPreparedSaveFact(root,ability.name);
 const declared=[ability.publishedSpellSourceId,ability.spell?.publishedSpellSourceId].filter(id=>id!==undefined);
 return !!fact&&declared.every(id=>id===fact.spellSourceId)&&isDniSpell(undefined,fact.spellSourceId);
}
export function publishedEnemyInnateSaveSpell(root:string,name:string,level:number):EnemyAbility|undefined{
 const fact=publishedInnateSpellFact(root,name);
 const spellName=fact?.dailyUses===null?name.replace(/ \(At Will\)$/i,''):name;
 const hit=lookupCompendiumSpell(spellName);
 if(!fact||!hit||hit.n!==spellName||hit.sourceId!==fact.spellSourceId||hit.t.includes('cantrip')||hit.fo)return;
 const tradition=(['arcane','divine','occult','primal'] as const).find(t=>hit.tr.includes(t));
 if(!tradition)return;
 const canonical=spellFromCompendium(hit,{id:'innate-'+fact.itemId,name:hit.n,rank:fact.rank,tradition,isFocus:false,isCantrip:false,isInnate:false},fact.rank);
 if(!reviewedAtomicDirectSaveSource(canonical,level)||!['singleEnemy','multiEnemy','aoeCone','aoeLine','aoeBurst','emanation'].includes(canonical.targetType)||canonical.actions!==2||canonical.saveModifiers||canonical.saveImmunity||canonical.healFormula||canonical.persistentDamage||canonical.conditionApplied||canonical.castVariants||canonical.lightEffect||canonical.summonSubtype||canonical.damageComponents?.some(p=>p.category&&p.category!=='normal'))return;
 const spell={...canonical,isInnate:true,tradition:'innate' as const,...(fact.dailyUses!==null?{innateUsesPerDay:fact.dailyUses}:{})};
 return {name,actions:2,type:'spell',description:spell.description,rangeFt:spell.rangeFt,dc:fact.dc,spellAttackBonus:fact.attack,spell};
}

/** Rank-four self teleport has a different action shape than an offensive
 * innate save spell. Embedded occurrence, not the creature name, grants it. */
export function publishedEnemyInnateTeleport(root:string,name:string):EnemyAbility|undefined{
 const fact=publishedInnateSpellFact(root,name);
 if(!fact||fact.rank!==4||fact.spellSourceId!=='spells:VlNcjmYyu95vOUe8'||fact.dailyUses!==null&&(!Number.isSafeInteger(fact.dailyUses)||fact.dailyUses<1))return;
 const hit=lookupCompendiumSpell('Translocate');
 if(!hit||hit.sourceId!==fact.spellSourceId)return;
 return {name,actions:2,type:'manual',traits:['concentrate','manipulate','teleportation'],rangeFt:120,description:'Rank 4 innate spell: teleport to a visible unoccupied space within 120 feet. '+(fact.dailyUses===null?'At will.':fact.dailyUses+' per day.')};
}
export function isPublishedInnateTeleportRoot(root:string):boolean{
 return publishedInnateSpellFacts(root).some(row=>publishedEnemyInnateTeleport(root,row.name));
}

/** Project the reviewed spoken-description aura with the embedded innate
 * occurrence's rank and DC. The shared paid aura owner executes it. */
export function publishedEnemyInnateAura(root:string,name:string):EnemyAbility|undefined{
 const fact=publishedInnateSpellFact(root,name);
 if(!fact||fact.rank!==1||fact.spellSourceId!=='spells:7ZinJNzxq0XF0oMx'||fact.dailyUses!==1)return;
 return {name,actions:2,type:'manual',traits:['aura','concentrate','manipulate','mental'],rangeFt:0,dc:fact.dc,description:'Rank 1 innate spell: 10-foot emanation, Will save, status penalty to attacks; Sustain to expand and retry unaffected enemies.'};
}

/** Reviewed rank-two Enlarge explicitly limited to its innate caster. */
export function publishedEnemyInnateSizeSpell(root:string,name:string):EnemyAbility|undefined{
 const fact=publishedInnateSpellFact(root,name);
 if(name!=='Enlarge (Self Only)'||!fact||fact.rank!==2||fact.spellSourceId!=='spells:wzctak6BxOW8xvFV'||fact.dailyUses!==1)return;
 return {name,actions:2,type:'manual',traits:['concentrate','manipulate','polymorph'],rangeFt:0,dc:fact.dc,description:'Rank 2 innate spell: become Large for 5 minutes, clumsy 1, increase reach by 5 feet and melee damage by 2. Once per day.'};
}
export function isPublishedInnateSizeRoot(root:string):boolean{
 return publishedInnateSpellFacts(root).some(row=>publishedEnemyInnateSizeSpell(root,row.name));
}

/** Tradition of the creature spellcasting entry behind a published enemy spell
 * ability: the innate fact's entry, or the single entry named in the notes for cantrips. */
export function publishedEnemySpellTradition(root:string,abilityName:string,cantrip:boolean,notes:readonly string[]):CastingTradition|undefined{
 if(!cantrip)return traditionOf((publishedInnateSpellFact(root,abilityName)??publishedPreparedSaveFact(root,abilityName))?.tradition);
 const entries=notes.filter(n=>n.startsWith('Manual spellcasting:'));
 return entries.length===1?traditionOf(/^Manual spellcasting: (\w+)/.exec(entries[0])?.[1]?.toLowerCase()):undefined;
}
