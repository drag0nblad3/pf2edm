// Resolve only the exact selected-skill path, never arbitrary injected
// property traversal. A trusted choice record is tied to the owned source
// instance; allowed skills must be established by its reviewed ChoiceSet.
import {compileDerived} from './derived-state.mjs';
export const selectedSkillPath='system.skills.{item|flags.system.rulesSelections.skill}.rank';
export const standardSkills=Object.freeze(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery']);
/** @param {Record<string, any>} rule
 * @param {Map<string,any>} bindings
 * @param {Map<string,string>} options
 * @param {{ownerId?:string,sourceInstanceId?:string,choice?:{ownerId:string,sourceInstanceId:string,flag:string,value:string,confirmed:boolean},allowedSkills?:Set<string>,flag?:string}} [context]
 */
export function compileSelectedSkill(rule,bindings,options,{ownerId,sourceInstanceId,choice,allowedSkills,flag='skill'}={}){
 const reject=code=>({status:'unsupported',code});
 if(!['skill','skillOne','skillTwo'].includes(flag)||rule?.key!=='ActiveEffectLike'||rule.path!==('system.skills.{item|flags.system.rulesSelections.'+flag+'}.rank'))return reject('unsupported-injection');
 if(rule.ignored===true)return {status:'disabled'};
 if(typeof ownerId!=='string'||!ownerId||typeof sourceInstanceId!=='string'||!sourceInstanceId||
    choice?.ownerId!==ownerId||choice?.sourceInstanceId!==sourceInstanceId||choice?.flag!==flag||
    choice?.confirmed!==true||!(allowedSkills instanceof Set)||!standardSkills.includes(choice.value)||!allowedSkills.has(choice.value))
   return reject('unverified-skill-choice');
 const path='system.skills.'+choice.value+'.rank';
 if(bindings.get(path)?.kind!=='rank')return reject('unbound-rank-slot');
 return compileDerived({...rule,path},bindings,options);
}
