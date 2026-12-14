import type {Combatant,CombatEncounterData,GridTile,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {planCastResources,type CastSelection} from './spellCastResources';
import {ownsVolatileSpark,volatileSparkLoadedFirearm} from './magusVolatileSpark';
import {spellCastingIssue,spellEffectImmunity} from './spellDisruption';
import {explicitConditionImmunity} from './creatureImmunity';
import {validateStrike} from './strikeCheck';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {resolveSpellDC,resolveSpellSave} from './spellChecks';
import {ammunitionTracked,playerAmmunitionIssue} from './playerAmmunition';
import {addOrUpdateCondition} from '../../combatEngine';
import type {DieRoller} from '../resolution/checks';

export function isBoomingBlast(spell:SpellEntry):boolean{
 const source=lookupCompendiumSpell('Booming Blast');
 return !!source?.sourceId&&spell.publishedSpellSourceId===source.sourceId&&spell.isFocus===true&&!spell.isCantrip&&source.r===1&&source.t.includes('magus')&&source.t.includes('mental')&&source.t.includes('emotion');
}
export function planBoomingBlast(actor:Combatant,target:Combatant,selection:CastSelection,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,requestedCost?:number){
 if(!ownsVolatileSpark(actor)||actor.finisherUsed||target.side===actor.side||target.defeated||target.mergedFamiliar)return;
 const plan=planCastResources(actor,selection);
 if(!plan.ok||plan.option.kind!=='focus'||!isBoomingBlast(plan.spell))return;
 const source=lookupCompendiumSpell('Booming Blast')!;
 const cost=Number(source.a);
 if(cost!==1&&cost!==2&&cost!==3||requestedCost!==undefined&&requestedCost!==cost)return;
 const spell:SpellEntry={...plan.spell,traits:source.t,actions:cost,targetType:'emanation',rangeFt:20,areaRadiusFt:20,saveType:'will',manualOnly:false};
 if(spellCastingIssue(actor,spell,tiles))return;
 const casters=(actor.spellcasters??[]).filter(c=>c.tradition==='arcane'&&c.castingSource==='class');
 const legacy=(actor.spellcasters??[]).filter(c=>c.tradition==='arcane'&&!c.castingSource);
 const sc=casters.length===1?casters[0]:casters.length===0&&legacy.length===1?legacy[0]:undefined;
 if(!sc||!Number.isSafeInteger(sc.spellDC))return;
 const weapon=actor.weapons.find(w=>volatileSparkLoadedFirearm(actor,w)&&!playerAmmunitionIssue(actor,w,ammunitionTracked(encounter))&&validateStrike(actor,target,w,state,tiles,cost,false).allowed);
 if(!weapon||!resolveSpellArea(spell,actor,undefined,20,encounter,tiles))return;
 return {spell,cost,weapon,resources:plan.resources,dc:resolveSpellDC(actor,sc.spellDC,sc.ability,[],true).total};
}
export function boomingBlastSaves(actor:Combatant,spell:SpellEntry,dc:number,state:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,roll:DieRoller){
 const area=resolveSpellArea(spell,actor,undefined,20,encounter,tiles);
 if(!area||!isBoomingBlast(spell))return [];
 return spellAreaTargets(area,state,actor.id).filter(t=>t.side!==actor.side&&!t.mergedFamiliar).map(t=>{
  if(spellEffectImmunity(t,spell).length||explicitConditionImmunity(t,{name:'Frightened'}))return {id:t.id,name:t.name,degree:undefined,value:0};
  const save=resolveSpellSave(actor,t,spell,'will',roll(20),dc);
  return {id:t.id,name:t.name,degree:save.degree,value:save.degree==='criticalFailure'?2:save.degree==='failure'?1:0};
 });
}
export function applyBoomingBlastFear(state:Combatant[],casterId:string,results:ReturnType<typeof boomingBlastSaves>):Combatant[]{
 if(!state.some(c=>c.id===casterId&&!c.defeated&&c.currentHp>0))return state;
 return state.map(c=>{
  const result=results.find(r=>r.id===c.id);
  if(!result?.value||c.defeated||explicitConditionImmunity(c,{name:'Frightened'}))return c;
  const current=Math.max(0,...c.conditions.filter(k=>k.name==='Frightened').map(k=>k.value??1));
  return current>=result.value?c:{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Frightened',value:result.value})};
 });
}
