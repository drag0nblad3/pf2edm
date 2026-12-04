import type {Combatant,GridTile} from '../../../types/pf2e';
import {getPf2eDistanceFt3D,checkLineAndCover,getEffectiveSave} from '../../combatEngine';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {baneAffected,withinSpellAura} from '../../playerRules';
import type {DieRoller} from '../resolution/checks';
export function planBaneSaves(caster:Combatant,combatants:Combatant[],radius:number,dc:number,previous:string[],tileMap:Map<string,GridTile>,roll:DieRoller){
 const checks=combatants.filter(c=>c.side==='enemy'&&!c.defeated&&!previous.includes(c.id)&&!c.immunities?.includes('mental')&&withinSpellAura(radius,getPf2eDistanceFt3D(caster.x,caster.y,caster.zFt,c.x,c.y,c.zFt),checkLineAndCover(caster.x,caster.y,c.x,c.y,tileMap).blocked)).map(c=>{
  const nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat+getEffectiveSave(c,'will'),dc);
  return {id:c.id,name:c.name,degree,failed:degree==='failure'||degree==='criticalFailure'};
 });
 return {checks,affected:baneAffected(previous,checks)};
}
export function auraExpansion(caster:Combatant,name:'Bless Aura'|'Bane Aura',round:number){
 const aura=caster.conditions.find(c=>c.name===name);
 if(!aura||aura.sustainedRound===round)return;
 return {radius:(aura.auraRadiusFt??(name==='Bless Aura'?15:10))+10,dc:aura.spellDC??0,previous:aura.affectedIds??[]};
}
export function applyAuraExpansion(state:Combatant[],actorId:string,name:'Bless Aura'|'Bane Aura',radius:number,round:number,affected?:string[]){
 return state.map(c=>c.id===actorId?{...c,conditions:c.conditions.map(k=>k.name===name?{...k,auraRadiusFt:radius,sustainedRound:round,affectedIds:affected}:k)}:c);
}
