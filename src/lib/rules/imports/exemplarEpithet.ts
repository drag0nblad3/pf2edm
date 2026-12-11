import {ownsClassChoice,type ClassChoiceOwner} from './classChoiceAuthority';
export const PEERLESS='class-features:1I85hvg8k1aVrj5c';
export function ownsPeerless(owner:ClassChoiceOwner){return ownsClassChoice(owner,{className:'Exemplar',level:7,parentId:'class-features:yQY2griL1Sykw25V',choiceId:PEERLESS});}

export const RADIANT='class-features:orqLdCTvno0mx2j8',MOURNFUL='class-features:t74H8o9zHFx43Bdg';
export function ownedTranscendenceEpithet(owner:ClassChoiceOwner):typeof RADIANT|typeof MOURNFUL|undefined{
 const matches=([RADIANT,MOURNFUL] as const).filter(choiceId=>ownsClassChoice(owner,{className:'Exemplar',level:3,parentId:'class-features:Mlane2mQ7gCFQrfw',choiceId}));
 return matches.length===1?matches[0]:undefined;
}
