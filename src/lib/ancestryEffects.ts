/** Explicit, narrowly supported ancestry effects. Never evaluate Foundry formula strings. */
import type { AttributeKey, CharacterSheet, DegreeOfSuccess, ImportedFeat, ProficiencyRank, SpellcasterProfile } from '../types/pf2e';
import { hasAncestryFeat } from './ancestryFeats';
import { ancestryKey } from './ancestryRules';
import { sourceAncestry, sourceHeritage } from './ancestrySource';
import { lookupCompendiumSpell, listCompendiumSpells } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';

export function ancestryResistances(ancestry:string,heritage:string,level:number):{type:string;value:number}[]{
 const rules=[...(sourceAncestry(ancestry)?.system.rules??[]),...(sourceHeritage(ancestry,heritage)?.system.rules??[])];
 const result=new Map<string,number>();
 for(const rule of rules){
  if(rule.key!=='Resistance'||rule.predicate?.length||rule.exceptions||rule.doubleVs||typeof rule.type!=='string')continue;
  // Only single damage types with known fixed or half-level values.
  if(!['acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void','bleed','bludgeoning','piercing','slashing'].includes(rule.type))continue;
  const value=typeof rule.value==='number'?rule.value:rule.value==='max(1,floor(@actor.level/2))'?Math.max(1,Math.floor(level/2)):undefined;
  if(value===undefined||!Number.isFinite(value)||value<=0)continue;
  result.set(rule.type,Math.max(result.get(rule.type)??0,value));
 }
 return [...result].map(([type,value])=>({type,value}));
}
export function persistentRecoveryDC(heritage:string|undefined,type:string,feats?:readonly Pick<ImportedFeat,'name'>[],assisted=false):number{
 const damage=type.toLowerCase();
 const improved=(ancestryKey(heritage??'')==='charhide goblin'&&damage==='fire')||(damage==='bleed'&&hasAncestryFeat(feats,'Scar-Thick Skin'));
 return (improved?10:15)-(assisted?5:0);
}
export interface HeritageSaveContext {
 fear?:boolean;emotion?:boolean;void?:boolean;death?:boolean;undeadOrigin?:boolean;illusion?:boolean;mental?:boolean;
 disease?:boolean;prone?:boolean;forcedMovement?:boolean;paralyzed?:boolean;sleep?:boolean;dragonBreath?:boolean;
 ingested?:boolean;affliction?:boolean;sickened?:boolean;controlled?:boolean;restraining?:boolean;
}
export function heritageSaveBonus(heritage:string|undefined,ctx:HeritageSaveContext):number{
 const h=ancestryKey(heritage??'');
 if((h==='rock dwarf'||h==='root leshy')&&(ctx.prone||ctx.forcedMovement))return 2;
 if(h==='grave orc'&&(ctx.death||ctx.void))return 1;
 if(h==='rainfall orc'&&ctx.disease)return 1;
 if(h==='dragonscaled kobold'&&(ctx.paralyzed||ctx.sleep||ctx.dragonBreath))return 1;
 if(h==='irongut goblin'&&ctx.ingested&&(ctx.affliction||ctx.sickened))return 2;
 return 0;
}
export function heritageSaveContext(traits:readonly string[]=[],originTraits:readonly string[]=[],condition?:string):HeritageSaveContext{
 const has=(s:string)=>traits.some(t=>t.toLowerCase()===s);
 return {fear:has('fear'),emotion:has('emotion'),illusion:has('illusion'),mental:has('mental'),void:has('void'),death:has('death'),disease:has('disease'),sleep:has('sleep'),
 undeadOrigin:originTraits.some(t=>t.toLowerCase()==='undead'),prone:condition?.toLowerCase()==='prone',paralyzed:condition?.toLowerCase()==='paralyzed',sickened:condition?.toLowerCase()==='sickened',controlled:condition?.toLowerCase()==='controlled',restraining:['grabbed','immobilized','restrained'].includes(condition?.toLowerCase()??''),
 ingested:has('ingested'),affliction:has('affliction'),dragonBreath:has('breath-weapon')&&originTraits.some(t=>t.toLowerCase()==='dragon')};
}
export function ancestrySaveDegree(heritage:string|undefined,degree:DegreeOfSuccess,traits:HeritageSaveContext,save?:'fortitude'|'reflex'|'will'):DegreeOfSuccess{
 if(degree!=='success')return degree;
 const h=ancestryKey(heritage??'');
 if(h==='gutsy halfling'&&(traits.emotion||traits.fear))return 'criticalSuccess';
 if(h==='dragonblood'&&traits.fear)return 'criticalSuccess';
 if(h==='death warden dwarf'&&(traits.void||traits.undeadOrigin))return 'criticalSuccess';
 if(h==='irongut goblin'&&save==='fortitude'&&traits.ingested&&(traits.affliction||traits.sickened))return 'criticalSuccess';
 return degree;
}

export type InnateTradition='arcane'|'divine'|'occult'|'primal';
interface HeritageCantripSpec {traditions:InnateTradition[];fixed?:string}
export function heritageCantripSpec(ancestry:string,heritage:string):HeritageCantripSpec|undefined{
 const a=ancestryKey(ancestry),h=ancestryKey(heritage);
 if(a==='elf'&&h==='seer elf')return {traditions:['arcane'],fixed:'Detect Magic'};
 if(a==='catfolk'&&h==='liminal catfolk')return {traditions:['occult'],fixed:'Detect Magic'};
 if(a==='gnome'&&h==='fey touched gnome')return {traditions:['primal']};
 if(a==='gnome'&&h==='wellspring gnome')return {traditions:['arcane','divine','occult']};
 if(a==='kobold'&&(h==='spellhorn kobold'||h==='spellscale kobold'))return {traditions:['arcane']};
 return undefined;
}
export function heritageCantripOptions(tradition:InnateTradition){
 return listCompendiumSpells(s=>(s.r===0||s.t.includes('cantrip'))&&!s.fo&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveHeritageCantrip(ancestry:string,heritage:string,tradition?:InnateTradition,name?:string){
 const spec=heritageCantripSpec(ancestry,heritage);
 if(!spec)return undefined;
 const chosen=spec.traditions.length===1?spec.traditions[0]:tradition;
 if(!chosen||!spec.traditions.includes(chosen))return undefined;
 const hit=lookupCompendiumSpell(spec.fixed??name??'');
 if(!hit||!(hit.r===0||hit.t.includes('cantrip'))||hit.fo||!hit.tr.includes(chosen)||(!spec.fixed&&hit.ra&&hit.ra!=='common'))return undefined;
 return {name:hit.n,tradition:chosen};
}
export function buildHeritageCaster(ancestry:string,heritage:string,level:number,attributes:Record<AttributeKey,number>,prof:ProficiencyRank,tradition?:InnateTradition,name?:string):SpellcasterProfile|undefined{
 const choice=resolveHeritageCantrip(ancestry,heritage,tradition,name);
 if(!choice)return undefined;
 const attackBonus=level+Math.max(2,prof)+attributes.cha;
 const spell=resolveSpellEntry(choice.name,0,choice.tradition,level,false,true);
 return {name:heritage+' (Innate)',tradition:choice.tradition,castingType:'innate',ability:'cha',attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:[spell]};
}
