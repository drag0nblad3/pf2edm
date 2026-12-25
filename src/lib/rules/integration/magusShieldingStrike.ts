import type {Combatant,GridTile,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {buildCastOptions} from '../../spellcasting';
import {planCastResources,type CastSelection} from './spellCastResources';
import {selfConditionSpellBinding,hasSelfConditionSpellSource} from './selfConditionSpell';
import {shieldIssues} from './basicCombatActionIssues';
import {spellCastingIssue} from './spellDisruption';
import {validateStrike} from './strikeCheck';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {hasCondition,removeCondition} from '../combat/conditionState';

export const SHIELDING_STRIKE='spells:53NqGTJOf4LcjVyD';
export type ShieldingStrikeMode='physical'|'magic';
export const isShieldingStrike=(s:SpellEntry)=>s.publishedSpellSourceId===SHIELDING_STRIKE&&s.isFocus===true&&!s.isCantrip;
function magicShield(actor:Combatant,tiles?:Map<string,GridTile>){
 if(hasCondition(actor,'Shield Spell Immunity'))return;
 for(const opt of buildCastOptions(actor)){
  if(!opt.usable||!hasSelfConditionSpellSource(opt.spell)||!opt.spell.isCantrip||!['cantrip','innate'].includes(opt.kind))continue;
  const binding=selfConditionSpellBinding(opt.spell,actor);
  if(binding?.condition.name==='Magic Shield'&&!spellCastingIssue(actor,opt.spell,tiles))return {spell:opt.spell,binding};
 }
}
export function shieldingStrikeChoices(actor:Combatant,state:readonly Combatant[],tiles?:Map<string,GridTile>){
 const choices:{key:ShieldingStrikeMode;sourceLabel:string}[]=[];
 if(actor.side!=='pc'||actor.className!=='Magus'||actor.masterCombatantId||isDniFeat('Shielding Strike',SHIELDING_STRIKE))return choices;
 if(!shieldIssues(state,actor.id).some(i=>i.code!=='already-raised'))choices.push({key:'physical',sourceLabel:'Raise physical shield'});
 if(magicShield(actor,tiles))choices.push({key:'magic',sourceLabel:'Cast Shield cantrip'});
 return choices;
}
export function planShieldingStrike(actor:Combatant,target:Combatant,selection:CastSelection,state:readonly Combatant[],tiles:Map<string,GridTile>,weaponId?:string){
 const mode=selection.programChoice;
 if((mode!=='physical'&&mode!=='magic')||!shieldingStrikeChoices(actor,state,tiles).some(c=>c.key===mode)||target.side===actor.side||target.defeated||target.mergedFamiliar)return;
 const plan=planCastResources(actor,selection);
 if(!plan.ok||plan.option.kind!=='focus'||!isShieldingStrike(plan.spell))return;
 const spell={...plan.spell,traits:['concentrate','focus','magus'],actions:1 as const};
 if(spellCastingIssue(actor,spell,tiles))return;
 const weapon=actor.weapons.find(w=>!w.isRanged&&(!weaponId||w.id===weaponId)&&validateStrike(actor,target,w,state,tiles,1,false).allowed);
 if(!weapon)return;
 return {mode,spell,weapon,resources:plan.resources,magic:mode==='magic'?magicShield(actor,tiles):undefined};
}
export function settleShieldingStrikeDefense(state:Combatant[],actorId:string,plan:NonNullable<ReturnType<typeof planShieldingStrike>>,applicationId:string){
 const actor=state.find(c=>c.id===actorId);if(!actor)return state;
 if(plan.mode==='physical'){
  if(shieldIssues(state,actorId).some(i=>i.code!=='already-raised'))return state;
  const next=state.map(c=>c.id===actorId?{...c,conditions:removeCondition(c.conditions,'Shield Raised')}:c);
  return settleCombatConditionGrants(next,actorId,[{name:'Shield Raised',durationRounds:1,expiresOnId:actorId,expiresAt:'start'}]);
 }
 const magic=magicShield(actor);
 if(!magic)return state;
 const next=state.map(c=>c.id===actorId?{...c,conditions:removeCondition(c.conditions,'Magic Shield')}:c);
 return settleCombatConditionGrants(next,actorId,[magic.binding.condition],{sourceId:actorId,applicationId});
}
