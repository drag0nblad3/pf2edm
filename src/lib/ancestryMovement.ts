import {archiveAncestry,archiveHeritageLandSpeed} from '../data/characterBuilder/ancestryArchive';
import type {CharacterSheet,Combatant,ImportedFeat} from '../types/pf2e';
import {ancestryIdentity,ancestrySourceFacts,heritageSourceFacts} from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned unconditional heritage BaseSpeed rows, not ordinary Climb check bonuses.
const heritageClimb:Readonly<Record<string,number>>={
 'heritages:13vilUcBjqMV2gxP':20,
 'heritages:fCaFb3kv6Vob5ByX':10,
};
const featClimb=[
 {feat:'Climbing Claws',sourceId:'feats:TlMSleKR8Bh0EuSW',ancestry:'catfolk',minimumLevel:5,speed:10},
 {feat:'Tree Climber (Goblin)',sourceId:'feats:XYtnVNKt6uPcRrdH',ancestry:'goblin',minimumLevel:5,speed:10},
 {feat:'Scuttle Up',sourceId:'feats:nnlzI9LSvhl94U16',ancestry:'kashrishi',minimumLevel:1,speed:10},
 {feat:'Skilled Climber',sourceId:'feats:exJmNR2XH1i6PGw3',ancestry:'kashrishi',minimumLevel:5,speed:10},
 {feat:"Gecko's Grip",sourceId:'feats:kGed3uQbZ7x5SBB8',ancestry:'lizardfolk',minimumLevel:5,speed:0},
 {feat:'Prodigious Climber',sourceId:'feats:7Te7XHgRjesDKwZn',ancestry:'tripkee',minimumLevel:5,speed:10},
 {feat:'Skillful Climber',sourceId:'feats:iS7MvHewCeQRT78d',ancestry:'vanara',minimumLevel:5,speed:10},
] as const;
/** Fixed speed grants only. Terrain-dependent land-speed alternatives and
 * elective/temporary forms need their own explicit movement context. */
export function ancestryClimbSpeed(actor:Combatant):number|undefined{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||!Number.isSafeInteger(actor.level)||actor.level<1)return;
 if(!ancestrySourceFacts(actor.playerAncestry))return;
 const heritage=heritageSourceFacts(actor.playerAncestry,actor.playerHeritage)?.id;
 const base=heritage?heritageClimb[heritage]??0:0;
 const speeds=[base];
 for(const row of featClimb){
  if(ancestryIdentity(actor.playerAncestry)!==row.ancestry||(ownedFixedAncestrySource(actor.feats??[],actor.level,row,revision)?.level??0)<row.minimumLevel)continue;
  speeds.push(row.feat==="Gecko's Grip"&&heritage==='heritages:OoUqJJB77VfWbWRM'?15:row.feat==='Prodigious Climber'&&heritage==='heritages:rFdVYKtHsZzRCsSd'?20:row.speed);
 }
 if(matchesAncestryFeat(['dragonblood'],actor.playerAncestry,actor.playerHeritage)&&ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Summiting Dragonblood',sourceId:'feats:fDsJH3Vxnf6uZWql'},revision))
  speeds.push(base>0?base+5:20);
 if(matchesAncestryFeat(['nephilim'],actor.playerAncestry,actor.playerHeritage)&&actor.versatileChoices?.sublimeMobility==='climb'&&ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Sublime Mobility',sourceId:'feats:95DHxSO4TOP8W7qM'},revision))
  speeds.push(10);
 const speed=Math.max(...speeds);
 return speed>0?speed:undefined;
}

/** Native sheets retain their existing Fleet, class and armor contributions.
 * Only the reviewed ancestry base increases; do not reinterpret imported totals. */
export function applyStrongTailAcquisition(pc:CharacterSheet,record:ImportedFeat):CharacterSheet{
 if(pc.source!=='builder'||ancestryIdentity(pc.ancestry)!=='merfolk'||record.level<5||
  !ownedFixedAncestrySource([record],pc.level,{feat:'Strong Tail',sourceId:'feats:aSS0d0elPm9hDP7d'},revision)||
  pc.feats.filter(f=>f.publishedFeatSourceId==='feats:aSS0d0elPm9hDP7d'||f.sourceLink?.documentId==='feats:aSS0d0elPm9hDP7d').length!==1)return pc;
 const base=archiveAncestry(pc.ancestry);
 if(!base)return pc;
 const old=archiveHeritageLandSpeed(pc.ancestry,pc.heritage,base.speedFt);
 return {...pc,speedFt:pc.speedFt+Math.max(0,15-old)};
}

// Fixed movement feats are source-bound, not inferred from ancestry or feat name.
function ownsMovementFeat(actor:Combatant,ancestry:string,feat:string,sourceId:string,minimumLevel:number):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&ancestryIdentity(actor.playerAncestry??'')===ancestry&&actor.level>=minimumLevel&&!!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId},revision);
}
export function smokeThroughBamboo(actor:Combatant):boolean{
 return ancestryIdentity(actor.playerHeritage??'')==='new moon sarangay'&&ownsMovementFeat(actor,'sarangay','Smoke Through Bamboo','feats:tBfrd9zThNw9lkTI',5)&&
 (ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Smoke Through Bamboo',sourceId:'feats:tBfrd9zThNw9lkTI'},revision)?.level??0)>=5;
}
export function scamperUnderfoot(actor:Combatant):boolean{
 return ownsMovementFeat(actor,'shoony','Scamper Underfoot','feats:viFTJfZusRPx0G2q',1);
}
export function scamperUnderfootBonus(actor:Combatant,target:Combatant):number{
 return scamperUnderfoot(actor)&&['Medium','Large','Huge','Gargantuan'].includes(target.size??'')?1:0;
}

/** Source-owned permanent size upgrade. Preserve explicit larger bases; this
 * does not change temporary combat size effects or invent a new token size. */
export function projectOwnedAncestrySize<T extends CharacterSheet['size']>(ancestry:string,feats:readonly ImportedFeat[],level:number,baseline:T):T|'Small'{
 return baseline==='Tiny'&&ancestryIdentity(ancestry)==='dragonet'&&ownedFixedAncestrySource(feats,level,{feat:'Mighty Dragonet',sourceId:'feats:txVv3rZuYyp0miFz'},revision)?'Small':baseline;
}

/** Source-owned permanent base Speed override (Poppet Quadruped, Awakened Animal Land Legs, Merfolk Strong Tail). */
export function projectOwnedAncestryBaseSpeed(ancestry:string,feats:readonly ImportedFeat[],level:number,baseline:number,heritage=''):number{
 const id=ancestryIdentity(ancestry);
 if(id==='poppet'&&ownedFixedAncestrySource(feats,level,{feat:'Quadruped',sourceId:'feats:ZDO7foRCMd9niGsK'},revision))return Math.max(baseline,30);
 if(id==='awakened animal'&&ancestryIdentity(heritage)==='swimming animal'&&ownedFixedAncestrySource(feats,level,{feat:'Land Legs',sourceId:'feats:PcFzyNEYnw3pqI9H'},revision))return Math.max(baseline,20);
 if(id==='merfolk'&&level>=5&&ownedFixedAncestrySource(feats,level,{feat:'Strong Tail',sourceId:'feats:aSS0d0elPm9hDP7d'},revision))return Math.max(baseline,15);
 return baseline;
}
