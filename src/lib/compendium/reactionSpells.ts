import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry} from '../../types/pf2e';
import type {Json} from '../rules/core/contracts';
import {findCompiledEntry} from '../rules/imports/compiledEntries';

/** A spell cast as a reaction to damage. It gives its target resistance to what set it off. */
export interface ReactionSpellData {
 /** Only a Strike that hits sets it off. */
 readonly strike?:true;
 /** The damage that sets it off; any when left out. */
 readonly damageTypes?:readonly string[];
 /** Only an attack or a spell sets it off, no other source of damage. */
 readonly attackOrSpell?:true;
 /** The caster alone, the caster and allies within range, or only those allies. */
 readonly target:'self'|'creature'|'ally';readonly rangeFt:number;
 /** The damage it resists, or the types its caster picks one of. */
 readonly resists:readonly string[];readonly chooses?:true;
 readonly exceptMaterials?:readonly string[];
 /** The resistance stays until the target's next turn starts. */
 readonly lasting?:true;
 /** It does nothing against persistent damage the effect leaves behind. */
 readonly initialOnly?:true;
 readonly plusStrength?:true;
 /** The resistance is the caster's level. */
 readonly equalsLevel?:true;
 /** It first teleports its target up to this far, to a square its caster picks. */
 readonly teleport?:{readonly feet:number;/** The square must be nearer to the caster. */readonly closer?:true};
 readonly ranks:readonly {readonly rank:number;readonly value:number}[];
}
/** The compiled entry of a spell cast as a reaction to damage. */
export function reactionSpellOf(sourceId:string|undefined){
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 return action&&effect?.type==='spell.reaction'?{action,data:effect.data as Json as unknown as ReactionSpellData}:undefined;
}
export type AttackResponseData={rangeFt:number}&({kind:'before-ranged-attack';failurePenalty:number;criticalPenalty:number;ranks:{rank:number}[]}|{kind:'after-blood-damage';weakness:number;ranks:{rank:number;formula:string}[]});
export function attackResponseSpellOf(sourceId:string|undefined){
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 return action&&effect?.type==='spell.attack-response'?{action,data:effect.data as unknown as AttackResponseData}:undefined;
}
/** The spell on its caster's list. The damage it answers prompts for it, so it has no button of its own. */
export function compiledReactionSpell(hit:CompendiumSpell|null,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank=rank):SpellEntry|undefined{
 const sourceId=hit?.sourceId,spell=reactionSpellOf(sourceId)??attackResponseSpellOf(sourceId),cast=isFocus?effectiveRank:rank;
 if(!hit||!sourceId||!spell||hit.rm!==1||hit.n!==spell.action.source.name||!spell.data.ranks.some(r=>r.rank===cast)||isFocus!==!!hit.fo||!isInnate&&!isFocus&&!hit.tr.includes(tradition))return;
 return {id:tradition+'-'+rank+'-'+hit.n.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:hit.n,rank:cast,tradition:isFocus?'focus':isInnate?'innate':tradition,isInnate,isFocus,isCantrip:false,
  actions:'reaction',targetType:'kind' in spell.data?'singleEnemy':spell.data.target==='self'?'self':'singleAlly',rangeFt:spell.data.rangeFt,description:hit.d,sourceBook:hit.src,publishedSpellSourceId:sourceId,traits:hit.t,manualOnly:false,ruleStatus:'automated'};
}
