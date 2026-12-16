import type {Combatant,ImportedFeat,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {isDniFeat} from '../../compendium/contentDni';
import {knownKineticElements} from '../../playerRules';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {availableBlastJunction,blastJunctionDie} from './kineticistJunctions';
import type {OwnedSaveAbility} from './reviewedSaveAbilityDefinition';
import type {AbilityClock} from './abilityResources';

export const BLAZING_WAVE='kineticist:blazing-wave';
function blazingWaveSource(){
 const row=lookupCompendiumFeat('Blazing Wave');
 if(!row?.sourceId||row.l!==4||row.c!=='class'||row.a!=='2'||!['fire','impulse','overflow','kineticist','primal'].every(t=>row.t.includes(t))||isDniFeat(row.n,row.sourceId))return;
 return row;
}
export function isBlazingWaveFeat(feat:ImportedFeat){
 const source=blazingWaveSource();
 return !!source&&feat.category==='Class'&&feat.publishedFeatSourceId===source.sourceId;
}
export function blazingWaveDefinition(actor:Combatant,clock:AbilityClock):OwnedSaveAbility|undefined{
 const source=blazingWaveSource();
 if(!source||actor.side!=='pc'||actor.masterCombatantId||actor.className!=='Kineticist'||actor.level<4||!actor.kineticAuraActive||
 !knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes('fire')||
 actor.feats?.filter(f=>isBlazingWaveFeat(f)&&f.level<=actor.level).length!==1||
 cannotAct(actor)||hasCondition(actor,'Grabbed')||hasCondition(actor,'Restrained')||actor.freeHands===0||!Number.isSafeInteger(actor.classDC)||actor.classDC!<=0)return;
 const junction=availableBlastJunction(actor,'fire','fire',2,clock);
 const outcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[{name:'Prone'}]}};
 return {owner:'player',id:BLAZING_WAVE,source:{id:BLAZING_WAVE,kind:'feat',name:source.n,origin:source.sourceId},frequency:'unlimited',actions:2,traits:['fire','impulse','kineticist','primal','manipulate','overflow'],save:'reflex',dc:actor.classDC!,magical:true,target:{kind:'area',shape:'cone',rangeFt:30,sizeFt:30,includeOrigin:false},damage:[{formula:(4+Math.floor((actor.level-4)/2))+'d'+blastJunctionDie(6,junction),type:'fire'}],outcomes,...(junction==='fire'?{impulseJunction:'fire' as const}:{})};
}
