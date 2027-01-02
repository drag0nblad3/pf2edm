import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {publishedEnemyInnateAura,publishedInnateSpellFact} from '../../monsterSpells';
import {projectEnemyTemplate} from '../../pf2eRules';
import {validCreatureTemplate,creatureTemplateModifier} from '../core/creatureTemplate';
import type {ReviewedPaidAuraCast} from './reviewedAuraCast';
import {creatureRevision as revision} from '../imports/creatureRevision';
import {paidAuraReview} from './compiledSpellAuras';
import type {AbilityFrequency} from './abilityResources';
import type {PreparedAction} from '../core/actionResolver';
import type {InnateCastBinding} from './rootInnateCastStart';
import {BEGIN_CAST} from './beginCast';

/** The casting of that aura, begun on its own so that heroes may answer it. */
export function innateAuraCast(state:readonly Combatant[],action:PreparedAction,encounter:CombatEncounterData):InnateCastBinding|undefined{
 const actor=action.context.actionId===BEGIN_CAST?state.find(c=>c.id===action.context.actorId):undefined,owned=actor&&ownedInnateAura(actor,encounter);
 if(!owned)return;
 const {spell,definition}=owned.review;
 return {spell,stock:{source:definition.occurrence.source,key:owned.key,frequency:'unlimited'},cast:{name:spell.name,rank:spell.rank,dc:owned.review.saveDC!},startOnly:true,ready:()=>true};
}
const BANE='spells:7ZinJNzxq0XF0oMx';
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
 const review=paidAuraReview({id:'innate-'+fact.itemId,publishedSpellSourceId:BANE,name:'Bane',rank:1,actions:2,tradition:'innate',isInnate:true,innateUsesPerDay:1,targetType:'emanation',rangeFt:0,areaRadiusFt:10,saveType:'will',traits:[...expected.traits!],description:expected.description,ruleStatus:'automated'});
 if(!review)return;
 return {key:'innate:'+fact.itemId,counteractModifier:fact.attack+creatureTemplateModifier(actor.effectiveCreatureTemplate),frequency:{kind:'scope',scope:'day',limit:1},review:{...review,saveDC:dc}};
}
