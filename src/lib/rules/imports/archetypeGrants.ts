import type {ImportedFeat} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {isDniFeat} from '../../compendium/contentDni';

/** Native literal follow-up grants from the pinned archive. A matching display
 * name is not acquisition authority, and a root acquired after its follow-up
 * cannot authorize the action. The shared runtime still executes each grant. */
type GrantOwner={side?:string;level?:number;feats?:readonly ImportedFeat[]};
type Root={id:string;name:string;level:number};
const grants={
 reactiveStrike:{root:{id:'feats:mvNa9KfQooHYEXoA',name:'Fighter Dedication',level:2},feat:{id:'feats:OqU6QXkMrZqToEEi',name:'Reactive Striker',level:4}},
 sneakAttack:{root:{id:'feats:bCWieNDC1CD35tin',name:'Rogue Dedication',level:2},feat:{id:'feats:bCAvo59b5RyW12iI',name:'Sneak Attacker',level:4}},
} as const;
export function ownedArchetypeGrant(owner:GrantOwner,key:keyof typeof grants){
 if(owner.side!=='pc'||!Number.isSafeInteger(owner.level))return;
 const owned=(spec:Root)=>{
  const rows=(owner.feats??[]).filter(f=>f.name===spec.name&&f.category==='Archetype'&&
   Number.isSafeInteger(f.level)&&f.level>=spec.level&&f.level<=owner.level!&&
   (f.sourceLink?f.sourceLink.documentId===spec.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===spec.id):f.publishedFeatSourceId===spec.id)&&
   !isDniFeat(f.name,spec.id));
  return rows.length===1?rows[0]:undefined;
 };
 const spec=grants[key],root=owned(spec.root),feat=owned(spec.feat);
 if(!root||!feat||feat.level<root.level||root.slot&&feat.slot&&root.slot===feat.slot)return;
 return {feat,sourceId:spec.feat.id};
}
