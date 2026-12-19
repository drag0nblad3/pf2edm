import {isDniEmbeddedAbility} from '../../compendium/contentDni';
import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {resolveObjectStrikeSeries,type ObjectStrikeTarget} from './objectStrike';
import type {DieRoller} from '../resolution/checks';

/** Declarative profiles for source-owned attacks against objects, not
 * creatures. The scene/inventory owner must supply the actual target facts. */
const profiles=[{
 root:'pathfinder-monster-core-2:zfy0YOxEAMaeHAWI',item:'4cx1d9efogHuWe26',name:'Wreck',
 text:"The abrikandilu makes two claw Strikes against an unattended object or held mirror. Held mirrors use the holding character's AC.\n\nIf both Strikes hit, combine their damage for the purpose of overcoming any Hardness or resistance.\n\nThese Strikes don't count toward the abrikandilu's multiple attack penalty, nor does that penalty apply to these Strikes.",
 weaponIds:['VBxySuyNQGXdtmjL','VBxySuyNQGXdtmjL'],heldItemSource:'equipment:6cyw0yK91cNsbvSK',
 policy:{cost:1,map:'exempt',combine:true}
}] as const;
export type ObjectActivityTarget=ObjectStrikeTarget&{kind:'unattended'|'held'};
export function bindPublishedObjectStrikeActivity(actor:Combatant,encounter:CombatEncounterData,historical=false){
 const placement=ownedEnemyPlacement(actor,encounter),source=placement?.compendiumId?lookupCreature(placement.compendiumId):undefined;
 const p=profiles.find(p=>p.root===source?.id);
 if(!source||!p||(!historical&&isDniEmbeddedAbility(p.root,p.name)))return;
 const printed=source.abilities.filter(a=>a.name===p.name&&a.actions===p.policy.cost&&a.action==='action'&&a.text===p.text&&!a.traits.length);
 const live=actor.abilities?.filter(a=>a.name===p.name&&a.actions===p.policy.cost&&a.type==='manual'&&a.description==='Published rule (manual unless separately automated): '+p.text&&!a.traits?.length)??[];
 if(printed.length!==1||live.length!==1)return;
 return p;
}
export function resolvePublishedObjectStrikeActivity(actor:Combatant,encounter:CombatEncounterData,target:ObjectActivityTarget,roll:DieRoller){
 const p=bindPublishedObjectStrikeActivity(actor,encounter);
 if(!p||target.kind!=='unattended'&&(target.kind!=='held'||target.sourceId!==p.heldItemSource))return;
 return resolveObjectStrikeSeries(actor,p.weaponIds,target,encounter,roll,p.policy);
}
