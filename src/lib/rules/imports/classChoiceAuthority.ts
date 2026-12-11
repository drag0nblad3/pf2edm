import type {ImportedFeat} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';

export type ClassChoiceOwner={id:string;className?:string;side?:string;level?:number;feats?:readonly Pick<ImportedFeat,'id'|'level'|'actions'|'publishedFeatSourceId'|'sourceLink'>[]};
/** Exact tagged choice acquisition and optional child grant. */
export function ownsClassChoice(owner:ClassChoiceOwner,choice:{className:string;level:number;parentId:string;choiceId:string;action?:{id:string;cost:ImportedFeat['actions']}}){
 if(characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||!owner.id||
  (owner.className!==undefined&&owner.className!==choice.className)||(owner.side!==undefined&&owner.side!=='pc')||
  !Number.isSafeInteger(owner.level)||owner.level!<choice.level||owner.level!>20)return false;
 const edge=classLevelFeatureRequirements(choice.className,choice.level)?.find(g=>g.sourceId===choice.parentId);
 if(!edge)return false;
 const prefix='class-edge:'+edge.classId+':'+edge.edge;
 const owns=(instance:string,sourceId:string,cost:ImportedFeat['actions'])=>owner.feats?.filter(f=>f.id===instance&&f.publishedFeatSourceId===sourceId&&f.level===choice.level&&f.actions===cost&&(!f.sourceLink||f.sourceLink.documentId===sourceId&&f.sourceLink.revision===characterSourceRevision)).length===1;
 return owns(prefix,choice.parentId,'passive')&&owns(prefix+':grant:'+choice.choiceId,choice.choiceId,'passive')&&(!choice.action||owns(prefix+':grant:'+choice.action.id,choice.action.id,choice.action.cost));
}

/** Unconditional class-feature action grant: both the actual parent edge
 * and exactly one owned child must match the pinned literal source. */
export function ownsLiteralClassAction(owner:ClassChoiceOwner,grant:{className:string;level:number;parentId:string;actionId:string;cost:ImportedFeat['actions']}){
 if(characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||!owner.id||owner.className!==grant.className||owner.side!=='pc'||!Number.isSafeInteger(owner.level)||owner.level!<grant.level||owner.level!>20)return false;
 const edge=classLevelFeatureRequirements(grant.className,grant.level)?.find(e=>e.sourceId===grant.parentId);
 if(!edge||edge.choices.length)return false;
 const prefix='class-edge:'+edge.classId+':'+edge.edge;
 const exact=(id:string,doc:string,cost:ImportedFeat['actions'])=>owner.feats?.filter(f=>f.id===id&&f.publishedFeatSourceId===doc&&f.level===grant.level&&f.actions===cost&&(!f.sourceLink||f.sourceLink.documentId===doc&&f.sourceLink.revision===characterSourceRevision)).length===1;
 return exact(prefix,grant.parentId,'passive')&&exact(prefix+':grant:'+grant.actionId,grant.actionId,grant.cost);
}
