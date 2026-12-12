import type {Combatant,ImportedFeat,WeaponAttack,WeaponGroup} from '../types/pf2e';
import {ancestryIdentity,heritageSourceFacts} from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import type {VersatileChoices} from './versatileHeritageChoices';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const beam={feat:'Energy Beam',sourceId:'feats:AMbYEv9rUt2fcR7F',ancestry:'automaton',level:1};
const venom={feat:'Venom Spit',sourceId:'feats:6kC0OuuWHyaqR3UQ',ancestry:'nagaji',level:5};
const spark={feat:"Sprite's Spark",sourceId:'feats:0fTHqIqXCwGKiykR',ancestry:'sprite',level:1};
const fox={feat:'Foxfire',sourceId:'feats:qCV04rZMty2TJBrX',ancestry:'kitsune',level:1};
type Row=typeof beam;
type Spec={id:string;name:string;die:number;type:string;range:number;group:WeaponGroup;traits:string[]};
const owned=(feats:readonly ImportedFeat[],level:number,ancestry:string,row:Row)=>
 ancestryIdentity(ancestry)===row.ancestry&&(ownedFixedAncestrySource(feats,level,row,revision)?.level??0)>=row.level;
const make=(row:Row,name:string,type:string,range:number,group:WeaponGroup='other',traits:string[]=[]):Spec=>
 ({id:row.sourceId.slice(6),name,die:4,type,range,group,traits:['unarmed',...traits]});
const spriteSparks:Record<string,readonly [string,string]>={
 'dijiang':['Primordial Pulse','spirit'],'draxie sprite':['Euphoric Spark','mental'],
 'firefly sprite':['Luminous Spark','fire'],'murxie sprite':['Luminous Spark','fire'],
 'gandharva':['Celestial Song','sonic'],'kanchil':['Puzzling Bolt','mental'],
 'kaztili sprite':['Cruel Word','sonic'],'kirakor sprite':['Sour Note','sonic'],
 'leungli':['Surging Splash','mental'],'melixie sprite':['Sting Shot','poison'],
 'nyktera sprite':['Ultrasonic Pulse','sonic'],'pixie sprite':['Pixie Dust','mental'],
 'veredram sprite':['Thorny Barb','piercing'],
};
/** Exact native profiles. Finite range uses the existing canonical range
 * trait, never a range increment multiplied by six. */
export function rangedAncestryStrikeSpecs(feats:readonly ImportedFeat[],level:number,ancestry:string,heritage:string,choices?:VersatileChoices):Spec[]{
 const out:Spec[]=[];
 if(owned(feats,level,ancestry,beam))out.push(make(beam,'Energy Beam','fire',20));
 if(owned(feats,level,ancestry,venom))out.push(make(venom,'Venomous Spit','poison',10));
 const h=heritageSourceFacts(ancestry,heritage);
 if(h&&owned(feats,level,ancestry,spark)){
  const [name,type]=spriteSparks[ancestryIdentity(heritage)]??['Luminous Spark','fire'];
  out.push(make(spark,name,type,20,'sling',['range 20']));
 }
 if(h&&owned(feats,level,ancestry,fox)){
  const type=ancestryIdentity(heritage)==='frozen wind kitsune'?'cold':choices?.foxfireDamage;
  if(type==='cold'&&ancestryIdentity(heritage)==='frozen wind kitsune'||type==='fire'||type==='electricity')
   out.push(make(fox,'Foxfire',type,20,'sling',['range 20','magical']));
 }
 return out;
}
function matching(actor:Combatant,weapon:WeaponAttack,row:Row){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&
  owned(actor.feats??[],actor.level,actor.playerAncestry,row)&&weapon.id==='ancestry-feat-'+row.sourceId.slice(6)&&
  actor.weapons.filter(w=>w.id===weapon.id).length===1&&weapon.weaponCategory==='unarmed'&&weapon.isRanged&&weapon.traits.some(t=>t.toLowerCase()==='unarmed')&&
  weapon.group==='other'&&weapon.reload===0&&weapon.damageDie===4&&
  weapon.damageType===(row===beam?'fire':'poison')&&weapon.rangeIncrementFt===(row===beam?20:10);
}
export function ancestryStrikeSuppressesSpecialization(actor:Combatant,weapon:WeaponAttack):boolean{
 return matching(actor,weapon,beam)||matching(actor,weapon,venom);
}
/** Weapon damage dice, not precision, fatal/deadly dice or doubled dice. */
export function ancestryCriticalPersistent(actor:Combatant,weapon:WeaponAttack,weaponDice:number){
 const type=matching(actor,weapon,beam)?'fire':matching(actor,weapon,venom)?'poison':undefined;
 if(!type||weapon.damageType!==type||!Number.isSafeInteger(weaponDice)||weaponDice<1)return undefined;
 return {formula:String(weaponDice),type};
}

/** Foxfire is a magical unarmed projectile, not held ammunition. Only
 * admit the exact recorded native selection; unrelated magical ranged
 * weapons still require their own damage context authority. */
export function reviewedFoxfire(actor:Partial<Combatant>,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||
    !actor.weapons||actor.weapons.filter(w=>w.id===weapon.id).length!==1||weapon.id!=='ancestry-feat-'+fox.sourceId.slice(6))return false;
 const spec=rangedAncestryStrikeSpecs(actor.feats??[],actor.level??0,actor.playerAncestry,actor.playerHeritage,actor.versatileChoices).find(s=>s.id===fox.sourceId.slice(6));
 return !!spec&&weapon.weaponCategory==='unarmed'&&weapon.isRanged&&weapon.reload===0&&weapon.group===spec.group&&weapon.damageDie===spec.die&&weapon.damageType===spec.type&&weapon.rangeIncrementFt===spec.range&&
 !weapon.propertyRunes.length&&!weapon.damageComponents?.length&&weapon.traits.length===spec.traits.length&&spec.traits.every(t=>weapon.traits.includes(t));
}
