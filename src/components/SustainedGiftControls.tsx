import {useEffect} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {closeGifts,openGift,GARDEN_PULSE} from '../lib/rules/integration/sustainedGifts';
import {handleSharedFeatAction} from '../lib/rules/integration/boardAdditionalClassActions';
import {l4ClassFeatRequest} from '../lib/rules/integration/l4ClassFeatActions';
import type {BoardMoveMode} from '../lib/rules/integration/groundMovement';

const moves:Readonly<Record<string,{label:string;mode?:BoardMoveMode}>>={stride:{label:'Stride',mode:'stride'},step:{label:'Step',mode:'step'},leap:{label:'Jump 10 ft',mode:'leap'},fly:{label:'Fly',mode:'fly'},swim:{label:'Swim',mode:'swim'},climb:{label:'Climb',mode:'climb'},tumble:{label:'Tumble Through',mode:'tumble'},burrow:{label:'Burrow'}};
/** What a spell lets its caster do now, right after casting or Sustaining it. */
export function SustainedGiftControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,turnOwner,canPay,selectedTarget,setMoveMode,setActionTab,setCombatants,handleTacticalSkill,handleSecretCombatCheck,dispatchBoardTransaction,boardStrikeGeometry,pilotSequence}=context;
 const busy=context.checkpointBlocked||!!context.resolverPending||!!context.pendingReaction||!!context.pendingHeroReroll||!!context.pendingSpellCast||!!context.boardChoice;
 const gift=a?.side==='pc'&&turnOwner&&(a.id===turnOwner.id||a.masterCombatantId===turnOwner.id)?openGift(a):undefined,pulse=gift?.actions.includes(GARDEN_PULSE);
 // The garden heals by itself: nothing about it is the player's to choose.
 useEffect(()=>{
  if(!pulse||busy)return;
  // The board is still settling the cast while this effect runs; it takes the next action right after.
  const timer=setTimeout(()=>dispatchBoardTransaction(l4ClassFeatRequest('board:garden:'+(++pilotSequence.current),a!.id,GARDEN_PULSE,[]),boardStrikeGeometry()),0);
  return ()=>clearTimeout(timer);
 },[pulse,busy,a?.id,context.storedCombatants]);
 if(!a||!gift||pulse||!gift.actions.length)return null;
 const foe=selectedTarget?.side==='enemy'&&!selectedTarget.defeated?selectedTarget:undefined;
 const button=(label:string,onClick:()=>void,disabled=false)=><button key={label} type="button" className="rounded border border-[#62C38E]/60 px-2 py-1 min-h-[44px] text-[#86EFAC] disabled:opacity-40" disabled={busy||disabled} onClick={onClick}>{label}</button>;
 return <div className="flex flex-wrap items-center gap-1 rounded border border-[#62C38E]/40 p-2 text-xs" role="group" aria-label={gift.name}>
  <span className="basis-full"><strong>{gift.name}</strong>: {gift.offer}</span>
  {gift.actions.map(id=>{
   const move=moves[id];
   if(move)return canPay(a,1,id)&&(id==='stride'||id==='step'||id==='leap'||id==='tumble'||a.alternateSpeeds?.[id as 'fly'])?button(move.label,()=>{setActionTab('move');if(move.mode)setMoveMode(move.mode);}):null;
   if(id==='shove'||id==='grapple')return button((id==='shove'?'Shove ':'Grapple ')+(foe?.name??'(select a foe)'),()=>handleTacticalSkill(id),!foe);
   if(id==='recall-knowledge')return button('Recall Knowledge: '+(foe?.name??'(select a foe)'),()=>handleSecretCombatCheck('recall'),!foe);
   if(id==='strike')return button('Strike',()=>setActionTab('strikes'));
   const label=id.endsWith('toxic-prophecy')?'Toxic Prophecy':id.endsWith('burst')?'Choose the burst':'Change shape';
   return button(label,()=>{handleSharedFeatAction({name:gift.name,publishedFeatSourceId:gift.sourceId},a,context);});
  })}
  {button('Let it pass',()=>setCombatants(prev=>prev.map(c=>c.id===a.id?closeGifts(c):c)))}
 </div>;
}
