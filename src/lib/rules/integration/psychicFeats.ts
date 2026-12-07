import {inheritedResistance} from '../imports/inheritedResistance';
import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {validateSpellPoint} from './spellTargeting';
import {resolveSpellDC} from './spellChecks';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {isPsychicMainCaster} from '../spellcasting/psychicCantrips';
import {roundUseIssue,spendRoundUse} from './abilityResources';
const burstKey='feats:ryBj7phZqASQSEjV';

type FeatOwner=Partial<Pick<Combatant,'className'|'side'|'level'|'feats'|'psychicPsyche'|'conditions'>>;
export function ownsPsychicFeat(a:FeatOwner,name:string,minLevel:number):boolean{
 return a.side==='pc'&&a.className?.trim().toLowerCase()==='psychic'&&(a.level??0)>=minLevel&&
 !!a.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name.toLowerCase()&&f.level<=a.level!);
}
/** feats:UtRW3hYBTFG8HQLh. Dynamic, never baked into the character's sheet IWR. */
export function mentalBufferResistance(a:FeatOwner):number{
 return inheritedResistance({...a,conditions:a.conditions??[]},'feats:UtRW3hYBTFG8HQLh');
}
export type PsiBurstMode='bludgeoning'|'mental';
export function canPsiBurst(a:Combatant,round:number,encounterId:string):boolean{
 return ownsPsychicFeat(a,'Psi Burst',2)&&!!a.psychicPsyche?.activeTurns&&!roundUseIssue(a,burstKey,{encounterId,round})&&!cannotAct(a)&&
 !hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing')&&!combatActionRestrictions(a,{id:'feats:ryBj7phZqASQSEjV',traits:['concentrate','mindshift','occult','psyche','psychic']}).length&&
 !hasCondition(a,'Raging');
}
export function planPsiBurst(state:Combatant[],actorId:string,targetId:string,ownerId:string,round:number,mode:PsiBurstMode,encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||a.id!==ownerId||a.side===t.side||t.defeated||!Number.isSafeInteger(round)||round<1||!['bludgeoning','mental'].includes(mode)||!canPsiBurst(a,round,encounter.id)||!validateSpellPoint(a,t,30,encounter,tiles).ok)return;
 const casters=(a.spellcasters??[]).filter(c=>isPsychicMainCaster(a,c));
 if(casters.length!==1||!Number.isSafeInteger(casters[0].spellDC))return;
 const debit=planCombatActionDebit(state,a.id,1);
 if(!debit)return;
 const traits=['concentrate','mindshift','occult','psyche','psychic',...(mode==='mental'?['mental']:[])];
 return {state:applyCombatActionDebit(state,debit).map(c=>c.id===a.id?spendRoundUse(c,burstKey,{encounterId:encounter.id,round}):c),
  dc:resolveSpellDC(a,casters[0].spellDC,casters[0].ability).total,
  save:mode==='mental'?'will' as const:'reflex' as const,traits,damageType:mode,dice:Math.ceil(a.level/2)};
}
