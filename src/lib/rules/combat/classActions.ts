import type { Combatant, GridTile, ImportedFeat, DegreeOfSuccess, WeaponAttack } from '../../../types/pf2e';
import { cannotAct,hasCondition,addOrUpdateCondition,removeCondition } from './conditionState';
import { getPf2eDistanceFt3D } from './gridGeometry';
import { checkLineAndCover } from './visibility';
import { resolveCombatSkillCheck,statusPenalty } from './statistics';
import { consumeGuidance,guidanceBonus,vulnerabilityChoices } from '../../playerRules';
import { medicineChoices,resolveMedicineRecovery } from '../resolution/recovery';
import { evaluateDegreeOfSuccess,getLevelDC } from '../../pf2eRules';
import type { DieRoller } from '../resolution/checks';

type RageMode=NonNullable<Combatant['rageDamageMode']>;
/** Keep action debit in the common dispatcher; preparation captures the
 * original temporary HP cooldown before spending Quick-Tempered. */
export function planRage(actor:Combatant,free:boolean,canPay:boolean){
 if(cannotAct(actor)||hasCondition(actor,'Raging')||hasCondition(actor,'Fatigued')||
    (free?!actor.quickTemperAvailable:!canPay))return undefined;
 return {rageTemp:(actor.rageTempCooldown??0)>0?0:Math.max(0,actor.level+(actor.conMod??0))};
}
export function applyRage(state:Combatant[],actorId:string,rageTemp:number,mode:RageMode,damageType?:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,quickTemperAvailable:false,rageDamageMode:mode,rageDamageType:damageType,
  tempHp:Math.max(c.tempHp,rageTemp),rageTempHp:rageTemp>0&&rageTemp>=c.tempHp,
  conditions:addOrUpdateCondition(c.conditions,{name:'Raging',durationRounds:10})}:c);
}
export function rageNeedsChoice(actor:Combatant):boolean{
 return [actor.playerSubclass,...(actor.playerSpecials??[])].join(' ').toLowerCase().includes('spirit');
}

type MedicineTier=ReturnType<typeof medicineChoices>[number];
type MedicinePlan={ok:false;reason:'untrained'|'range'|'immune'|'invalid-tier'}|{ok:true;tiers:MedicineTier[];tier?:MedicineTier};
/** Existing Battle Medicine range, training and per-medic immunity policy. */
export function planBattleMedicine(actor:Combatant,ally:Combatant,chosenDC?:number):MedicinePlan{
 const tiers=medicineChoices(actor.skillRanks?.medicine??2);
 if(!tiers.length)return {ok:false,reason:'untrained'};
 if(ally.id!==actor.id&&getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,ally.x,ally.y,ally.zFt)>5)return {ok:false,reason:'range'};
 if(actor.battleMedicineUsedOn.includes(ally.id))return {ok:false,reason:'immune'};
 const tier=tiers.find(t=>t.dc===chosenDC);
 if(chosenDC!==undefined&&!tier)return {ok:false,reason:'invalid-tier'};
 return {ok:true,tiers,tier};
}
export function battleMedicineModifier(actor:Combatant):number{
 return resolveCombatSkillCheck(actor,'medicine',[{source:'guidance',type:'status',value:guidanceBonus(actor.conditions)}]).total;
}
export function resolveBattleMedicine(mod:number,tier:MedicineTier,roll:DieRoller){
 const result=resolveMedicineRecovery(mod,tier,roll);
 return {...result,heal:Math.max(0,result.hp),hurt:Math.max(0,-result.hp)};
}
export function recordBattleMedicine(state:Combatant[],actorId:string,allyId:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,battleMedicineUsedOn:[...c.battleMedicineUsedOn,allyId]}:c);
}

const flourishKeys=['hunted_shot','flurry_of_blows','vicious_swing','slam_down'];
const attackKeys=['vicious_swing','double_slice','slam_down','intimidating_strike','hunted_shot','flurry_of_blows','confident_finisher','spellstrike'];
export function legacyClassActivityRestrictions(actor:Combatant,feat:ImportedFeat){
 const key=feat.combatActionKey??'';
 const flourish=flourishKeys.includes(key)||(feat.traits??[]).includes('flourish');
 const reason=flourish&&actor.flourishUsed?'flourish':actor.finisherUsed&&attackKeys.includes(key)?'finisher':undefined;
 return {flourish,reason};
}
export function viciousSwingDice(level:number):number{
 return level>=18?3:level>=10?2:1;
}
export function canConfidentFinisher(actor:Combatant,weapon:WeaponAttack):boolean{
 return hasCondition(actor,'Panache')&&weapon.traits.some(t=>['agile','finesse'].includes(t));
}
export function finishConfidentFinisher(state:Combatant[],actorId:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,finisherUsed:true,conditions:removeCondition(c.conditions,'Panache')}:c);
}

export function canDeviseStratagem(actor:Combatant,target:Combatant,round:number,tileMap:Map<string,GridTile>):boolean{
 return actor.devisedRound!==round&&!checkLineAndCover(actor.x,actor.y,target.x,target.y,tileMap).blocked;
}
export function applyDevisedStratagem(state:Combatant[],actorId:string,targetId:string,round:number,natural:number):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,devisedRoll:natural,devisedTargetId:targetId,devisedThisTurn:true,
  devisedRound:round,stratagemMode:c.className?.toLowerCase()==='investigator'?'pending':'attack',stratagemUseInt:true}:c);
}

export function planExploitVulnerability(actor:Combatant,target:Combatant,round:number,tileMap:Map<string,GridTile>){
 if(actor.exploitRound===round||checkLineAndCover(actor.x,actor.y,target.x,target.y,tileMap).blocked)return {kind:'unavailable'} as const;
 const lore=(actor.lores??[]).find(l=>/esoteric/i.test(l.name));
 if(!lore)return {kind:'manual'} as const;
 return {kind:'ready',mod:lore.modifier-statusPenalty(actor,'skill-mental'),dc:getLevelDC(target.level)} as const;
}
export function resolveExploitVulnerability(actor:Combatant,target:Combatant,plan:Extract<ReturnType<typeof planExploitVulnerability>,{kind:'ready'}>,roll:DieRoller){
 const nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat+plan.mod,plan.dc);
 return {nat,degree,choices:vulnerabilityChoices(actor.level,degree,target.weaknesses??[])};
}
export function applyExploitAttempt(state:Combatant[],actorId:string,round:number,degree:DegreeOfSuccess):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,exploitRound:round,exploitedVulnerability:undefined,
  conditions:degree==='criticalFailure'?addOrUpdateCondition(c.conditions,{name:'Off-Guard',durationRounds:1,expiresAt:'start'}):c.conditions}:c);
}
