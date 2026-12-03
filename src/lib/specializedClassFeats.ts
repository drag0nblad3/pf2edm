import type { Combatant, ConditionInstance, DegreeOfSuccess, WeaponAttack } from '../types/pf2e';
import { hasFeat } from './classFeatCombat';
import { weaponReady } from './playerRules';
export function overdriveOutcome(actor:Combatant,degree:DegreeOfSuccess,cooldownRoll:number):{conditions:ConditionInstance[];damage:number}{
 const old=actor.conditions.find(c=>c.name==='Overdrive'),rest=actor.conditions.filter(c=>c.name!=='Overdrive'&&c.name!=='Overdrive Cooldown');
 if(degree==='criticalFailure')return {conditions:[...rest,{name:'Overdrive Cooldown',durationRounds:Math.max(1,Math.min(4,cooldownRoll)),expiresAt:'start'}],damage:Math.ceil(actor.level/2)};
 if(old&&degree!=='criticalSuccess'&&!(degree==='success'&&old.damageType==='fire'))return {conditions:actor.conditions,damage:0};
 const int=actor.playerAttributes?.int??0,expert=actor.level>=3?1:0;
 const value=degree==='criticalSuccess'?int+expert:degree==='success'?Math.floor(int/2)+expert:1;
 return {conditions:[...rest,{name:'Overdrive',value:Math.max(0,value),damageType:degree==='failure'?'fire':undefined,durationRounds:old?.durationRounds??10,expiresAt:'start'}],damage:0};
}
export function unstableOutcome(natural:number){return {locked:natural<15,damage:natural<=5};}
export function innovationDamageType(actor:Combatant){
 const feat=actor.feats?.find(f=>f.name.toLowerCase()==='variable core');
 const choices=[feat?.extra??'',...(actor.playerSpecials??[])].join(' ').toLowerCase();
 return feat?['acid','cold','electricity'].find(t=>new RegExp('\\b'+t+'\\b').test(choices))??'fire':'fire';
}
export function explodeDice(level:number){return 2+Math.max(0,level-2);}
export function restorationDice(level:number){return Math.ceil(Math.max(1,level)/2);}
export function innovationWeapon(actor:Combatant):WeaponAttack|undefined{
 const selected=(actor.playerSpecials??[]).find(s=>/^weapon innovation:/i.test(s))?.split(':').slice(1).join(':').trim().toLowerCase();
 return selected?actor.weapons.find(w=>w.name.toLowerCase()===selected&&weaponReady(actor,w)):undefined;
}
export function psycheAvailable(actor:Combatant){return !!actor.psychicCastLastTurn&&actor.actionsRemaining===actor.psychicTurnStartActions&&!actor.psychicActionTaken&&!actor.conditions.some(c=>['Unleashed Psyche','Psyche Recovery','Unconscious','Stupefied'].includes(c.name));}
export function psychicSpellDamage(actor:Combatant,rank:number,psychicSource:boolean){return psychicSource&&actor.conditions.some(c=>c.name==='Unleashed Psyche')?2*Math.max(1,rank):0;}
export function mentalBuffer(actor:Pick<Combatant,'level'|'feats'|'conditions'>){return hasFeat(actor,'Mental Buffer')?(actor.conditions.some(c=>c.name==='Unleashed Psyche')?actor.level:Math.max(1,Math.floor(actor.level/2))):0;}
export function eidolonBleed(actor:Combatant,weapon:WeaponAttack,critical:boolean):string|undefined{
 if(actor.companionKind!=='eidolon'||!critical||!hasFeat(actor,'Bloodletting Claws')||weapon.isRanged||!weapon.traits.some(t=>t.toLowerCase()==='unarmed')||!['slashing','piercing'].includes(weapon.damageType))return;
 return '1d6'+(weapon.potency? '+'+weapon.potency:'');
}
export function defendSummonerBonus(actor:Combatant,units:Combatant[],distance:(a:Combatant,b:Combatant)=>number){
 const guard=actor.conditions.find(c=>c.name==='Defend Summoner'),eidolon=guard&&units.find(c=>c.id===guard.sourceId&&!c.defeated&&!c.conditions.some(k=>['Unconscious','Paralyzed','Dying'].includes(k.name)));
 return eidolon&&distance(actor,eidolon)<=Math.max(5,...eidolon.weapons.filter(w=>!w.isRanged).map(w=>w.reachFt))?2:0;
}

export function psiStrikeEffect(actor:Combatant,weapon:WeaponAttack,mental:boolean):ConditionInstance|undefined{
 if(!weaponReady(actor,weapon))return;
 const unleashed=actor.conditions.some(c=>c.name==='Unleashed Psyche');
 return {name:'Psi Strikes',weaponId:weapon.id,damageType:mental?'mental':'force',...(unleashed?{}:{durationRounds:1,expiresAt:'end'})};
}
export function endPsychicPsyche(actor:Combatant):Combatant {
 const old=actor.conditions.find(c=>c.name==='Stupefied');
 const conditions=actor.conditions.filter(c=>!['Unleashed Psyche','Psi Strikes','Psyche Recovery'].includes(c.name));
 if(!old)conditions.push({name:'Stupefied',value:1,durationRounds:2,expiresAt:'start'});
 else if(old.value===1&&old.durationRounds!==undefined&&old.durationRounds<2){
   const i=conditions.indexOf(old);conditions[i]={...old,durationRounds:2};
 }
 return {...actor,justUnleashed:false,conditions:[...conditions,{name:'Psyche Recovery',durationRounds:2,expiresAt:'start'}]};
}
