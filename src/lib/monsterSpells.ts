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
import innate from '../data/compendium/creature-innate-spells.json';
import {reviewedAtomicDirectSaveSource} from './pf2eRulesCompendium';
type InnateSpellFact={name:string;itemId:string;entryId:string;spellSourceId:string;rank:number;dc:number;attack:number;dailyUses:number|null;tradition:string|null};
type CastingTradition='arcane'|'divine'|'occult'|'primal';
const traditionOf=(t:string|null|undefined):CastingTradition|undefined=>t==='arcane'||t==='divine'||t==='occult'||t==='primal'?t:undefined;
const innateRecords:Readonly<Record<string,readonly InnateSpellFact[]>>=innate.records as Record<string,readonly InnateSpellFact[]>;
export const publishedInnateSpellFacts=(root:string)=>innateRecords[root]??[];
export function publishedInnateSpellFact(root:string,name:string):InnateSpellFact|undefined{
 const matches=innateRecords[root]?.filter(s=>s.name===name);
 return matches?.length===1?matches[0]:undefined;
}
/** Reviewed prepared occurrences; each stock count comes from the entry's
 * slot array, not the number of spell names or rank. */
const preparedSaveFacts:Readonly<Record<string,readonly InnateSpellFact[]>>={
 'pathfinder-npc-core:SK7BA4K7ALWtfNBe':[
  {name:'Slow',itemId:'C1gFOddSKcNP3KJT',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:WsUwpfmhKrKwoIe3',rank:3,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'Command',itemId:'WrXH7Upj6kFyvs4G',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:aIHY2DArKFweIrpf',rank:1,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'Force Barrage',itemId:'iv7tk7yyoeyni5vj',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:gKKqvLohtrSJj3BM',rank:1,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'Sure Strike',itemId:'mPcd3CkCyxGyH7Kl',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:Gb7SeieEvd0pL2Eh',rank:1,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'Dispel Magic',itemId:'xPkHCIIX1yoOqt3D',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:9HpwDN4MYQJnW0LG',rank:2,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'See the Unseen',itemId:'hp1orl8mGWI5abqE',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:jwK43yKsHTkJQvQ9',rank:2,dc:20,attack:12,dailyUses:1,tradition:'arcane'},
  {name:'Haste',itemId:'c9AuAbimxx6aVpdR',entryId:'29shlbNACAjnJLD9',spellSourceId:'spells:o6YCGx4lycsYpww4',rank:3,dc:20,attack:12,dailyUses:1,tradition:'arcane'}
 ]
};
export const publishedPreparedSpellFacts=(root:string)=>preparedSaveFacts[root]??[];
/** Spells cast from one pool of spontaneous slots. The stock is the pool's. */
function pooledSpellFacts(root:string):readonly InnateSpellFact[]{
 const slots=compiledCriticalRecharges.get(root)?.slots;
 return slots?slots.spells.map(s=>({name:s.name,itemId:s.itemId,entryId:slots.entryId,spellSourceId:s.spellSourceId,rank:slots.rank,dc:slots.dc,attack:slots.attack,dailyUses:slots.count,tradition:slots.tradition})):[];
}
export function publishedPreparedSaveFact(root:string,name:string):InnateSpellFact|undefined{
 const rows=(preparedSaveFacts[root]??pooledSpellFacts(root)).filter(s=>s.name===name);return rows.length===1?rows[0]:undefined;
}
/** The one spell the live game casts from the pool. Uses are counted by spell, so
 * a second one would double the slots; then none is cast. */
export function publishedPooledSpell(root:string,level:number):string|undefined{
 const playable=pooledSpellFacts(root).filter(f=>preparedSaveSpell(root,f.name,level));
 return playable.length===1?playable[0].name:undefined;
}
export function publishedEnemyPreparedSaveSpell(root:string,name:string,level:number):EnemyAbility|undefined{
 return preparedSaveFacts[root]||publishedPooledSpell(root,level)===name?preparedSaveSpell(root,name,level):undefined;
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
 return !!innateRecords[root]?.some(row=>publishedEnemyInnateTeleport(root,row.name));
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
 return !!innateRecords[root]?.some(row=>publishedEnemyInnateSizeSpell(root,row.name));
}

/** Tradition of the creature spellcasting entry behind a published enemy spell
 * ability: the innate fact's entry, or the single entry named in the notes for cantrips. */
export function publishedEnemySpellTradition(root:string,abilityName:string,cantrip:boolean,notes:readonly string[]):CastingTradition|undefined{
 if(!cantrip)return traditionOf((publishedInnateSpellFact(root,abilityName)??publishedPreparedSaveFact(root,abilityName))?.tradition);
 const entries=notes.filter(n=>n.startsWith('Manual spellcasting:'));
 return entries.length===1?traditionOf(/^Manual spellcasting: (\w+)/.exec(entries[0])?.[1]?.toLowerCase()):undefined;
}
