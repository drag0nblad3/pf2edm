import type {Combatant,ImportedFeat,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements} from '../../playerRules';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {availableBlastJunction,blastJunctionDie} from './kineticistJunctions';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';
import type {AbilityClock} from './abilityResources';

export const BLAZING_WAVE='kineticist:blazing-wave';
export const HAIL_OF_SPLINTERS='kineticist:hail-of-splinters';
export type AreaImpulseKind='blazing-wave'|'hail-of-splinters';
const profiles={
 'blazing-wave':{id:BLAZING_WAVE,name:'Blazing Wave',level:4,element:'fire',type:'fire'},
 'hail-of-splinters':{id:HAIL_OF_SPLINTERS,name:'Hail of Splinters',level:1,element:'wood',type:'piercing'},
} as const;
function impulseSource(kind:AreaImpulseKind){
 const p=profiles[kind],row=lookupCompendiumFeat(p.name);
 if(!row?.sourceId||row.l!==p.level||row.c!=='class'||row.a!=='2'||![p.element,'impulse','overflow','kineticist','primal'].every(t=>row.t.includes(t))||isDniFeat(row.n,row.sourceId))return;
 return row;
}
export function ownedAreaImpulseKind(feat:ImportedFeat):AreaImpulseKind|undefined{
 return (Object.keys(profiles) as AreaImpulseKind[]).find(kind=>{
  const source=impulseSource(kind);
  return !!source&&feat.category==='Class'&&feat.publishedFeatSourceId===source.sourceId;
 });
}
export function isBlazingWaveFeat(feat:ImportedFeat){return ownedAreaImpulseKind(feat)==='blazing-wave';}
export function areaImpulseDefinition(actor:Combatant,kind:AreaImpulseKind,clock:AbilityClock):OwnedSaveAbility|undefined{
 const p=profiles[kind],source=impulseSource(kind);
 if(!source||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||actor.level<p.level||!actor.kineticAuraActive||
 !knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(p.element)||
 actor.feats?.filter(f=>ownedAreaImpulseKind(f)===kind&&f.level<=actor.level).length!==1||
 cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||actor.freeHands===0||!Number.isSafeInteger(actor.classDC)||actor.classDC!<=0)return;
 const junction=availableBlastJunction(actor,p.element,p.type,2,clock);
 const splinters=kind==='hail-of-splinters',dice=1+Math.floor((actor.level-1)/2);
 const bleed=dice+'d4';
 const outcomes:SpellSaveOutcomes=splinters?{
  criticalSuccess:{damageMultiplier:0,conditions:[]},
  success:{damageMultiplier:0.5,conditions:[],persistent:[{type:'bleed',formula:bleed,persistentMultiplier:0.5}]},
  failure:{damageMultiplier:1,conditions:[],persistent:[{type:'bleed',formula:bleed}]},
  criticalFailure:{damageMultiplier:2,conditions:[],persistent:[{type:'bleed',formula:bleed,persistentMultiplier:2}]},
 }:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[{name:'Prone'}]}};
 return {owner:'player',id:p.id,source:{id:p.id,kind:'feat',name:source.n,origin:source.sourceId},frequency:'unlimited',actions:2,traits:[p.element,'impulse','kineticist','primal','manipulate','overflow'],save:'reflex',dc:actor.classDC!,magical:true,target:{kind:'area',shape:'cone',rangeFt:30,sizeFt:30,includeOrigin:false},damage:[{formula:splinters?dice+'d4':(4+Math.floor((actor.level-4)/2))+'d'+blastJunctionDie(6,junction),type:p.type}],outcomes,...(junction==='fire'||junction==='wood'?{impulseJunction:junction}:{})};
}
export function blazingWaveDefinition(actor:Combatant,clock:AbilityClock){return areaImpulseDefinition(actor,'blazing-wave',clock);}
