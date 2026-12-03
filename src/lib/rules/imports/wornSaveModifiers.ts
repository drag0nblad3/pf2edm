import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {NumericModifier} from '../resolution/modifiers';
import {effectTraitScope} from './effectTraitScope';
import {translatePredicate} from './foundryTranslation.mjs';
import {explicitRuneTier} from './equipmentProvenance';
import type {WornSaveModifier} from './wornItemModifiers';
import raw from '../../../data/compendium/runtime-worn-save-rules.json';

const domain=['fear','emotion','mental','light','visual','detection','revelation','scrying','illusion'];
const byId=new Map(raw.records.map(r=>[r.id,r]));

/** Reintroduce an explicitly included resilient bonus as a typed candidate,
 * so worn items and situational modifiers compete rather than double-count.
 * Old encounter saves without proven provenance retain their existing total. */
export function wornSaveModifiers(actor:Pick<Combatant,'id'|'wornSaveState'>,save:SaveKey,traits?:readonly string[]){
 const state=actor.wornSaveState;
 const candidates:NumericModifier[]=[],issues:RuleIssue[]=[];
 const included=explicitRuneTier(state?.resilient);
 if(included===undefined||!Array.isArray(state?.sourceIds))return {included:0,candidates,issues};
 if(included)candidates.push({source:'armor:resilient',type:'item',value:included});
 const scope=effectTraitScope(traits,domain);
 for(const id of new Set(state.sourceIds)){
  const record=byId.get(id);
  if(!record){issues.push({code:'unknown-worn-save-source',ruleId:id,message:'Unverified worn save source'});continue;}
  const source:RuleSource={id:record.id,kind:'item',name:record.name,origin:'foundryvtt/pf2e@'+raw.revision+':'+record.file};
  for(const modifier of record.saveModifiers as WornSaveModifier[]){
   if(!modifier.selectors.includes(save)&&!modifier.selectors.includes('saving-throw'))continue;
   const occurrence=record.id+'/rule:'+modifier.index+(modifier.variant?'/'+modifier.variant:'');
   if(modifier.predicate.length){
    if(traits===undefined)continue; // static DC or unbound effect context
    const translated=translatePredicate(modifier.predicate,scope.options);
    if(translated.status!=='candidate'||!isPredicate(translated.predicate)){
     issues.push({code:'unbound-worn-save-predicate',ruleId:occurrence,message:'Unsupported effect trait predicate'});continue;
    }
    const ctx:RuleContext={actorId:actor.id,targetIds:[],source,actionId:'check:save',traits:{},facts:{},options:scope.activeOptions};
    if(!matchesPredicate(translated.predicate,ctx))continue;
   }
   candidates.push({source:occurrence,type:modifier.type,value:modifier.value});
  }
 }
 return {included,candidates,issues};
}
