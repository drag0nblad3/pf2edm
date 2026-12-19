import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {RandomSource,Json} from '../core/contracts';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import type {EffectGroup} from '../effects/effectGroups';
import {planReviewedAuraMembership,type ReviewedAuraApplication} from './reviewedAuraMembership';

export type AuraSaveResult={recipientId:string;natural:number;total:number;degree:'criticalSuccess'|'success'|'failure'|'criticalFailure'};
const failed=(r:AuraSaveResult)=>r.degree==='failure'||r.degree==='criticalFailure';
/** The existing membership planner owns area, creature side, immunity and
 * line of effect. Saves run only at the declared initial and expansion
 * boundaries. Leaving/reentering never rolls or clears a previous failure. */
export function auraSaveCandidates(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,groups:readonly EffectGroup[],app:ReviewedAuraApplication,nowSeconds?:number):string[]{
 if(!app.definition.saveGate||!app.saveGate)return [];
 const allIds=[...new Set([...app.saveGate.affectedIds,...actors.map(a=>a.id)])];
 const eligible=planReviewedAuraMembership(actors,encounter,tiles,groups,{...app,saveGate:{...app.saveGate,affectedIds:allIds}},nowSeconds);
 if(eligible.issues.length)throw Error(eligible.issues[0].message);
 return [...new Set([...eligible.enter,...eligible.retained].map(m=>m.recipientId))].filter(id=>!app.saveGate!.affectedIds.includes(id)).sort();
}
export function applyAuraSaveResults(app:ReviewedAuraApplication,results:readonly AuraSaveResult[]):ReviewedAuraApplication{
 if(!app.saveGate){if(results.length)throw Error('Ungated aura cannot retain save results');return app;}
 if(!Array.isArray(results)||new Set(results.map(r=>r.recipientId)).size!==results.length||results.some(r=>!r.recipientId||app.saveGate!.affectedIds.includes(r.recipientId)||!Number.isSafeInteger(r.natural)||r.natural<1||r.natural>20||!Number.isSafeInteger(r.total)||!['criticalSuccess','success','failure','criticalFailure'].includes(r.degree)))throw Error('Invalid aura save results');
 return {...app,saveGate:{...app.saveGate,affectedIds:[...app.saveGate.affectedIds,...results.filter(failed).map(r=>r.recipientId)].sort()}};
}
export function validateAuraSaveRecipients(actors:readonly Combatant[],originId:string,results:readonly AuraSaveResult[]){
 const origin=actors.find(a=>a.id===originId);
 if(!origin||results.some(r=>!actors.some(a=>a.id===r.recipientId&&(a.side==='enemy')!==(origin.side==='enemy'))))throw Error('Unknown or allied aura save recipient');
}
export function decodeAuraSaveResults(value:Json|undefined):AuraSaveResult[]{
 if(!Array.isArray(value))throw Error('Missing aura save results');
 return value.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==4||typeof row.recipientId!=='string'||typeof row.natural!=='number'||typeof row.total!=='number'||!['criticalSuccess','success','failure','criticalFailure'].includes(String(row.degree)))throw Error('Malformed aura save result');
  return {recipientId:row.recipientId,natural:row.natural,total:row.total,degree:row.degree as AuraSaveResult['degree']};
 });
}
export function rollAuraSaves(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,groups:readonly EffectGroup[],app:ReviewedAuraApplication,clock:CompiledEffectClockContext,random:RandomSource):AuraSaveResult[]{
 const d=app.definition.saveGate,gate=app.saveGate;
 if(!d||!gate)return [];
 const origin=actors.find(a=>a.id===app.originId);
 if(!origin)throw Error('Missing aura source actor');
 const roll=dieRollerFromRandom(random);
 return auraSaveCandidates(actors,encounter,tiles,groups,app,clock.nowSeconds).map(recipientId=>{
  const target=actors.find(a=>a.id===recipientId)!;
  const natural=checkedDie(roll,20);
  const check=resolveRolledEffectSave(target,d.save,natural,gate.dc,d.traits,[],origin.traits,{effectClock:clock,magical:true,hostileEffect:true,originId:origin.id});
  return {recipientId,natural,total:check.rollTotal,degree:check.degree};
 });
}
