import {cannyRankFloor,type CannyStatistic} from '../../generalProficiencyFeats';
import type { CharacterSheet, Combatant, SkillKey } from '../../../types/pf2e';
import { freshBuilderRankBase, computeDraftAttributes, type CharacterBuilderDraft } from '../../pf2eBuilderData';
import { playerRecoveryDC } from '../../playerRules';
import type { RuntimeContext } from '../core/runtimeOwnership';
import { projectOwnedDerived, type DerivedBase, type FreshDerivedSnapshot, type DerivedProjection } from '../core/ownedDerivedAlterations';
import { bindReviewedDerivedRoots, type ReviewedDerivedRoot } from '../core/reviewedDerivedRoots';
import { collectStampedFeatSources, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { collectReviewedChoices, type ReviewedChoiceDecision } from './reviewedChoiceSelections';
import type { RuleIssue } from '../core/contracts';

const rankSlots=(base:ReturnType<typeof freshBuilderRankBase>):DerivedBase=>({
 'rank:perception':base.perception,
 'rank:fortitude':base.saves.fortitude,'rank:reflex':base.saves.reflex,'rank:will':base.saves.will,
 ...Object.fromEntries(Object.entries(base.skills).map(([k,v])=>['rank:'+k,v])),
});
type Owner={id:string;sourceCharacterId?:string;level:number;feats?:CharacterSheet['feats']};
export interface ReviewedDerivedEvidence {
 readonly acquisitions:readonly ReviewedFeatAcquisition[];
 readonly choices:readonly ReviewedChoiceDecision[];
 readonly roots:readonly ReviewedDerivedRoot[];
}
const issue=(ownerId:string,message:string):RuleIssue=>({code:'unknown-derived-base',ruleId:ownerId,message});
const scope=(owner:Owner):RuntimeContext=>({
 context:{actorId:owner.id,targetIds:[],source:{id:'native:derived',kind:'basic',name:'Native derived calculation'},
 actionId:'stat:derived',traits:{},facts:{'self:level':owner.level},options:[]},
 selectors:[],knownOptions:[],completeTraits:[],
});
function run(owner:Owner,base:FreshDerivedSnapshot,evidence:ReviewedDerivedEvidence,allowReviewedReplacement:boolean):DerivedProjection{
 const reject=(issues:readonly RuleIssue[]):DerivedProjection=>({values:base.values,trace:[],nativeOwnedOccurrenceIds:[],issues});
 if(!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)return reject([issue(owner.id,'Authoritative character level required')]);
 const acquired=collectStampedFeatSources(owner,evidence.acquisitions);
 if(acquired.issues.length)return reject(acquired.issues);
 const choices=collectReviewedChoices(owner,evidence.acquisitions,evidence.choices);
 if(choices.issues.length)return reject(choices.issues);
 const bound=bindReviewedDerivedRoots(owner.id,acquired.sources,choices.choices,evidence.roots);
 if(bound.issues.length)return reject(bound.issues);
 const result=projectOwnedDerived(base,scope(owner),bound.rows,{allowReviewedReplacement});
 return result.issues.length?result:{...result,nativeOwnedOccurrenceIds:[...bound.nativeOwnedOccurrenceIds,...result.nativeOwnedOccurrenceIds].sort()};
}
/** The caller must provide the actual completed fresh native draft and sheet,
 * not an imported or saved final-stat sheet. No mutations are committed.
 * Only ranks are projected; native skill/defense totals are not rewritten. */
export function shadowFreshBuilderRanks(draft:CharacterBuilderDraft,sheet:CharacterSheet,evidence:ReviewedDerivedEvidence):DerivedProjection{
 const base:FreshDerivedSnapshot={ownerId:sheet.id,phase:'applyAEs',provenance:'fresh-native',values:rankSlots(freshBuilderRankBase(draft))};
 const attributes=computeDraftAttributes(draft),ranks=freshBuilderRankBase(draft);
 // The class-only base remains the input to the shadow projection. Validate
 // the actual fresh sheet against its native Canny Acumen rank floor, not a
 // baked total used as a second projection input.
 const liveRank=(key:CannyStatistic,rank:number)=>Math.max(rank,cannyRankFloor(sheet.feats,draft.level,key));
 const valid=Object.keys(ranks.skills).length===Object.keys(sheet.skills).length&&
   Object.entries(attributes).every(([k,v])=>sheet.attributes[k as keyof typeof attributes]===v)&&
   sheet.perception===attributes.wis+draft.level+liveRank('perception',ranks.perception)&&
   sheet.saves.fortitude===attributes.con+draft.level+liveRank('fortitude',ranks.saves.fortitude)&&
   sheet.saves.reflex===attributes.dex+draft.level+liveRank('reflex',ranks.saves.reflex)&&
   sheet.saves.will===attributes.wis+draft.level+liveRank('will',ranks.saves.will)&&
   sheet.source==='builder'&&sheet.level===draft.level&&sheet.className===draft.className&&
   Object.entries(sheet.skills).every(([k,v])=>base.values[`rank:${k as SkillKey}`]===v.profRank);
 if(!valid)return {values:{},trace:[],nativeOwnedOccurrenceIds:[],issues:[issue(sheet.id,'Fresh native builder draft and matching rank snapshot required')]};
 return run(sheet,base,evidence,false);
}
/** Native recovery base is calculated without Toughness. The native damage
 * resolver currently uses a base dying maximum of four. These are fresh
 * mechanical bases, never current conditions or baked imported totals.
 * Reviewed replacements are allowed only in this separate shadow result. */
export function shadowDyingProfile(owner:Pick<Combatant,'id'|'sourceCharacterId'|'side'|'level'|'feats'>,dying:number,doomed:number,
 evidence:ReviewedDerivedEvidence):{projection:DerivedProjection;profile?:{recoveryDC:number;deathAt:number;dyingMax:number}}{
 const values:DerivedBase={'dying:recovery-base':playerRecoveryDC(0,false),'dying:max':4};
 if(owner.side!=='pc'||![dying,doomed].every(x=>Number.isSafeInteger(x)&&x>=0))
  return {projection:{values,trace:[],nativeOwnedOccurrenceIds:[],issues:[issue(owner.id,'Player dying and doomed values required')]}};
 const projection=run(owner,{ownerId:owner.id,phase:'applyAEs',provenance:'fresh-native',values},evidence,true);
 if(projection.issues.length)return {projection};
 const recovery=projection.values['dying:recovery-base']!,max=projection.values['dying:max']!;
 return {projection,profile:{recoveryDC:recovery+dying,deathAt:Math.max(1,max-doomed),dyingMax:max}};
}
