import type {ImportedFeat} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {isDniFeat} from '../../compendium/contentDni';

type Owner={level?:number;feats?:readonly ImportedFeat[]};
type Spec={id:string;name:string;level:number;category?:ImportedFeat['category'];skillArchetype?:true};
const medic={id:'feats:MJg24e9fJd7OASvF',name:'Medic Dedication',level:2,category:'Archetype'} as const;
const battleMedicine={id:'feats:wYerMk6F1RZb0Fwt',name:'Battle Medicine',level:1} as const;
function owns(owner:Owner,spec:Spec){
 if(!Number.isSafeInteger(owner.level)||owner.level!<spec.level||isDniFeat(spec.name,spec.id))return false;
 const rows=(owner.feats??[]).filter(f=>f.name===spec.name&&(!spec.category||f.category===spec.category||spec.skillArchetype&&f.category==='Skill')&&
   Number.isSafeInteger(f.level)&&f.level>=spec.level&&f.level<=owner.level!&&
   (f.sourceLink?f.sourceLink.documentId===spec.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===spec.id):f.publishedFeatSourceId===spec.id));
 return rows.length===1;
}
/** Both acquisition and live recovery consume the same exact source identity. */
export function reviewedRecoveryDedication(feat:{n:string;sourceId?:string}){
 return feat.n===medic.name&&feat.sourceId===medic.id&&!isDniFeat(feat.n,feat.sourceId);
}
export function ownsMedicDedication(owner:Owner){return owns(owner,medic);}
export function ownsBattleMedicinePrerequisite(owner:Owner){return owns(owner,battleMedicine);}

const treatCondition:Spec={id:'feats:rfnEcjxIFqwlJwJT',name:'Treat Condition',level:4,category:'Archetype',skillArchetype:true};
const holisticCare:Spec={id:'feats:1WfvvjjObPKeZyid',name:'Holistic Care',level:6,category:'Archetype',skillArchetype:true};
export function ownsTreatCondition(owner:Owner){return ownsMedicDedication(owner)&&owns(owner,treatCondition);}
export function ownsHolisticCare(owner:Owner){return ownsTreatCondition(owner)&&owns(owner,holisticCare);}

const preventativeTreatment:Spec={id:'feats:MSqgBffcAXTg700A',name:'Preventative Treatment',level:8,category:'Archetype'};
export function ownsPreventativeTreatment(owner:Owner){return ownsTreatCondition(owner)&&owns(owner,preventativeTreatment);}

const resuscitate:Spec={id:'feats:lleedxE6fTDSK6og',name:'Resuscitate',level:16,category:'Archetype'};
export function ownsResuscitate(owner:Owner){return ownsMedicDedication(owner)&&owns(owner,resuscitate);}
