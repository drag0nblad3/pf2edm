import type {Combatant,EnemyAbility} from '../../../types/pf2e';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import type {ReviewedSaveAbility,SaveAbilityGeometry} from './reviewedSaveAbility';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateSaveProfile} from '../core/creatureTemplate';

const rootId='pathfinder-monster-core:9InGpxq5xbbHaL9f';
const occurrence=rootId+'/item:mdqK7RuSjtezVyS8';
const linkedId='bestiary-effects:Qomp2EujVCbzJb4X';
export const FILTH_WAVE_ACTION='monster-save:'+rootId+'/filth-wave';
const text='Frequency once per minute\n\n\nEffect The sewer ooze unleashes a wave of filth, covering all creatures in a @Template[emanation|distance:20]. Each creature in the area must succeed at a @Check[reflex|dc:17|options:area-effect,damaging-effect] save or take @Damage[1d4[acid]|options:area-damage] damage and take a –10-foot penalty to its Speeds for 1 minute (on a critical failure, the creature also falls @UUID[Compendium.pf2e.conditionitems.Item.Prone]).\n\nA creature can spend an Interact action to clean someone off, decreasing the Speed penalty by 5 feet with each action.\n\n@UUID[Compendium.pf2e.bestiary-effects.Item.Effect: Filth Wave]';
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ');
export const filthWavePenalty:CompiledEffectDefinition={
 source:{id:linkedId,kind:'creature',name:'Effect: Filth Wave',origin:occurrence},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[{id:linkedId+'/rule:0',kind:'modifier',selectors:['all-speeds'],type:'untyped',value:-10,predicate:{all:[]},requiresEffectTraits:false}]
};
/** Reviewed exact linked-effect row. The same encounter template projection
 * adjusts the save and limited-use damage; recovery and duration stay unchanged. */
export function bindPublishedPenaltySave(actor:Combatant,id:string,g:SaveAbilityGeometry):ReviewedSaveAbility|undefined{
 if(id!==FILTH_WAVE_ACTION)return;
 const placed=ownedEnemyPlacement(actor,g.encounter),root=lookupCreature(rootId);
 if(!placed||!root||placed.compendiumId!==rootId)return;
 const projection=projectEnemyTemplate(actor,g.encounter,root.level);
 if(!projection)return;
 const {effective,template}=projection;
 const rows=root.abilities.filter(a=>a.name==='Filth Wave'&&a.action==='action'&&a.actions===1&&!a.traits.length&&normalize(a.text)===normalize(text));
 if(rows.length!==1)return;
 const owned=(a:EnemyAbility[]|undefined)=>a?.filter(x=>x.name==='Filth Wave'&&x.ruleSlug==='filth-wave'&&x.type==='manual'&&x.actions===1&&!x.traits?.length&&normalize(x.description)===normalize('Published rule (manual unless separately automated): '+text))??[];
 const live=owned(actor.abilities),authored=owned(effective.abilities);
 if(live.length!==1||authored.length!==1||JSON.stringify(live[0])!==JSON.stringify(authored[0]))return;
 const frequency={kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:10}} as const;
 const {dc,damage}=templateSaveProfile(template,17,[{formula:'1d4',type:'acid'}],frequency);
 const formula=damage[0].formula;
 return {id,source:{id,kind:'creature',name:'Filth Wave',origin:rootId},revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
 fingerprint:JSON.stringify(template!=='none'?[occurrence,text,filthWavePenalty,template,dc,formula]:[occurrence,text,filthWavePenalty]),creatureId:placed.id,nativeAbility:live[0],review:'complete',frequency,
 actions:1,traits:[],save:'reflex',dc,magical:false,target:{kind:'area',shape:'emanation',rangeFt:20,sizeFt:20,includeOrigin:false},damage,
 outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:1,conditions:[{name:'Prone'}]}},
 timedPenalty:{definition:structuredClone(filthWavePenalty),degrees:['failure','criticalFailure']}};
}
