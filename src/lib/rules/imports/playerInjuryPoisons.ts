import {lookupEquipment} from '../../equipmentCompendium';
import type {ReviewedAfflictionOperations} from '../integration/afflictionComposition';

/** Reviewed staged poison: dice ids ('d4', '2d8') are poison damage, the
 * rest are conditions held for the stage. */
export function lowVenomReview(s:{slug:string;rounds:number;stages:readonly (readonly string[])[]}):ReviewedAfflictionOperations{
 const ids=[...new Set<string>(s.stages.flat())];
 const operations:ReviewedAfflictionOperations['operations']=ids.map(effectId=>{
  if(/^(?:[1-9]\d*)?d(?:4|6|8|10)$/.test(effectId))return {effectId,kind:'damage',formula:effectId.startsWith('d')?'1'+effectId:effectId,damageType:'poison'};
  if(effectId==='confused')return {effectId,kind:'condition',conditionId:effectId,name:'Confused'};
  const ranked=/^(clumsy|enfeebled|stupefied)(-2)?$/.exec(effectId);
  if(ranked){const conditionId=ranked[1];return {effectId,kind:'condition',conditionId,name:conditionId==='clumsy'?'Clumsy':conditionId==='enfeebled'?'Enfeebled':'Stupefied',value:ranked[2]?2:1};}
  if(effectId==='off-guard'||effectId==='fatigued')return {effectId,kind:'condition',conditionId:effectId,name:effectId==='off-guard'?'Off-Guard':'Fatigued'};
  throw Error('Unreviewed venom stage operation');
 });
 return {definition:{id:'poison:'+s.slug,kind:'poison',maximumSeconds:s.rounds*6,stages:s.stages.map(effectIds=>({intervalSeconds:6,effectIds}))},
  effects:operations.map(o=>({effectId:o.effectId,lifetime:o.kind==='damage'?'instant':'stage-bound'})),operations};
}

/** Player injury poisons (alchemical consumables), reviewed against the
 * pinned equipment text. Each is applied to a weapon and delivered by a
 * Strike; the affliction source item is the equipment id itself. */
const injuryPoisons=[
 {id:'equipment:CeKPffF0FaEyhLMp',slug:'spear-frog-poison',level:1,dc:15,rounds:6,stages:[['d4'],['d6','enfeebled']],text:'Saving Throw @Check[fortitude|dc:15]\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage and Enfeebled 1 (1 round)'},
 {id:'equipment:txmX5ghhPS72GKXy',slug:'giant-centipede-venom',level:1,dc:17,rounds:6,stages:[['d4'],['d4','fatigued'],['d4','clumsy','fatigued']],text:'Saving Throw @Check[fortitude|dc:17|showDC:all]\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 1d4 poison damage and @UUID[Compendium.pf2e.conditionitems.Item.Fatigued] (1 round)\n\nStage 3 1d4 poison damage, Clumsy 1, and fatigued (1 round)'},
 {id:'equipment:ScclzFrjyB0YJlrb',slug:'black-adder-venom',level:2,dc:18,rounds:3,stages:[['d4'],['d6'],['d8']],text:'Saving Throw @Check[fortitude|dc:18|showDC:all]\n\nMaximum Duration 3 rounds\n\nStage 1 @Damage[1d4[poison]] damage (1 round)\n\nStage 2 @Damage[1d6[poison]] damage (1 round)\n\nStage 3 @Damage[1d8[poison]] damage (1 round)'},
 {id:'equipment:aZm1x9tpvBAT8YCd',slug:'cytillesh-oil',level:3,dc:19,rounds:4,stages:[['d8'],['d10'],['2d8']],text:'Saving Throw @Check[fortitude|dc:19|showDC:all]\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d8[poison]] damage (1 round)\n\nStage 2 @Damage[1d10[poison]] damage (1 round)\n\nStage 3 @Damage[2d8[poison]] damage (1 round)'},
 {id:'equipment:qQqAY59NgGNoy2xr',slug:'graveroot',level:3,dc:19,rounds:4,stages:[['d8'],['d10','stupefied'],['2d6','stupefied-2']],text:'Saving Throw @Check[fortitude|dc:19|showDC:all]\n\nMaximum Duration 4 rounds\n\nStage 1 @Damage[1d8[poison]] damage (1 round)\n\nStage 2 @Damage[1d10[poison]] damage and Stupefied 1 (1 round)\n\nStage 3 @Damage[2d6[poison]] damage and Stupefied 2 (1 round)'},
 {id:'equipment:xAgcrpDlBU77FNlf',slug:'essence-of-mandragora',level:4,dc:21,rounds:6,stages:[['d6','stupefied'],['d6','confused','stupefied'],['2d6','confused','stupefied']],text:'Saving Throw @Check[fortitude|dc:21]\n\nMaximum Duration 6 rounds\n\nStage 1 @Damage[1d6[poison]] damage and Stupefied 1 (1 round)\n\nStage 2 1d6 poison damage, @UUID[Compendium.pf2e.conditionitems.Item.Confused], and stupefied 1 (1 round)\n\nStage 3 @Damage[2d6[poison]] damage, confused, and stupefied 1 (1 round)'},
] as const;
/** The reviewed affliction of an owned injury poison, by equipment id. */
export function playerInjuryPoison(equipmentId:string){
 const p=injuryPoisons.find(x=>x.id===equipmentId),r=p&&lookupEquipment(p.id);
 if(!p||!r||r.l!==p.level||!r.t.includes('injury')||!r.t.includes('poison')||!r.t.includes('alchemical')||!r.d.endsWith(p.text))return;
 return {source:{rootId:'equipment',itemId:p.id,slug:p.slug},save:'fortitude' as const,dc:p.dc,review:lowVenomReview(p),traits:['poison'] as readonly string[],sourceLevel:p.level,originTraits:[] as string[]};
}
export const isPlayerInjuryPoison=(equipmentId:string|undefined)=>!!equipmentId&&!!playerInjuryPoison(equipmentId);
