import type {ImportedFeat} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {isDniFeat} from '../../compendium/contentDni';

/** Native literal follow-up grants from the pinned archive. A matching display
 * name is not acquisition authority, and a root acquired after its follow-up
 * cannot authorize the action. The shared runtime still executes each grant. */
type GrantOwner={side?:string;level?:number;feats?:readonly ImportedFeat[]};
type Root={id:string;name:string;level:number};
const grants={
 viking:{feat:{id:'feats:JuEUNrvsxOYdXeYL',name:'Viking Dedication',level:2}},
 gladiator:{feat:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2}},
 fancyMoves:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:mwZzcwYVcTvxbXDl',name:'Fancy Moves',level:4}},
 performativeWeapons:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:SOG0yVNtiDsaNbIO',name:'Performative Weapons Training',level:6}},
 staggeringFire:{root:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2},feat:{id:'feats:fngPLUD4Sltho2kn',name:'Staggering Fire',level:6}},
 magicalScholastics:{root:{id:'feats:PRKe5rWYZMZgEpFU',name:'Archaeologist Dedication',level:2},feat:{id:'feats:AuIE19F9rY3YvXf6',name:'Magical Scholastics',level:4}},
 archaeologist:{feat:{id:'feats:PRKe5rWYZMZgEpFU',name:'Archaeologist Dedication',level:2}},
 scout:{feat:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2}},
 scoutCharge:{root:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2},feat:{id:'feats:6CE1nVGxt192AUGk',name:"Scout's Charge",level:4}},
 scoutSpeed:{root:{id:'feats:qMa2fIP2nqrFzHrq',name:'Scout Dedication',level:2},feat:{id:'feats:elbj75qsUerbM725',name:"Scout's Speed",level:6}},
 contortionist:{root:{id:'feats:aFygWxgSv82WyCsl',name:'Acrobat Dedication',level:2},feat:{id:'feats:JO3mcFvxjRp1V8XK',name:'Contortionist',level:4}},
 acrobat:{feat:{id:'feats:aFygWxgSv82WyCsl',name:'Acrobat Dedication',level:2}},
 doctorsVisitation:{root:{id:'feats:MJg24e9fJd7OASvF',name:'Medic Dedication',level:2},feat:{id:'feats:1fBHZpM3Z3MQtzvi',name:"Doctor's Visitation",level:4}},
 archerWeapons:{feat:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2}},
 quickShot:{root:{id:'feats:4QFElZoWjg1X0vsg',name:'Archer Dedication',level:2},feat:{id:'feats:xRTlbvvBzURgC6M2',name:'Quick Shot',level:4}},
 maulerWeapons:{feat:{id:'feats:AimSmPyiMhJZVZRq',name:'Mauler Dedication',level:2}},
 martialArtist:{feat:{id:'feats:zn7arorE3VJLNYsb',name:'Martial Artist Dedication',level:2}},
 sentinel:{feat:{id:'feats:8foxmfC6FFT3oYpV',name:'Sentinel Dedication',level:2}},
 steelSkin:{root:{id:'feats:8foxmfC6FFT3oYpV',name:'Sentinel Dedication',level:2},feat:{id:'feats:uxwHHjWs3ehqtG4b',name:'Steel Skin',level:4}},
 staffAcrobat:{feat:{id:'feats:LoeoiYOpxSaEkWKv',name:'Staff Acrobat Dedication',level:2}},
 bullyingStaff:{root:{id:'feats:LoeoiYOpxSaEkWKv',name:'Staff Acrobat Dedication',level:2},feat:{id:'feats:iMh9Ve8Kt8ZcdKU0',name:'Bullying Staff',level:4}},
 wrestler:{feat:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2}},
 suplex:{root:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2},feat:{id:'feats:9yko78REsaw7i2gr',name:'Suplex',level:4}},
 elbowBreaker:{root:{id:'feats:5npovgLMUlvtot2J',name:'Wrestler Dedication',level:2},feat:{id:'feats:hENWnoZNljeJnZBR',name:'Elbow Breaker',level:4}},
 stageFighting:{root:{id:'feats:Dm0YMEvSY0qg0jA0',name:'Gladiator Dedication',level:2},feat:{id:'feats:1wTXeBrYU6BVEEOn',name:'Stage Fighting',level:4}},
 reactiveShield:{feat:{id:'feats:s6wXcQYmHbew14gC',name:'Bastion Dedication',level:2}},
 flurryOfBlows:{root:{id:'feats:renUpSO6MJXPSXow',name:'Monk Dedication',level:2},feat:{id:'feats:bBORql3kKsSyXllk',name:"Monk's Flurry",level:10},recharge:{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}}},
 doubleSlice:{feat:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2}},
 dualThrower:{root:{id:'feats:YhnCjiHNlS3nCeoC',name:'Dual-Weapon Warrior Dedication',level:2},feat:{id:'feats:zfTmb78yGZzNpgU3',name:'Dual Thrower',level:4}},
 quickDraw:{feat:{id:'feats:r72qcTupGzyRDiGe',name:'Duelist Dedication',level:2}},
 reactiveStrike:{root:{id:'feats:mvNa9KfQooHYEXoA',name:'Fighter Dedication',level:2},feat:{id:'feats:OqU6QXkMrZqToEEi',name:'Reactive Striker',level:4}},
 vikingWeapons:{root:{id:'feats:JuEUNrvsxOYdXeYL',name:'Viking Dedication',level:2},feat:{id:'feats:j9Rp4fOZIxizyvYy',name:'Viking Weapon Familiarity',level:4}},
 sneakAttack:{root:{id:'feats:bCWieNDC1CD35tin',name:'Rogue Dedication',level:2},feat:{id:'feats:bCAvo59b5RyW12iI',name:'Sneak Attacker',level:4}},
} as const;
/** The complete acquisition effect of these reviewed roots is an existing
 * action grant. Keep the identity authority shared with combat. */
export function reviewedActionDedication(feat:{n:string;sourceId?:string}){
 return [grants.reactiveShield,grants.doubleSlice,grants.quickDraw].some(g=>g.feat.id===feat.sourceId&&g.feat.name===feat.n&&!isDniFeat(feat.n,g.feat.id));
}
export function ownedArchetypeGrant(owner:GrantOwner,key:keyof typeof grants){
 if(owner.side!=='pc'||!Number.isSafeInteger(owner.level))return;
 const owned=(spec:Root)=>{
  const rows=(owner.feats??[]).filter(f=>f.name===spec.name&&f.category==='Archetype'&&
   Number.isSafeInteger(f.level)&&f.level>=spec.level&&f.level<=owner.level!&&
   (f.sourceLink?f.sourceLink.documentId===spec.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===spec.id):f.publishedFeatSourceId===spec.id)&&
   !isDniFeat(f.name,spec.id));
  return rows.length===1?rows[0]:undefined;
 };
 const spec=grants[key],feat=owned(spec.feat);
 if(!feat)return;
 if('root' in spec){
  const root=owned(spec.root);
  if(!root||feat.level<root.level||root.slot&&feat.slot&&root.slot===feat.slot)return;
 }
 return {feat,sourceId:spec.feat.id,...('recharge' in spec?{recharge:spec.recharge}:{})};
}

/** Exact acquisition authority for the reviewed fist upgrade. */
export function reviewedMartialArtist(feat:{n:string;sourceId?:string}){
 return feat.n===grants.martialArtist.feat.name&&feat.sourceId===grants.martialArtist.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}

export function reviewedSentinelDedication(feat:{n:string;sourceId?:string}){
 return feat.n===grants.sentinel.feat.name&&feat.sourceId===grants.sentinel.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}

/** Scout can combine its exploration activity with Avoid Notice. Existing
 * Avoid Notice selection automatically exercises that optional benefit. */
export function reviewedScoutDedication(feat:{n:string;sourceId?:string}){
 return feat.n===grants.scout.feat.name&&feat.sourceId===grants.scout.feat.id&&!isDniFeat(feat.n,feat.sourceId);
}
export function ownsScoutDedication(owner:GrantOwner){
 return !!ownedArchetypeGrant({...owner,side:owner.side??'pc'},'scout');
}

/** The same status candidate feeds tactical movement and travel. No mutation
 * to the persisted base Speed and no granting a new movement mode. */
export function scoutSpeedStatus(owner:GrantOwner,travel=false):number{
 return ownedArchetypeGrant(owner,'scoutSpeed')?(travel?20:10):0;
}
