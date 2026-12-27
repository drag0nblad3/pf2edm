import {commitComplexHazardAction,complexHazardChoices,type ComplexHazardAction} from '../lib/campaigns/complexHazardCampaign';
import {commitFrozenAction,frozenChoices,type FrozenAction} from '../lib/campaigns/frozenCampaign';
import {useRef,useState} from 'react';
import {nooseChoices,commitNooseAction,type NooseAction} from '../lib/campaigns/nooseCampaign';
import {areaApproachChoices,commitAreaApproach,type AreaApproach} from '../lib/campaigns/publishedAreaCampaign';
import {flushSync} from 'react-dom';
import type {CharacterSheet,SessionModule,SessionNode} from '../types/pf2e';
import {sideOfficeProjection,sideOfficeChoices,supportedSoloHazardScene,soloHazardPlacement,supplyTunnelSceneId,latchSceneId} from '../lib/campaigns/sideOfficeHazard';
import {executeCampaignHazardAttempt,resolvePendingCampaignHazard} from '../lib/campaigns/hazardInteraction';
import {commitPitAction,pitEntryChoices,pitTurnChoices,type PitAction} from '../lib/campaigns/pitCampaign';
import {pendingHazardIssue} from '../lib/campaigns/explorationAttempts';
import {loadSessionProgress,type SavedSessionProgress} from '../lib/campaigns/sessionProgress';

export function useSessionHazardInteraction(campaignId:string,session:SessionModule,party:CharacterSheet[],currentNode:SessionNode|undefined,autosavePayload:SavedSessionProgress,adoptHazard:(progress:SavedSessionProgress)=>void){
 const [hazardBusy,setHazardBusy]=useState(false),[hazardMessage,setHazardMessage]=useState('');
 const hazardLock=useRef(false);
 // Read projections and native receipts must refer to the same saved time
 // and effect inventory; reject a stale click rather than replaying a buff.
 const effectsCurrent=(p:SavedSessionProgress)=>JSON.stringify(p.partyCompiledEffects??{})===JSON.stringify(autosavePayload.partyCompiledEffects??{})&&p.restClock?.totalMinutes===autosavePayload.restClock?.totalMinutes;
 const {partyHp,partyConditions,simpleHazardStates,sessionFlags}=autosavePayload;
  const hazardChoices=currentNode?.type==='exploration'?sideOfficeChoices(currentNode,autosavePayload,party):[];
  const pendingHazard=!!pendingHazardIssue(simpleHazardStates);
  const pit=autosavePayload.pitEncounter,activePit=!!pit&&!pit.resolved;
  const pitEntries=currentNode?.type==='exploration'?pitEntryChoices(currentNode,autosavePayload,party):[];
  const pitActions=pitTurnChoices(autosavePayload,party);
  const pitTurnName=party.find(p=>p.id===pit?.order[pit.cursor]?.id)?.name;
  const frozen=autosavePayload.frozenEncounter;
  const frozenActions=currentNode?.type==='exploration'?frozenChoices(currentNode,autosavePayload,party):[];
  const complex=autosavePayload.complexHazardEncounter;
  const complexActions=currentNode?.type==='exploration'?complexHazardChoices(currentNode,autosavePayload,party):[];
  const areaChoices=currentNode?.type==='exploration'?areaApproachChoices(currentNode,autosavePayload,party):[];
  const noose=autosavePayload.nooseEncounter;
  const nooseActions=currentNode?.type==='exploration'?nooseChoices(currentNode,autosavePayload,party):[];
  const handleNoose=async(action:NooseAction)=>{
   if(hazardLock.current||pendingHazard||activePit||frozen||complex||!nooseActions.some(c=>JSON.stringify(c.action)===JSON.stringify(action)))return;
   hazardLock.current=true;flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
   try{
    const progress=loadSessionProgress(campaignId,session);
    if(!progress||!effectsCurrent(progress)||progress.currentNodeId!==currentNode?.id||JSON.stringify(progress.nooseEncounter)!==JSON.stringify(noose)||JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions??{})||JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates??{})||JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags))throw Error('Noose checkpoint not current');
    const result=await commitNooseAction(campaignId,session,progress,party,action,crypto.randomUUID(),{next:Math.random});
    adoptHazard(result);const phase=result.simpleHazardStates?.['hazard-s2-culvert-noose']?.phase;setHazardMessage(result.nooseEncounter?'The scout is caught in the web.':phase==='disabled'?'The noose is disabled.':phase==='discovered'?'Disable attempt failed; the noose remains armed.':'The noose is spent.');
   }catch(error){setHazardMessage(String(error));}
   finally{hazardLock.current=false;setHazardBusy(false);}
  };
  // Hazard-save reactions are the player's call, asked just before the save.
  const askHazardReaction=(actorId:string)=>{
   const pc=party.find(p=>p.id===actorId||'comb-pc-'+p.id===actorId);
   return window.confirm((pc?.name??'Your cleric')+' is about to roll a save against the hazard. Use Premonition of Avoidance (reaction, +2 circumstance to this save)?');
  };
  const handleAreaApproach=async(action:AreaApproach)=>{
   if(hazardLock.current||pendingHazard||activePit||frozen||complex||!areaChoices.some(c=>JSON.stringify(c.action)===JSON.stringify(action)))return;
   hazardLock.current=true;flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
   try{
    const progress=loadSessionProgress(campaignId,session);
    if(!progress||!effectsCurrent(progress)||progress.currentNodeId!==currentNode?.id||JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions??{})||JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates??{})||JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags))throw Error('Area hazard checkpoint not current');
    const result=await commitAreaApproach(campaignId,session,progress,party,action,crypto.randomUUID(),{next:Math.random},askHazardReaction);
    adoptHazard(result.progress);
    setHazardMessage(result.receipt.request.actionId==='hazard:disable'?(result.receipt.events[0]?.data.degree==='success'||result.receipt.events[0]?.data.degree==='criticalSuccess'?'The hazard is disabled.':'Disable attempt failed; the hazard remains armed.'):'The hazard is spent. '+result.receipt.request.targetIds.length+' agent(s) were in the affected area.');
   }catch(error){setHazardMessage(String(error));}
   finally{hazardLock.current=false;setHazardBusy(false);}
  };
  const handleComplex=async(action:ComplexHazardAction)=>{
   if(hazardLock.current||pendingHazard||activePit||frozen)return;
   hazardLock.current=true;flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
   try{
    const progress=loadSessionProgress(campaignId,session);
    if(!progress||!effectsCurrent(progress)||progress.currentNodeId!==currentNode?.id||JSON.stringify(progress.complexHazardEncounter)!==JSON.stringify(complex)||JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions)||JSON.stringify(progress.partyCasters??{})!==JSON.stringify(autosavePayload.partyCasters??{})||JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates)||JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags))throw Error('Complex hazard checkpoint not current');
    const result=await commitComplexHazardAction(campaignId,session,progress,party,action,crypto.randomUUID(),{next:Math.random});
    adoptHazard(result);setHazardMessage(result.complexHazardEncounter?.message??'Hazard interaction settled.');
   }catch(error){setHazardMessage(String(error));}
   finally{hazardLock.current=false;setHazardBusy(false);}
  };
  const handleFrozen=async(action:FrozenAction)=>{
   if(hazardLock.current||pendingHazard||activePit||complex)return;
   hazardLock.current=true;flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
   try{
    const progress=loadSessionProgress(campaignId,session);
    if(!progress||!effectsCurrent(progress)||progress.currentNodeId!==currentNode?.id||JSON.stringify(progress.frozenEncounter)!==JSON.stringify(frozen)||JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions)||JSON.stringify(progress.partyCasters??{})!==JSON.stringify(autosavePayload.partyCasters??{})||JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates)||JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags))throw Error('Frozen Moment checkpoint not current');
    const result=await commitFrozenAction(campaignId,session,progress,party,action,crypto.randomUUID(),{next:Math.random});
    adoptHazard(result);setHazardMessage(result.frozenEncounter?'The temporal ward is active.':result.sessionFlags.includes('hazard-overcome:hazard-s18-frozen-moment')?'The ward has been overcome.':'The ward remains armed.');
   }catch(error){setHazardMessage(String(error));}
   finally{hazardLock.current=false;setHazardBusy(false);}
  };
  const handlePit=async(action:PitAction)=>{
   if(hazardLock.current||pendingHazard)return;
   hazardLock.current=true;flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
   try{
    const progress=loadSessionProgress(campaignId,session);
    if(!progress||!effectsCurrent(progress)||JSON.stringify(progress.pitEncounter)!==JSON.stringify(pit)||JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions))throw Error('Pit checkpoint not current');
    const result=await commitPitAction(campaignId,session,progress,party,action,sides=>Math.floor(Math.random()*sides)+1);
    adoptHazard(result);setHazardMessage(result.pitEncounter?.message??'');
   }catch(error){setHazardMessage(String(error));}
   finally{hazardLock.current=false;setHazardBusy(false);}
  };

  const handleSideOfficeHazard=async(kind:'entry'|'disable'|'counteract'|'resume',actorId?:string,optionKey?:string,rank?:number)=>{
    if(hazardLock.current||currentNode?.type!=='exploration'||!supportedSoloHazardScene(currentNode.id))return;
    const choice=hazardChoices.find(p=>p.id===actorId),actor=party.find(p=>p.id===actorId);
    if(kind==='resume'?!pendingHazard:!choice||!actor||pendingHazard||kind==='disable'&&!choice.disable||kind==='counteract'&&!choice.counteracts.some(c=>c.key===optionKey&&c.rank===rank))return;
    const tunnel=currentNode.id===supplyTunnelSceneId,latch=currentNode.id===latchSceneId;
    if(!window.confirm(kind==='counteract'?'Cast Dispel Magic from the clear approach to the discovered rune? The selected spell slot will be spent even if the attempt fails. A critical failure can trigger the hazard. Independent companions wait outside.':latch?'Proceed with one agent grasping or working on the optional lockup latch while independent companions wait clear? Optional defensive reactions are not yet supported.':tunnel?'Send one agent into the optional supply tunnel while the others and independent companions wait outside the burst area? Optional defensive reactions are not yet supported.':'Proceed with this approach while independent companions wait outside? Shield Block will be offered when available; other optional defensive reactions are not yet supported.'))return;
    hazardLock.current=true;
    flushSync(()=>{setHazardBusy(true);setHazardMessage('');});
    try{
      const progress=loadSessionProgress(campaignId,session);
      if(!progress||!effectsCurrent(progress)||progress.currentNodeId!==currentNode.id||
         JSON.stringify(progress.partyHp)!==JSON.stringify(partyHp)||
         JSON.stringify(progress.partyConditions??{})!==JSON.stringify(partyConditions)||
         JSON.stringify(progress.simpleHazardStates??{})!==JSON.stringify(simpleHazardStates)||
         JSON.stringify(progress.sessionFlags)!==JSON.stringify(sessionFlags)||
         JSON.stringify(progress.partyCasters??{})!==JSON.stringify(autosavePayload.partyCasters??{}))throw Error('Expedition checkpoint not current; try again.');
      const random={next:Math.random};
      const projector=sideOfficeProjection((damage,hardness)=>window.confirm('Shield Block: incoming physical damage '+damage+', Hardness '+hardness+'. Use the reaction?'),askHazardReaction);
      if(kind==='resume'){
        const result=await resolvePendingCampaignHazard(campaignId,session,progress,party,projector,random);
        adoptHazard(result.progress);setHazardMessage('The hazard is spent.');
      }else{
        const transactionId=crypto.randomUUID();
        // Access is the authored solo entry or safe-side socket action, not a
        // fabricated map collision. The native eligibility is checked again.
        const liveChoice=sideOfficeChoices(currentNode,progress,party).find(p=>p.id===actorId);
        if(!actor||!liveChoice||kind==='disable'&&!liveChoice.disable||kind==='counteract'&&!liveChoice.counteracts.some(c=>c.key===optionKey&&c.rank===rank))throw Error('Approach unavailable');
        const request=kind==='entry'?{kind,actor,transactionId,pressureConfirmed:!latch,latchContactConfirmed:latch,triggerSettlementReady:true}:
          kind==='counteract'?{kind,actor,transactionId,optionKey:optionKey!,rank:rank!,lineOfEffectAndRangeReady:true,triggerSettlementReady:true}:
          {kind,actor,transactionId,authority:{accessAndToolkitReady:true,triggerSettlementReady:true}};
        const result=await executeCampaignHazardAttempt(campaignId,session,progress,party,request,projector,random,adoptHazard);
        adoptHazard(result.progress);
        const phase=result.progress.simpleHazardStates?.[soloHazardPlacement(currentNode.id)!]?.phase;
        setHazardMessage(phase==='disabled'?'The hazard is disabled.':phase==='spent'?'The hazard is spent.':'The hazard remains armed; you may try again or leave.');
      }
    }catch(error){setHazardMessage(String(error));}
    finally{hazardLock.current=false;setHazardBusy(false);}
  };


 return {askHazardReaction,noose,nooseActions,handleNoose,areaChoices,handleAreaApproach,hazardChoices,pendingHazard,hazardBusy,hazardMessage,handleSideOfficeHazard,pit,activePit,pitEntries,pitActions,pitTurnName,handlePit,frozen,frozenActions,handleFrozen,complex,complexActions,handleComplex,activeHazard:activePit||!!frozen||!!complex||!!noose};
}

export function SessionHazardGate({context}:{context:ReturnType<typeof useSessionHazardInteraction>&{onRestoreRest:()=>void}}){
  if(context.hazardBusy)return <div role="status" className="p-6">Resolving optional hazard…</div>;
  if(context.noose){
   const e=context.noose,a=e.snapshot.state.find(a=>a.sourceCharacterId===e.scoutId)!,owner=e.snapshot.state.find(a=>a.id===e.turnOwnerId)!;
   return <section className="p-4 space-y-3"><h2 className="font-bold">Web Lurker Noose · Round {e.round}</h2>
    <p>{a.name} · {a.currentHp}/{a.maxHp} HP · Grabbed and suspended</p>
    <p>{owner.name}’s turn · {owner.actionsRemaining} actions remaining · Noose HP {e.objectHp}/10</p>
    <p>Escape DC 22. The scout takes 1d6 bludgeoning damage at the end of each of their turns. Allies can Strike the webbing from the safe ledge.</p>
    <p role="status">{context.hazardMessage}</p>
    <div className="flex flex-wrap gap-2">{context.nooseActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>void context.handleNoose(action)}>{label}</button>)}</div>
    {!context.nooseActions.length&&<p>No conscious rescuer can act. Reload the last rest if the encounter cannot continue.</p>}
    <button className="rounded border p-2" onClick={context.onRestoreRest}>Reload last rest</button></section>;
  }
  if(context.complex){
   const e=context.complex,s=e.snapshot.state,r=s.routine,owner=s.combatants.find(a=>a.id===e.order[e.cursor]);
   return <section className="p-4 space-y-3"><h2 className="font-bold">{r?.kind==='moving'?'Flensing Blades':"Banshee's Symphony"} · Round {e.round}</h2>
    <p>{s.disabled||r?.kind==='echo'&&r.value.ended?'Hazard ended; settle remaining injuries.':r?.kind==='moving'?'Disabling successes '+r.value.successes+'/4 · Blades '+r.value.positionId:r?.kind==='echo'?'Disabling successes '+r.value.successes+'/3 · '+r.value.failedLast.length+' possible emitters':''}</p>
    <p>{owner?.name??'Hazard'} · {owner?.actionsRemaining??0} actions remaining</p>
    <div className="grid grid-cols-2 gap-2">{s.combatants.map(a=><div key={a.id} className="border rounded p-2"><strong>{a.name}</strong><div>{a.currentHp}/{a.maxHp} HP · ({a.x},{a.y})</div><div>{a.conditions.map(c=>c.name+(c.value?' '+c.value:'')).join(', ')}</div></div>)}</div>
    <p role="status">{context.hazardMessage||e.message}</p><div className="flex flex-wrap gap-2">{context.complexActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>void context.handleComplex(action)}>{label}</button>)}</div>
    <button className="rounded border p-2" onClick={context.onRestoreRest}>Reload last rest</button></section>;
  }
  if(context.frozen){const r=context.frozen.snapshot.state.routine;return <section className="p-4 space-y-3"><h2 className="font-bold">Frozen Moment</h2><p>{r?.kind==='frozen'?r.value.targets.map(t=>context.frozen!.snapshot.state.combatants.find(a=>a.id===t.actorId)?.name).join(', '):''} trapped in the ward. Only Recall Knowledge is possible for trapped agents. Every minute spent trapped requires another Will save.</p><p role="status">{context.hazardMessage}</p><div className="flex flex-wrap gap-2">{context.frozenActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>void context.handleFrozen(action)}>{label}</button>)}</div><button className="rounded border p-2" onClick={context.onRestoreRest}>Reload last rest</button></section>;}
  if(context.activePit&&context.pit){const p=context.pit;return <section className="p-4 space-y-3"><h2 className="font-bold">Drowning Pit — round {p.round}</h2><p>Water {p.state.routine.meter}/30 ft · Scout height {p.heightFt} ft · Door {p.state.door} · Active spouts {4-p.state.routine.inactiveComponents.length}</p>{p.breath&&<p>Breath: {p.breath.remaining} rounds</p>}<p>{context.pitTurnName} — {p.actions} actions remaining</p><p role="status">{context.hazardMessage||p.message}</p><div className="flex flex-wrap gap-2">{context.pitActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>void context.handlePit(action)}>{label}</button>)}</div><button className="rounded border p-2" onClick={context.onRestoreRest}>Reload last rest</button></section>;}
  if(context.pendingHazard)return <section className="p-6 space-y-3"><h2>Resolve the reserved hazard</h2><p>{context.hazardMessage||'The trap has triggered. Settle its response before continuing.'}</p><button type="button" onClick={()=>void context.handleSideOfficeHazard('resume')}>Resolve trap</button><button type="button" onClick={context.onRestoreRest}>Reload last rest</button></section>;
  return null;
}
