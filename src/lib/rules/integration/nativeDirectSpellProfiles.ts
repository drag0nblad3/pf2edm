import type {Combatant,SpellEntry,ConditionInstance} from '../../../types/pf2e';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {effectiveSpellRank} from './spellChecks';

type Profile={kind:'vital';mode:'heal'|'harm'}|{kind:'healing';formula:string;mentalWard:boolean}|{kind:'projectile';count:number;formula:string;type:'force';fixedTarget?:boolean}|{kind:'attack';formula:string;type:'fire'|'spirit'|'piercing';persistent?:string;reduceCircumstanceAC?:number;onSuccess?:ConditionInstance[];onCriticalSuccess?:ConditionInstance[]};
type Row={name:string;kind:'heal'|'harm'|'soothe'|'barrage'|'bolt'|'ignition'|'lance'|'phase'|'crows';book?:string;base:number;actions:string;range:string;focus?:boolean;cantrip?:boolean};
// Reviewed source data; the resolver consumes payload kinds, not spell names.
// Keep source-specific riders out of the generic check/healing/damage owner.
const rows:Readonly<Record<string,Row>>={
 'spells:rfZpqmj0AIIdkVIs':{name:'Heal',kind:'heal',base:1,actions:'1 to 3',range:'varies'},
 'spells:wdA52JJnsuQWeyqz':{name:'Harm',kind:'harm',base:1,actions:'1 to 3',range:'varies'},
 'spells:szIyEsvihc5e1w8n':{name:'Soothe',kind:'soothe',base:1,actions:'2',range:'30 feet'},
 'spells:gKKqvLohtrSJj3BM':{name:'Force Barrage',kind:'barrage',base:1,actions:'1 to 3',range:'120 feet'},
 'spells:Hu38hoAUSYeFpkVa':{name:'Force Bolt',kind:'bolt',base:1,actions:'1',range:'30 feet',focus:true},
 'spells:6DfLZBl8wKIV03Iq':{name:'Ignition',kind:'ignition',base:0,actions:'2',range:'30 feet',cantrip:true},
 'spells:qwZBXN6zBoB9BHXE':{name:'Divine Lance',kind:'lance',base:0,actions:'2',range:'60 feet',cantrip:true},
 'spells:5gophZ4AOKW4VW27':{name:'Phase Bolt',kind:'phase',book:'Pathfinder Dark Archive (Remastered)',base:0,actions:'2',range:'60 feet',cantrip:true},
 'spells:KT0AR9yfSV3Cq8A4':{name:'Murder of Crows',kind:'crows',book:'Pathfinder Impossible Magic',base:2,actions:'2',range:'60 feet'},
};
export interface DirectSpellProfile {sourceId:string;rank:number;rangeFt:number;area:boolean;traits:string[];payload:Profile}
export function nativeDirectSpellProfile(spell:SpellEntry,caster:Combatant,cost:1|2|3):DirectSpellProfile|undefined{
 const id=spell.publishedSpellSourceId,row=id&&Object.hasOwn(rows,id)?rows[id]:undefined;
 if(!id||!row||spell.manualOnly||spell.ruleStatus==='custom'||spell.isInnate||spell.compiledEffect||spell.summonSubtype||spell.lightEffect||spell.saveImmunity||spell.saveOutcomes||spell.conditionApplied)return;
 const hit=lookupCompendiumSpell(row.name);
 if(!hit||hit.sourceId!==id||hit.n!==row.name||spell.name!==row.name||spell.sourceBook!==hit.src||hit.src!==(row.book??'Pathfinder Player Core')||hit.rm!==1||hit.r!==row.base||hit.a!==row.actions||hit.rng!==row.range||
  !!hit.fo!==!!row.focus||!!spell.isFocus!==!!row.focus||!!spell.isCantrip!==!!row.cantrip||(!row.focus&&!hit.tr.includes(spell.tradition))||
  !Array.isArray(spell.traits)||[...spell.traits].sort().join('|')!==[...hit.t].sort().join('|'))return;
 const rank=effectiveSpellRank(spell,caster.level);
 if(!Number.isSafeInteger(rank)||rank<Math.max(1,row.base)||rank>10||row.cantrip&&spell.rank!==0||!row.cantrip&&spell.rank!==rank)return;
 if(row.actions!=='1 to 3'&&Number(row.actions)!==cost)return;
 const vital=row.kind==='heal'||row.kind==='harm',area=vital&&cost===3;
 const rangeFt=vital?(cost===1?5:30):Number.parseInt(row.range);
 const traits=[...hit.t,...(vital&&cost>=2?['concentrate']:[])];
 let payload:Profile;
 switch(row.kind){
  case 'heal':case 'harm':payload={kind:'vital',mode:row.kind};break;
  case 'soothe':payload={kind:'healing',formula:rank+'d10+'+rank*4,mentalWard:true};break;
  case 'barrage':case 'bolt':payload={kind:'projectile',count:(row.kind==='barrage'?cost:1)*(1+Math.floor((rank-1)/2)),formula:'1d4+1',type:'force',fixedTarget:row.kind==='bolt'};break;
  case 'ignition':payload={kind:'attack',formula:(rank+1)+'d4',type:'fire',persistent:rank+'d4'};break;
  case 'lance':payload={kind:'attack',formula:(rank+1)+'d4',type:'spirit'};break;
  case 'phase':payload={kind:'attack',formula:(rank+2)+'d4',type:'piercing',reduceCircumstanceAC:2};break;
  case 'crows':payload={kind:'attack',formula:(rank*3)+'d4',type:'piercing',
   onSuccess:[{name:'Dazzled',durationRounds:1,expiresOnId:caster.id,expiresAt:'start'}],
   onCriticalSuccess:[{name:'Blinded',durationRounds:1,expiresOnId:caster.id,expiresAt:'start'}]};break;
 }
 return {sourceId:id,rank,rangeFt,area,traits,payload};
}
/** The first attack slice supports the ordinary ranged mode. The alternate
 * melee mode and sanctification-dependent interactions are not certified. */
export function nativeDirectSpellCoverageIssues(profile:DirectSpellProfile):string[]{
 if(profile.payload.kind==='attack'&&profile.payload.persistent)return ['bind:alternate-melee-spell-attack-unverified'];
 if(profile.payload.kind==='attack'&&profile.traits.includes('sanctified'))return ['bind:sanctification-spell-trait-unverified'];
 if(profile.payload.kind==='vital')return ['bind:opposing-vitality-and-area-save-responses-unverified'];
 return [];
}
