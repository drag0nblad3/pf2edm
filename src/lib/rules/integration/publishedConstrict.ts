import type {Combatant} from '../../../types/pf2e';
import type {HeldDamagePolicy} from './heldDamageDefinitions';
import {ownedSenseSource} from './publishedSenseSource';
import {reviewedGrabWeapon} from './monsterGrab';
import catalog from '../../../data/compendium/runtime-monster-maneuvers.json';
import dni from '../../../data/compendium/content-dni.json';

/** Standard one-action, single-packet Constrict, derived from the complete
 * pinned reference and the existing native Grab source. Multi-limb, mixed
 * damage, modified reference text and DNI sources fail closed. No new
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
 const m=/^@Damage\[\(([1-9]\d?)d(4|6|8|10|12)(?:\+([1-9]\d?))?\)\[(bludgeoning|piercing)\]\](?: damage)?, @Check\[fortitude\|dc:([1-9]\d?)\|basic\](?: save)? \[Reference: Constrict\]$/.exec(source.text.replace(/\s+/g,' '));
 if(!m)return;
 const grabs=catalog.records.filter(v=>v.parentId===root.id&&(v.effect==='grab'||v.effect==='improved-grab'));
 if(grabs.length!==1||grabs[0].effect!=='grab')return;
 const grab=grabs[0],w=a.weapons.find(v=>v.id===grab.weaponId);
 if(!w||!reviewedGrabWeapon(a,w))return;
 const delta=w.attackBonus-grab.attackBonus;
 if(![-2,0,2].includes(delta))return;
 return {save:'fortitude',dice:Number(m[1]),die:Number(m[2]) as HeldDamagePolicy['die'],bonus:Number(m[3]??0),damageType:m[4] as HeldDamagePolicy['damageType'],dc:Number(m[5]),attack:false,require:'hold',holdModifiers:[],delta,weaponId:w.id};
}
