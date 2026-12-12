import {ownsClassChoice,type ClassChoiceOwner} from './classChoiceAuthority';
export const PEERLESS='class-features:1I85hvg8k1aVrj5c';
export function ownsPeerless(owner:ClassChoiceOwner){return ownsClassChoice(owner,{className:'Exemplar',level:7,parentId:'class-features:yQY2griL1Sykw25V',choiceId:PEERLESS});}

export const RADIANT='class-features:orqLdCTvno0mx2j8',MOURNFUL='class-features:t74H8o9zHFx43Bdg';
export const BRAVE='class-features:pa3Q4L7YwYGksuQK',CUNNING='class-features:HkN5OePNW60bce77';
export const PROUD='class-features:GF9uIGA947DiC2dR',PROUD_EFFECT='feat-effects:2JnREGOAqZCZPfdK';
export function ownedTranscendenceEpithet(owner:ClassChoiceOwner):typeof RADIANT|typeof MOURNFUL|typeof BRAVE|typeof CUNNING|typeof PROUD|undefined{
 const matches=[RADIANT,MOURNFUL,PROUD,CUNNING,'class-features:Mu89z7bsdXfZTUwb',BRAVE].filter(choiceId=>ownsClassChoice(owner,{className:'Exemplar',level:3,parentId:'class-features:Mlane2mQ7gCFQrfw',choiceId}));
 const selected=matches.length===1?matches[0]:undefined;
 return selected===RADIANT||selected===MOURNFUL||selected===BRAVE||selected===CUNNING||selected===PROUD?selected:undefined;
}
