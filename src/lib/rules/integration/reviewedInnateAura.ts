import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {publishedEnemyInnateAura,publishedInnateSpellFact} from '../../monsterSpells';
import {projectEnemyTemplate} from '../../pf2eRules';
import {validCreatureTemplate,creatureTemplateModifier} from '../core/creatureTemplate';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import type {AbilityFrequency} from './abilityResources';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source:RuleSource={id:'spells:7ZinJNzxq0XF0oMx',kind:'spell',name:'Bane',origin:'archive@'+revision,edition:'remaster'};
const child:RuleSource={id:'spell-effects:UTLp7omqsiC36bso',kind:'spell',name:'Spell Effect: Bane',origin:'archive@'+revision,edition:'remaster'};
const fingerprint='da34f3490d0a2f91a2775878c30c5a0484a6d41ad169442fa8cf54091a0eaa81';
const referenceId=source.id+'/description/ref:'+child.id;
/** Exact owned spell occurrence; the current encounter independently
 * verifies placement and weak/elite scaling at activation and restoration. */
export function ownedInnateAura(actor:Combatant,encounter?:CombatEncounterData):{key:string;frequency:AbilityFrequency;counteractModifier:number;review:ReviewedPaidAuraCast}|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==revision||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId||!validCreatureTemplate(actor.effectiveCreatureTemplate))return;
 const fact=publishedInnateSpellFact(root.parentId,'Bane'),expected=publishedEnemyInnateAura(root.parentId,'Bane');
 if(!fact||!expected)return;
 const dc=fact.dc+creatureTemplateModifier(actor.effectiveCreatureTemplate);
 const rows=actor.abilities?.filter(a=>a.name===expected.name)??[];
 const matches=(row:typeof expected)=>row.name===expected.name&&row.actions===2&&row.type==='manual'&&row.dc===dc&&row.description===expected.description&&row.rangeFt===0&&JSON.stringify(row.traits)===JSON.stringify(expected.traits);
 if(rows.length!==1||!matches(rows[0]))return;
 if(encounter){
  const projection=projectEnemyTemplate(actor,encounter);
  if(!projection||projection.placed.compendiumId!==root.parentId||projection.effective.abilities.filter(matches).length!==1)return;
 }
 const spell:SpellEntry={id:'innate-'+fact.itemId,publishedSpellSourceId:source.id,name:source.name,rank:1,actions:2,tradition:'innate',isInnate:true,innateUsesPerDay:1,targetType:'emanation',rangeFt:0,areaRadiusFt:10,saveType:'will',traits:[...expected.traits!],description:expected.description,ruleStatus:'automated'};
 const review:ReviewedPaidAuraCast={spell,saveDC:dc,durationSeconds:60,counteractPolicy:'opposing-bless',
  definition:{occurrence:{source,revision,path:'system.description.value'},sourceFingerprint:'6ec112a42ad8f1fc174c0604a56836b80aa7ba416fdf857604d27ea7cd3ac8d2',rawFingerprint:'aa17d646c36272b87eaf8dbe1132600948adb3f229c277ccfdacfb476dd5d2b9',reviewId:'bane-description-save-gate-v1',radiusFt:10,growth:{expandFt:10,maximumRadiusFt:100,frequency:'once-per-round'},immunityTraits:['mental'],saveGate:{save:'will',traits:spell.traits!,timing:'initial-and-expansion'},policy:'native-creature-sides-active-combatants',effects:[{target:{documentId:child.id,fingerprint,referenceId,identity:'reviewed-name'},affects:'enemies',includesSelf:false,events:['enter'],removeOnExit:true}]},
  bindings:[{referenceId,fingerprint,revision,definition:{source:child,duration:{kind:'until-removed'},members:[{id:child.id+'/rule:0',kind:'modifier',selectors:['attack'],type:'status',value:-1,predicate:{all:[]},requiresEffectTraits:false}]}}]};
 return {key:'innate:'+fact.itemId,counteractModifier:fact.attack+creatureTemplateModifier(actor.effectiveCreatureTemplate),frequency:{kind:'scope',scope:'day',limit:1},review};
}
