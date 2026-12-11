import type {Combatant,SecondImplementSelection} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {implementHeld,isThaumaturge,IMPLEMENT_HAND_ID,type ImplementKind} from './thaumaturge';

type ActivityKind='wand'|'chalice';
const sourceIds={
 wand:['class-features:pDxdE8S8QJV2PGiB','class-features:YbRVsHfmhPXLfCTB'],
 chalice:['class-features:1vgFGSnn0DIBmK7j','class-features:UfUqPcPcrGgRJCO3'],
} as const;
export function validSecondImplement(actor:Pick<Combatant,'level'|'feats'>,selection:SecondImplementSelection|undefined):selection is SecondImplementSelection{
 if(!selection||actor.level<5||!Object.hasOwn(sourceIds,selection.kind)||
 selection.kind==='wand'&&!['cold','electricity','fire'].includes(selection.wandType))return false;
 return ['class-features:Z8WpDAdAXyefLB7Q',...sourceIds[selection.kind]].every(id=>
  actor.feats?.filter(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId===id).length===1);
}
/** Free Interact only as a prerequisite of a supported implement activity.
 * No stand-alone free draw/stow, no reaction shortcut, no change to other
 * items in hand. Existing single implement saves need no migration. */
export function implementForActivity(actor:Combatant,kind:ActivityKind):Combatant|undefined{
 if(!isThaumaturge(actor)||!implementHeld(actor))return;
 if(actor.thaumaturgeImplement===kind)return actor;
 const second=actor.secondImplement,first=actor.thaumaturgeFirstImplement;
 if(!validSecondImplement(actor,second)||!first||first===second.kind||
 ![first,second.kind].includes(kind)||!actor.thaumaturgeImplement||
 ![first,second.kind].includes(actor.thaumaturgeImplement))return;
 const hands={...actor.heldWeaponHands!};
 if(actor.thaumaturgeImplement==='weapon'){
  const id=actor.thaumaturgeImplementWeaponId;
  if(!id||hands[id]!==1||hands[IMPLEMENT_HAND_ID])return;
  delete hands[id];hands[IMPLEMENT_HAND_ID]=1;
 }else if(hands[IMPLEMENT_HAND_ID]!==1)return;
 const wandType=kind==='wand'?(second.kind==='wand'?second.wandType:actor.thaumaturgeFirstWandType):undefined;
 if(kind==='wand'&&!wandType)return;
 return {...actor,heldWeaponHands:hands,thaumaturgeImplement:kind,thaumaturgeWandType:wandType};
}
export function applyImplementActivitySwap(state:readonly Combatant[],change:StateChange,kind:ActivityKind,sourceId:string):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor||change.source.id!==sourceId||change.data.implement!==kind||change.data.from!==actor.thaumaturgeImplement)throw Error('Invalid implement swap receipt');
 const next=implementForActivity(actor,kind);
 if(!next||next===actor)throw Error('Invalid implement swap');
 return state.map(c=>c.id===actor.id?next:c);
}
