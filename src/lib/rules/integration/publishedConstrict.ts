import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant} from '../../../types/pf2e';
import type {HeldDamagePolicy} from './heldDamageDefinitions';
import {ownedSenseSource} from './publishedSenseSource';
import {reviewedGrabWeapon} from './monsterGrab';
import {publishedManeuverRecords} from './publishedManeuverSources';
import catalog from '../../../data/compendium/runtime-monster-maneuvers.json';
import dni from '../../../data/compendium/content-dni.json';

/** Standard one-action Constrict, derived from the complete
 * pinned reference and the existing native Grab source. Multi-limb, unsupported
 * damage syntax, modified reference text and DNI sources fail closed. No new
 * creature-name dispatch or new held-damage executor. */
export function publishedConstrictProfile(a:Combatant):(HeldDamagePolicy&{delta:number;weaponId:string})|undefined{
 const root=ownedSenseSource(a);
 if(!root||dni.archiveRevision!==catalog.revision||dni.entries.some(e=>e.status==='DNI'&&(e.id===root.id||('root' in e&&e.root===root.id&&'ability' in e&&e.ability==='Constrict'))))return;
 const records=root.abilities?.filter(v=>v.name==='Constrict'||v.slug==='constrict')??[];
 const owned=a.abilities?.filter(v=>v.name==='Constrict'||v.ruleSlug==='constrict')??[];
 if(records.length!==1||owned.length!==1)return;
 const [source]=records,[ability]=owned;
 if(source.name!=='Constrict'||source.slug!=='constrict'||source.action!=='action'||source.actions!==1||source.traits.length||
    ability.name!==source.name||ability.ruleSlug!=='constrict'||ability.type!=='manual'||ability.actions!==1||ability.traits?.length!==0||
    ability.description.replace(/\s+/g,' ')!=='Published rule (manual unless separately automated): '+source.text.replace(/\s+/g,' '))return;
 const m=/^@Damage\[((?:\([1-9]\d?d(?:4|6|8|10|12)(?:\+[1-9]\d?)?\)|[1-9]\d?d(?:4|6|8|10|12))\[(?:bludgeoning|piercing)\])(?:,((?:\([1-9]\d?d(?:4|6|8|10|12)(?:\+[1-9]\d?)?\)|[1-9]\d?d(?:4|6|8|10|12))\[acid\]))?\](?: damage)?, @Check\[fortitude\|dc:([1-9]\d?)\|basic\](?: save)? \[Reference: Constrict\]$/.exec(source.text.replace(/\s+/g,' '));
 if(!m)return;
 const packet=(value:string)=>{
  const p=/^([1-9]\d?)d(4|6|8|10|12)(?:\+([1-9]\d?))?\[(bludgeoning|piercing|acid)\]$/.exec(value.replace(/[()]/g,''));
  return p?{dice:Number(p[1]),die:Number(p[2]) as HeldDamagePolicy['die'],bonus:Number(p[3]??0),type:p[4]}:undefined;
 };
 const primary=packet(m[1]),secondary=m[2]?packet(m[2]):undefined;
 if(!primary||m[2]&&!secondary)return;

 const grabs=publishedManeuverRecords(root.id).filter(v=>v.effect==='grab'||v.effect==='improved-grab');
 if(grabs.length!==1||grabs[0].effect!=='grab')return;
 const grab=grabs[0],w=a.weapons.find(v=>v.id===grab.weaponId);
 if(!w||!reviewedGrabWeapon(a,w))return;
 const delta=verifiedTemplateModifier(a.effectiveCreatureTemplate,w.attackBonus-grab.attackBonus);
 if(delta===undefined)return;
 return {save:'fortitude',dice:primary.dice,die:primary.die,bonus:primary.bonus,damageType:primary.type as HeldDamagePolicy['damageType'],dc:Number(m[3]),...(secondary?{secondary:{...secondary,type:'acid' as const}}:{}),attack:false,require:'hold',holdModifiers:[],delta,weaponId:w.id};
}
