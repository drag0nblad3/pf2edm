import {energyProfiles} from './energyMutagenProfiles';
import {deadweightProfiles} from './deadweightMutagenProfiles';
import drakeheartProfiles from '../../../data/compendium/staged-drakeheart-rules.json';

/** Pinned Stone Body Mutagen tiers. The counteract numbers are the
 * ordinary item-level DCs, not the imbiber's spell DC or level. */
export const reviewedMutagens:Readonly<Record<string,{level:number;dc:number;seconds:number;value:number;family:'stone-body'|'juggernaut'|'quicksilver'|'ommatophoric'|'cognitive'|'bestial'|'bendy-arm'|'serene'|'silvertongue'|'drakeheart'|'deadweight'|'energy';temporaryHp?:number;speedBonus?:number;fortitudeUpgrade?:'success'|'both'}>>={
 ...Object.fromEntries(Object.entries(energyProfiles).map(([id,p])=>[id,{...p,family:'energy' as const}])),
 ...Object.fromEntries(Object.entries(deadweightProfiles).map(([id,p])=>[id,{...p,family:'deadweight' as const}])),
 ...Object.fromEntries(drakeheartProfiles.items.map(p=>[p.sourceId,{level:p.level,dc:p.dc,seconds:p.seconds,value:p.modifiers.find(m=>m.selector==='perception')!.value,family:'drakeheart' as const}])),
 'equipment:ZGojRKG1yYiVWemR':{level:11,dc:28,seconds:3600,value:3,family:'cognitive'},
 'equipment:VBK9i74dry8yf8f0':{level:17,dc:36,seconds:3600,value:4,family:'cognitive'},
 'equipment:YwRAHWW8yUI07sy9':{level:1,dc:15,seconds:60,value:1,family:'silvertongue'},
 'equipment:lIExlUFBKvBue8hb':{level:3,dc:18,seconds:600,value:2,family:'silvertongue'},
 'equipment:uggpIk6vguWFXVli':{level:11,dc:28,seconds:3600,value:3,family:'silvertongue'},
 'equipment:uD5vRYVOXNJ53sEE':{level:17,dc:36,seconds:3600,value:4,family:'silvertongue'},
 'equipment:bOPQDM54W8ZDoULY':{level:1,dc:15,seconds:60,value:1,family:'serene'},
 'equipment:XEYveTvLH1lJ4jeI':{level:3,dc:18,seconds:600,value:2,family:'serene'},
 'equipment:Yej7lnnDYDZybGqo':{level:11,dc:28,seconds:3600,value:3,family:'serene'},
 'equipment:ccrdVliTNBh2mNZf':{level:17,dc:36,seconds:3600,value:4,family:'serene'},
 'equipment:9F3d43xMDCJNIkDo':{level:1,dc:15,seconds:60,value:1,family:'bendy-arm'},
 'equipment:6VCaHBbUBk4eBlPC':{level:3,dc:18,seconds:600,value:2,family:'bendy-arm'},
 'equipment:RsAoEbp28Za4hlLH':{level:11,dc:28,seconds:3600,value:3,family:'bendy-arm'},
 'equipment:bvIVxDq1wh6IavHP':{level:17,dc:36,seconds:3600,value:4,family:'bendy-arm'},
 'equipment:IQK9N2mEOyAj3iWU':{level:1,dc:15,seconds:60,value:1,family:'bestial'},
 'equipment:VISk5uLPVIvNWovB':{level:3,dc:18,seconds:600,value:2,family:'bestial'},
 'equipment:gDheph8YteBtnyKp':{level:11,dc:28,seconds:3600,value:3,family:'bestial'},
 'equipment:nS75vsM3x5jxlUqn':{level:17,dc:36,seconds:3600,value:4,family:'bestial'},
 'equipment:wbr6rkyaVYnDhdgV':{level:1,dc:15,seconds:60,value:1,family:'cognitive'},
 'equipment:qpzL9UnTi4cDhy6J':{level:3,dc:18,seconds:600,value:2,family:'cognitive'},
 'equipment:I1GapZnTPSlbvX2Z':{level:7,dc:23,seconds:60,value:2,family:'ommatophoric'},
 'equipment:5ftFTiKY0BMvhzL9':{level:5,dc:20,seconds:600,value:5,family:'stone-body'},
 'equipment:FZ6SMwiei6NnEp3e':{level:12,dc:30,seconds:3600,value:5,family:'stone-body'},
 'equipment:cqTCg6C0lvYUKQmx':{level:15,dc:34,seconds:3600,value:10,family:'stone-body'},
 'equipment:xE0EdDrf734l2fQH':{level:1,dc:15,seconds:60,value:1,family:'juggernaut',temporaryHp:5},
 'equipment:mj9i9GeQTADByNPZ':{level:3,dc:18,seconds:600,value:2,family:'juggernaut',temporaryHp:10},
 'equipment:TMtQnY6yvIRCpK9v':{level:11,dc:28,seconds:3600,value:3,family:'juggernaut',temporaryHp:30,fortitudeUpgrade:'success'},
 'equipment:1kNp6yOS0aZPBPzZ':{level:17,dc:36,seconds:3600,value:4,family:'juggernaut',temporaryHp:45,fortitudeUpgrade:'both'},
 'equipment:5MKBwpE401uz4kNN':{level:1,dc:15,seconds:60,value:1,family:'quicksilver',speedBonus:5},
 'equipment:n52BSbZsnx4Vmt2p':{level:3,dc:18,seconds:600,value:2,family:'quicksilver',speedBonus:10},
 'equipment:eQDTsetadI8u8Kc0':{level:11,dc:28,seconds:3600,value:3,family:'quicksilver',speedBonus:15},
 'equipment:4GXzTN6iSDGfYEAi':{level:17,dc:36,seconds:3600,value:4,family:'quicksilver',speedBonus:20},
};
export function reviewedMutagen(sourceId:string|undefined){
 return sourceId&&Object.hasOwn(reviewedMutagens,sourceId)?reviewedMutagens[sourceId]:undefined;
}
