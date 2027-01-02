import {creatureDistanceFt} from '../combat/gridGeometry';
import {innovationLineSource,innovationLineOptions} from './inventorExplode';
import {surroundsUser} from './impulseActions';
import {GORILLA_POUND,WOLF_DRAG,TIGER_SLASH,TIGER_SLASH_PUSH,ONE_INCH_PUNCH,ONE_INCH_PUNCH_THREE,monkStrikeIds,monkStrikeRequest,monkStrikeAvailable} from './monkStrikeActions';
import {weaponReady} from '../../playerEquipmentRules';
import {MOUNTAIN_STRONGHOLD} from '../combat/monkFeatRules';
import {TRIBUTARY_CIRCULATION,TRIBUTARY_RECOVERY,monkDefenseRequest,tributaryRecoveryAvailable} from './monkDefenseActions';
import {EXPLODE} from './inventorInnovation';
import {explodeRequest,explodeIssue} from './inventorExplode';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {BoardClassContext} from './boardClassActions';
import {TAUNT,tauntIssue} from './guardianActions';
import {tauntRequest} from './guardianTauntAction';
import {OVERDRIVE,overdriveIssue} from './inventorOverdrive';
import {overdriveRequest} from './inventorOverdriveAction';
import {L4_CLASS_FEAT_ACTION_SPECS,l4ActionFeatId,type L4ActionSpec} from './l4ClassFeatActionSpecs';
import {l4ActionIssue,l4ActionModes,l4ActionNeedsSquare,l4ActionTargets,l4ClassFeatRequest} from './l4ClassFeatActions';
import {SOCIAL_STYLES,openingAllies,socialStyleWeapons} from './socialStyles';
import {ancestryBreath,ancestryBreathIds,ancestryBreathModes} from './dragonbloodBreath';
import {featActionIssue,featActionOffer,featActionRequest} from './featActionOffers';
import type {Json} from '../core/contracts';
import type {SocialChoice} from './nativeSocialChecks';
import {demoralizeRequest,feintRequest,socialStyleAvailable} from './ordinaryTacticalActions';
import {modeOptions,type MapChoiceOption} from './boardMapChoice';
type Ports=Pick<BoardClassContext,'boardStrikeGeometry'|'selectedTarget'|'encounter'|'tileMap'|'lightSources'|'darknessZones'|'storedCombatants'|'setCombatants'|'pushLog'|'round'|'dispatchBoardTransaction'|'pilotSequence'|'setBoardChoice'|'startAreaAim'>;
type Choose=(title:string,options:readonly (string|MapChoiceOption)[],onPick:(index:number)=>void)=>void;
const named=(creatures:readonly Pick<Combatant,'id'|'name'>[]):MapChoiceOption[]=>creatures.map(c=>({label:c.name,targetId:c.id}));
/** Ask on the board. One legal answer is not a choice. */
const chooser=(setBoardChoice:Ports['setBoardChoice']):Choose=>(title,options,onPick)=>options.length===1||!setBoardChoice?onPick(0):setBoardChoice({title,options:options.map(o=>typeof o==='string'?{label:o}:o),onPick});
/** Actions from the shared class feat table: ask for every open choice (which
 * version, whom, how), then dispatch. One legal answer is not a choice. */
export function handleSharedFeatAction(feat:Pick<ImportedFeat,'name'|'publishedFeatSourceId'>,actor:Combatant,{boardStrikeGeometry,selectedTarget,storedCombatants:state,pushLog,dispatchBoardTransaction,pilotSequence,setBoardChoice,startAreaAim}:Ports):boolean{
    const name=feat.name.trim().toLowerCase();
    const specs=L4_CLASS_FEAT_ACTION_SPECS.filter(s=>!s.triggered&&(feat.publishedFeatSourceId?l4ActionFeatId(s)===feat.publishedFeatSourceId:!s.feat&&s.name.toLowerCase()===name));
    if(!specs.length)return false;
    const geometry=boardStrikeGeometry(),g=geometry.strike;
    const choose=chooser(setBoardChoice);
    const refuse=(detail:string)=>pushLog({actorName:actor.name,side:'pc',action:feat.name,detail});
    const issueFor=(s:L4ActionSpec,targetId?:string)=>l4ActionNeedsSquare(s.id)&&s.target==='self'?undefined:l4ActionIssue(state,actor.id,s.id,targetId,l4ActionModes(state,actor.id,s.id,targetId,g)[0]?.key,g);
    const targetsFor=(s:L4ActionSpec)=>s.target==='self'?[]:l4ActionTargets(state,actor.id,s.id,g);
    const cost=(s:L4ActionSpec)=>s.cost??1;
    const open=specs.filter(s=>cost(s)<=actor.actionsRemaining&&(s.target==='self'?!issueFor(s):targetsFor(s).length>0));
    if(!open.length){
      const affordable=specs.find(s=>cost(s)<=actor.actionsRemaining);
      // With a foe selected, say what stops the nearest ally instead of "Choose an ally".
      const near=affordable?.ally&&selectedTarget?.side!==actor.side?state.filter(c=>c.side===actor.side&&c.id!==actor.id&&!c.defeated).sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b))[0]:selectedTarget;
      refuse(!affordable?'Not enough actions.':(affordable.target==='self'?issueFor(affordable):near?issueFor(affordable,near.id):undefined)??'No legal target.');
      return true;
    }
    choose(feat.name,open.map(s=>s.name+(cost(s)?' ('+'◆'.repeat(cost(s))+')':' (free)')),v=>{
      const spec=open[v];
      // An impulse is aimed on the map, as a spell is.
      if(spec.target!=='self'&&spec.traits.includes('impulse')&&!l4ActionNeedsSquare(spec.id)){startAreaAim({kind:'feat-target',actionId:spec.id});return;}
      const targets=targetsFor(spec);
      const send=(target?:Combatant)=>{
        if(l4ActionNeedsSquare(spec.id)||surroundsUser(spec.id)){startAreaAim(target?{kind:'granted-move',actionId:spec.id,targetId:target.id}:{kind:'class-feat-burst',actionId:spec.id});return;}
        const modes=l4ActionModes(state,actor.id,spec.id,target?.id,g);
        const dispatch=(mode?:string)=>{
          const issue=l4ActionIssue(state,actor.id,spec.id,target?.id,mode,g);
          if(issue){refuse(issue);return;}
          dispatchBoardTransaction(l4ClassFeatRequest('board:class-feat:'+(++pilotSequence.current),actor.id,spec.id,target?[target.id]:[],mode===undefined?undefined:{mode}),geometry);
        };
        if(modes.length)choose(feat.name+(target?': '+target.name:''),modeOptions(modes,feat.name),i=>dispatch(modes[i].key));
        else dispatch();
      };
      if(spec.target==='self'){send();return;}
      const chosen=targets.find(t=>t.id===selectedTarget?.id);
      if(chosen)send(chosen);
      else choose(feat.name+': choose a target',named(targets),i=>send(targets[i]));
    });
    return true;
}
/** Feats that make an ordinary Feint or Demoralize another way: ask for the
 * weapon and, where the feat allows it, who gets the opening. */
function handleSocialStyle(feat:ImportedFeat,actor:Combatant,{boardStrikeGeometry,selectedTarget,storedCombatants:state,pushLog,dispatchBoardTransaction,pilotSequence,setBoardChoice}:Ports):boolean{
    const name=feat.name.trim().toLowerCase(),style=SOCIAL_STYLES.find(s=>!s.many&&(feat.publishedFeatSourceId?s.id===feat.publishedFeatSourceId:s.name.toLowerCase()===name));
    if(!style)return false;
    const geometry=boardStrikeGeometry(),refuse=(detail:string)=>pushLog({actorName:actor.name,side:'pc',action:feat.name,detail});
    const target=selectedTarget&&state.find(c=>c.id===selectedTarget.id&&c.side==='enemy');
    if(!target){refuse('Choose an enemy.');return true;}
    const weapons=style.weapon?socialStyleWeapons(actor,style):[undefined];
    if(!weapons.length){refuse('No loaded weapon that fits.');return true;}
    const allies=style.allyOpening?openingAllies(state,actor,target):[];
    const options=weapons.flatMap(w=>[undefined,...allies].map(ally=>({choice:{style:style.id,...(w?{weaponId:w.id}:{}),...(ally?{allyId:ally.id}:{})},label:[w?.name,style.allyOpening?ally?'Opening for '+ally.name:'Opening for you':undefined].filter(Boolean).join(', ')})));
    const send=(choice:SocialChoice)=>{
      const issue=socialStyleAvailable(state,actor.id,target.id,choice,geometry.strike);
      if(issue){refuse(issue);return;}
      dispatchBoardTransaction((style.kind==='feint'?feintRequest:demoralizeRequest)('board:social-style:'+(++pilotSequence.current),actor.id,target.id,choice),geometry);
    };
    if(options.length===1||!setBoardChoice)send(options[0].choice);
    else setBoardChoice({title:feat.name+': '+target.name,options:options.map(o=>({label:o.label})),onPick:(i:number)=>send(options[i].choice)});
    return true;
}
/** Feat actions from the offer table, and ancestry breaths: ask for what is
 * open, then dispatch. The action's own checks decide what is legal, and a
 * refused use costs nothing. */
function handleFeatActionOffer(feat:ImportedFeat,actor:Combatant,{boardStrikeGeometry,selectedTarget,encounter,tileMap,round,storedCombatants:state,pushLog,dispatchBoardTransaction,pilotSequence,setBoardChoice,startAreaAim}:Ports):boolean{
    const refuse=(detail:string)=>pushLog({actorName:actor.name,side:'pc',action:feat.name,detail}),sourceId=feat.publishedFeatSourceId;
    if(sourceId&&ancestryBreathIds.includes(sourceId)){
      const nowSeconds=boardStrikeGeometry().strike?.nowSeconds,clock={encounterId:encounter.id,round,...(nowSeconds===undefined?{}:{nowSeconds})};
      const aim=(mode?:string)=>{
        const breath=ancestryBreath(actor,sourceId,clock,tileMap,mode);
        if(typeof breath==='string')refuse(breath);
        else if(actor.actionsRemaining<breath.actions)refuse('Not enough actions.');
        else startAreaAim({kind:'ancestry-breath',sourceId,...(mode?{mode}:{})});
      },modes=ancestryBreathModes(actor,sourceId),blocked=modes&&ancestryBreath(actor,sourceId,clock,tileMap,modes[0].key);
      if(!modes)aim();
      else if(typeof blocked==='string')refuse(blocked);
      else chooser(setBoardChoice)(feat.name,modes.map(m=>m.label),i=>aim(modes[i].key));
      return true;
    }
    const offer=featActionOffer(feat);
    if(!offer)return false;
    const geometry=boardStrikeGeometry(),choose=chooser(setBoardChoice);
    const request=(targetIds:readonly string[],choices?:Record<string,Json>)=>featActionRequest('board:feat-action:'+(++pilotSequence.current),actor.id,offer,targetIds,choices);
    const issue=(targetIds:readonly string[],choices?:Record<string,Json>)=>featActionIssue(state,featActionRequest('preview:feat-action',actor.id,offer,targetIds,choices),geometry);
    const send=(targetIds:readonly string[],choices?:Record<string,Json>)=>{const refused=issue(targetIds,choices);if(refused)refuse(refused);else dispatchBoardTransaction(request(targetIds,choices),geometry);};
    if(offer.target==='self'){
      const options=(offer.uses?.(actor)??offer.choice?.options.map(o=>({label:o.label,choices:{[offer.choice!.key]:o.value} as Record<string,Json>})))?.filter((o,_i,all)=>all.length===1||!offer.uses||!issue([],o.choices));
      if(options&&!options.length){refuse(issue([],offer.uses?.(actor)[0]?.choices)??'Nothing to use it on.');return true;}
      const refused=issue([],options?.[0].choices);
      if(refused)refuse(refused);
      else if(options)choose(offer.choice?.title??feat.name,options.map(o=>o.label),i=>send([],options[i].choices));
      else send([]);
      return true;
    }
    const others=state.filter(c=>c.id!==actor.id&&!c.defeated);
    const legal=others.filter(t=>!issue([t.id]));
    if(!legal.length){refuse((selectedTarget?issue([selectedTarget.id]):undefined)??'No legal target.');return true;}
    const most=offer.target==='creatures'?offer.most?.(actor)??1:1,chosen=legal.find(t=>t.id===selectedTarget?.id);
    if(most===1||legal.length===1){
      if(chosen)send([chosen.id]);
      else choose(feat.name+': choose a target',named(legal),i=>send([legal[i].id]));
      return true;
    }
    // One creature at a time, until the player stops or the limit is reached.
    const pick=(ids:readonly string[]):void=>{
      const left=legal.filter(t=>!ids.includes(t.id));
      if(ids.length>=most||!left.length||!setBoardChoice){send(ids.length?ids:[left[0].id]);return;}
      setBoardChoice({title:feat.name+': '+(ids.length?ids.length+' of '+most+' chosen':'choose up to '+most),options:[...(ids.length?[{label:'Go'}]:[]),...named(left)],
        onPick:i=>{if(ids.length&&i===0)send(ids);else pick([...ids,left[i-(ids.length?1:0)].id]);}});
    };
    pick(chosen?[chosen.id]:[]);
    return true;
}
/** Keep the board adapter separate from class mechanics and the large action dispatcher. */
export function handleAdditionalClassAction(feat:ImportedFeat,activeCombatant:Combatant,ports:Ports):boolean {
    if(handleSharedFeatAction(feat,activeCombatant,ports)||handleSocialStyle(feat,activeCombatant,ports)||handleFeatActionOffer(feat,activeCombatant,ports))return true;
    const {boardStrikeGeometry,selectedTarget,encounter,tileMap,storedCombatants,pushLog,round,dispatchBoardTransaction,pilotSequence}=ports;
    if(feat.combatActionKey==='monk_strike'||monkStrikeIds.includes(feat.publishedFeatSourceId??'')){
      if(!selectedTarget)return true;
      const name=feat.name.trim().toLowerCase();
      let id=name==='gorilla pound'?GORILLA_POUND:name==='wolf drag'?WOLF_DRAG:name==='tiger slash'?TIGER_SLASH:ONE_INCH_PUNCH;
      if(id===ONE_INCH_PUNCH&&activeCombatant.actionsRemaining>=3&&window.confirm('Use three actions for twice the extra damage dice? Cancel to use two.'))id=ONE_INCH_PUNCH_THREE;
      const eligible=activeCombatant.weapons.filter(w=>weaponReady(activeCombatant,w)&&monkStrikeAvailable(activeCombatant,w,id));
      if(!eligible.length)return true;
      let weapon=eligible[0];
      if(eligible.length>1){
        const choice=window.prompt('Choose attack: '+eligible.map((w,i)=>(i+1)+'. '+w.name).join(', '),'1');
        const index=Number(choice)-1;if(choice===null||!Number.isInteger(index)||!eligible[index])return true;
        weapon=eligible[index];
      }
      if(id===TIGER_SLASH&&window.confirm('Push the target 5 feet directly away on a hit, if the destination is legal?'))id=TIGER_SLASH_PUSH;
      dispatchBoardTransaction(monkStrikeRequest('board:monk-strike:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,weapon.id,id),boardStrikeGeometry());
      return true;
    }
    if(feat.combatActionKey==='monk_defense'||feat.publishedFeatSourceId===MOUNTAIN_STRONGHOLD||feat.publishedFeatSourceId===TRIBUTARY_CIRCULATION){
      const geometry=boardStrikeGeometry(),mountain=feat.publishedFeatSourceId===MOUNTAIN_STRONGHOLD||feat.name.trim().toLowerCase()==='mountain stronghold';
      const recovery=!mountain&&activeCombatant.actionsRemaining>=2&&tributaryRecoveryAvailable(activeCombatant,geometry.strike)&&window.confirm('Spend two actions to also attempt DC 10 persistent poison recovery? Cancel to use one action.');
      dispatchBoardTransaction(monkDefenseRequest('board:monk-defense:'+(++pilotSequence.current),activeCombatant.id,mountain?MOUNTAIN_STRONGHOLD:recovery?TRIBUTARY_RECOVERY:TRIBUTARY_CIRCULATION),geometry);
      return true;
    }
    if(feat.publishedFeatSourceId===TAUNT){
      const geometry=boardStrikeGeometry(),g=geometry.strike,target=selectedTarget;
      if(!g||!target)return true;
      const issue=tauntIssue(storedCombatants,activeCombatant.id,target.id,g.turnOwnerId,g,'both');
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Taunt',detail:issue});return true;}
      dispatchBoardTransaction(tauntRequest('board:taunt:'+(++pilotSequence.current),activeCombatant.id,target.id,'both'),geometry);
      return true;
    }
    if(feat.publishedFeatSourceId&&innovationLineSource(feat.publishedFeatSourceId)){
      const rows=innovationLineOptions(storedCombatants,activeCombatant,feat.publishedFeatSourceId,boardStrikeGeometry().strike);
      if(!rows.length){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Requires a functioning equipped innovation'});return true;}
      chooser(ports.setBoardChoice)(feat.name,rows.map(r=>r.range+' feet'+(r.unstable?' (unstable)':'')),i=>ports.startAreaAim({kind:'innovation-line',actionId:rows[i].id}));
      return true;
    }
    if(feat.publishedFeatSourceId===EXPLODE){
      const geometry=boardStrikeGeometry(),g=geometry.strike;if(!g)return true;
      const request=explodeRequest('board:explode:'+(++pilotSequence.current),storedCombatants,activeCombatant,g);
      const issue=explodeIssue(storedCombatants,activeCombatant.id,request.targetIds,g);
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Explode',detail:issue});return true;}
      if(window.confirm('Explode: all '+request.targetIds.length+' nearby creatures (including allies) attempt basic Reflex saves. Continue?'))dispatchBoardTransaction(request,geometry);
      return true;
    }
    if(feat.publishedFeatSourceId===OVERDRIVE){
      const turnOwnerId=boardStrikeGeometry().strike?.turnOwnerId;
      const clock={encounterId:encounter.id,round};
      const issue=overdriveIssue(storedCombatants,activeCombatant.id,turnOwnerId,clock,tileMap);
      if(issue){pushLog({actorName:activeCombatant.name,side:'pc',action:'Overdrive',detail:issue});return true;}
      dispatchBoardTransaction(overdriveRequest('board:overdrive:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return true;
    }
    return false;
}
