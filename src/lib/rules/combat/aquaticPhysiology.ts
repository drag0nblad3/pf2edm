import type {CharacterSheet,Combatant,GridTile} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {ancestryIdentity} from '../../characterSourceFacts';
import {ancestrySourceFacts,heritageSourceFacts} from '../../characterSourceFacts';
import {lookupCreature} from '../../bestiary';
import {reconcileAquaticBreath} from '../integration/aquaticBreath';
import {publishedMonsterBreathCapacity} from '../integration/publishedMonsterBreath';

type Physiology=Combatant['aquaticBreathing'];
/** Trait rules authorize these exemptions without inferring respiration
 * from movement speed, name, damage type, or terrain. */
export function traitBreathing(traits:readonly string[]):Physiology{
 const t=new Set(traits.map(s=>s.trim().toLowerCase()));
 if(t.has('construct')||t.has('undead')||t.has('incorporeal'))return 'none';
 if(t.has('amphibious'))return 'amphibious';
 if(t.has('aquatic'))return 'water';
}
/** Reviewed ordinary mortal ancestry roots. This is a narrow lethal-rule
 * admission cohort, not a general assumption about all humanoids. */
const mortalRoots=new Set(['ancestries:BYj5ZvlXZdpaEgA6','ancestries:CYlfsYLJcBOgqKtD','ancestries:GgZAHbrjnzWOZy2v','ancestries:IiG7DgeLWYrSNXuX','ancestries:lSGWXjcbOa6O5fTx','ancestries:PgKmsA2aKdbLU6O0','ancestries:sQfjTMDaZbT9DThq']);
type AquaticOwner=Pick<CharacterSheet,'ancestry'|'heritage'>&Partial<Pick<CharacterSheet,'feats'|'level'>>;
function waterweave(pc:AquaticOwner):boolean{
 return ancestryIdentity(pc.ancestry)==='tripkee'&&!!ownedFixedAncestrySource(pc.feats??[],pc.level??0,{feat:'Waterweave Tripkee',sourceId:'feats:aaXHUQxSHgnkBZvS'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
export function characterAquaticPhysiology(pc:AquaticOwner,liveTraits:readonly string[]=[]):Physiology{
 const ancestry=ancestrySourceFacts(pc.ancestry),heritage=pc.heritage?heritageSourceFacts(pc.ancestry,pc.heritage):undefined;
 if(!ancestry)return traitBreathing(liveTraits);
 const explicit=traitBreathing([...ancestry.traits,...(heritage?.traits??[]),...liveTraits]);
 if(explicit==='none')return explicit;
 if(waterweave(pc)||pc.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.publishedFeatSourceId==='feats:pYASxr38SiFDna45'))return 'amphibious';
 if(explicit)return explicit;
 // Seaweed Leshy has a literal breathing grant, not an amphibious trait.
 if(ancestry.id==='ancestries:cdhgByGG1WtuaK73'&&heritage?.id==='heritages:hTl3uc6y1kTuo9ac')return 'amphibious';
 // Unknown and versatile heritage mechanics may change breathing.
 if(mortalRoots.has(ancestry.id)&&heritage?.ancestry!==null&&heritage)return 'air';
}
const ordinaryNpcTraits=new Set(['humanoid','human','elf','dwarf','gnome','halfling','goblin','orc']);
export function creatureAquaticPhysiology(actor:Combatant):Physiology{
 const explicit=traitBreathing(actor.traits??[]);
 if(explicit)return explicit;
 const published=actor.recallCreatureId?lookupCreature(actor.recallCreatureId):undefined;
 if(!published)return;
 const sourceExplicit=traitBreathing(published.traits);
 if(sourceExplicit)return sourceExplicit;
 if(publishedMonsterBreathCapacity(actor)!==undefined)return 'air';
 // An unreviewed special breathing clause is a blocker, never an inferred
 // grant. Only ordinary published mortal humanoid profiles enter this cohort.
 if(published.traits.includes('humanoid')&&published.traits.length>1&&published.traits.every(t=>ordinaryNpcTraits.has(t))&&
   (actor.traits??[]).every(t=>ordinaryNpcTraits.has(t))&&
   !published.abilities.some(a=>/breath|suffocat|drown/i.test(a.name+' '+a.text))&&
   !published.spells.some(s=>/breath/i.test(s.name)))return 'air';
}
export function projectEncounterAquaticPhysiology(state:Combatant[],party:readonly CharacterSheet[],tiles:Map<string,GridTile>):Combatant[]{
 return state.map(actor=>{
  if(actor.masterCombatantId||actor.companionKind||actor.isSummoned)return actor;
  const sheet=actor.sourceCharacterId?party.find(p=>p.id===actor.sourceCharacterId):undefined;
  const physiology=sheet?characterAquaticPhysiology(sheet,actor.traits):actor.side==='enemy'?creatureAquaticPhysiology(actor):undefined;
  const traits=sheet&&physiology==='amphibious'&&waterweave(sheet)?[...new Set([...(actor.traits??[]),'amphibious'])]:actor.traits;
  return physiology?reconcileAquaticBreath({...actor,traits,aquaticBreathing:physiology},tiles):actor;
 });
}
