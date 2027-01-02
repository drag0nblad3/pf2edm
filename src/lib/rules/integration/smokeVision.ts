import type {Combatant} from '../../../types/pf2e';
import {compiledSmokeVision} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';

const owns=(a:Combatant,id:string)=>ownsPublishedFeat(a,id,['Ancestry']);
const FIRESIGHT='feats:DmYbGBC2ukp8tYD4',SMOKE_SIGHT='feats:67UXSHUUH0K36xyB',CLOUD_GAZER='feats:SzZFmcfLoHMAS0gt',MIST_CHILD='feats:CXgTn2sE7Do11rlv';
/** Smoke conceals nobody from this creature: Smoke Vision, Firesight and Smoke Sight. Fog, mist and sand still do. */
export const ignoresSmoke=(viewer:Combatant):boolean=>{
 const own=compiledSmokeVision.get(publishedRoot(viewer)??'');
 return !!own&&viewer.abilities?.some(a=>a.name===own.name&&a.type==='passive')===true||owns(viewer,FIRESIGHT)||owns(viewer,SMOKE_SIGHT);
};
/** Cloud Gazer sees through fog, mist and clouds, but not through smoke or sand. */
export const ignoresFog=(viewer:Combatant):boolean=>owns(viewer,CLOUD_GAZER);
/** Mist Child, and Smoke Sight in smoke, are harder to target while concealed or hidden. A finer sense of the attacker still counts. */
export const blendedDC=<T extends number>(target:Combatant,dc:T,smoke=false):T|6|12=>
 (dc===5||dc===11)&&(owns(target,MIST_CHILD)||smoke&&owns(target,SMOKE_SIGHT))?dc===5?6:12:dc;
