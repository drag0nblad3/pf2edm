import type {CharacterSheet,CompanionProfile,DegreeOfSuccess} from '../../types/pf2e';
import {ownedPrototype} from '../rules/integration/constructCompanion';
import {repairHpDelta} from '../rules/exploration/repairFeats';
import {agedConstructVitality,constructVitalityValid,type ConstructCompanionVitality} from './companionVitality';

/** Nonliving repair applies the ordinary Crafting result to the exact
 * companion pool. No invented Hardness or ordinary healing. */
export function repairConstructVitality(owner:CharacterSheet,comp:CompanionProfile,entry:ConstructCompanionVitality,rank:number,degree:DegreeOfSuccess,criticalDamage:number,minutes:number,nowSeconds?:number):ConstructCompanionVitality|undefined{
 if(!ownedPrototype(owner,comp)||!constructVitalityValid(entry,comp.maxHp)||entry.destroyed||entry.hp>=comp.maxHp||entry.breakage.sparking>0||
 ![0,2,4,6,8].includes(rank)||![1,10].includes(minutes)||!Number.isSafeInteger(criticalDamage)||criticalDamage<0||criticalDamage>12)return;
 const delta=repairHpDelta(rank,degree,0,criticalDamage);
 const aged=agedConstructVitality(entry,nowSeconds===undefined?undefined:nowSeconds+minutes*60);
 const hp=Math.max(0,Math.min(comp.maxHp,aged.hp+delta));
 const broken=hp===0&&delta<0;
 const breakRounds=broken&&aged.hp>0?[...aged.breakage.breakRounds,100]:aged.breakage.breakRounds;
 const destroyed=breakRounds.length>=3;
 return {...aged,hp,destroyed,breakage:{sparking:broken&&!destroyed?1:0,breakRounds}};
}
export function rebuildConstruct(owner:CharacterSheet,comp:CompanionProfile,degree:DegreeOfSuccess,nowSeconds?:number):CompanionProfile|undefined{
 if(!ownedPrototype(owner,comp)||comp.constructDestroyed!==true||comp.currentHp!==0)return;
 if(degree!=='success'&&degree!=='criticalSuccess')return comp;
 return {...comp,currentHp:comp.maxHp,constructDestroyed:false,constructBreakage:{sparking:0,breakRounds:[]},constructVitalityAtSeconds:nowSeconds};
}
