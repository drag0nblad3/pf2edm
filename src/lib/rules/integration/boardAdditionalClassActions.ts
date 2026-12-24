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
import type {SocialChoice} from './nativeSocialChecks';
import {demoralizeRequest,feintRequest,socialStyleAvailable} from './ordinaryTacticalActions';
type Ports=Pick<BoardClassContext,'boardStrikeGeometry'|'selectedTarget'|'encounter'|'tileMap'|'lightSources'|'darknessZones'|'storedCombatants'|'setCombatants'|'pushLog'|'round'|'dispatchBoardTransaction'|'pilotSequence'|'setBoardChoice'|'startAreaAim'>;
type Choose=(title:string,labels:readonly string[],onPick:(index:number)=>void)=>void;
/** Actions from the shared class feat table: ask for every open choice (which
 * version, whom, how), then dispatch. One legal answer is not a choice. */
function handleSharedFeatAction(feat:ImportedFeat,actor:Combatant,{boardStrikeGeometry,selectedTarget,storedCombatants:state,pushLog,dispatchBoardTransaction,pilotSequence,setBoardChoice,startAreaAim}:Ports):boolean{
    const name=feat.name.trim().toLowerCase();
    const specs=L4_CLASS_FEAT_ACTION_SPECS.filter(s=>!s.triggered&&(feat.publishedFeatSourceId?l4ActionFeatId(s)===feat.publishedFeatSourceId:!s.feat&&s.name.toLowerCase()===name));
    if(!specs.length)return false;
    const geometry=boardStrikeGeometry(),g=geometry.strike;
    const choose:Choose=(title,labels,onPick)=>labels.length===1||!setBoardChoice?onPick(0):setBoardChoice({title,options:labels.map(label=>({label})),onPick});
    const refuse=(detail:string)=>pushLog({actorName:actor.name,side:'pc',action:feat.name,detail});
    const issueFor=(s:L4ActionSpec,targetId?:string)=>l4ActionNeedsSquare(s.id)?undefined:l4ActionIssue(state,actor.id,s.id,targetId,l4ActionModes(state,actor.id,s.id,targetId,g)[0]?.key,g);
    const targetsFor=(s:L4ActionSpec)=>s.target==='self'?[]:l4ActionTargets(state,actor.id,s.id,g);
    const cost=(s:L4ActionSpec)=>s.cost??1;
    const open=specs.filter(s=>cost(s)<=actor.actionsRemaining&&(s.target==='self'?!issueFor(s):targetsFor(s).length>0));
    if(!open.length){
      const affordable=specs.find(s=>cost(s)<=actor.actionsRemaining);
      refuse(!affordable?'Not enough actions.':(affordable.target==='self'?issueFor(affordable):selectedTarget?issueFor(affordable,selectedTarget.id):undefined)??'No legal target.');
      return true;
    }
    choose(feat.name,open.map(s=>s.name+(cost(s)?' ('+'◆'.repeat(cost(s))+')':' (free)')),v=>{
      const spec=open[v],targets=targetsFor(spec);
      if(l4ActionNeedsSquare(spec.id)){startAreaAim({kind:'class-feat-burst',actionId:spec.id});return;}
      const send=(target?:Combatant)=>{
        const modes=l4ActionModes(state,actor.id,spec.id,target?.id,g);
        const dispatch=(mode?:string)=>{
          const issue=l4ActionIssue(state,actor.id,spec.id,target?.id,mode,g);
          if(issue){refuse(issue);return;}
          dispatchBoardTransaction(l4ClassFeatRequest('board:class-feat:'+(++pilotSequence.current),actor.id,spec.id,target?[target.id]:[],mode===undefined?undefined:{mode}),geometry);
        };
        if(modes.length)choose(feat.name+(target?': '+target.name:''),modes.map(m=>m.label),i=>dispatch(modes[i].key));
        else dispatch();
      };
      if(spec.target==='self'){send();return;}
      const chosen=targets.find(t=>t.id===selectedTarget?.id);
      if(chosen)send(chosen);
      else choose(feat.name+': choose a target',targets.map(t=>t.name),i=>send(targets[i]));
    });
    return true;
}
/** Feats that make an ordinary Feint or Demoralize another way: ask for the
 * weapon and, where the feat allows it, who gets the opening. */
function handleSocialStyle(feat:ImportedFeat,actor:Combatant,{boardStrikeGeometry,selectedTarget,storedCombatants:state,pushLog,dispatchBoardTransaction,pilotSequence,setBoardChoice}:Ports):boolean{
    const name=feat.name.trim().toLowerCase(),style=SOCIAL_STYLES.find(s=>feat.publishedFeatSourceId?s.id===feat.publishedFeatSourceId:s.name.toLowerCase()===name);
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
/** Keep the board adapter separate from class mechanics and the large action dispatcher. */
export function handleAdditionalClassAction(feat:ImportedFeat,activeCombatant:Combatant,ports:Ports):boolean {
    if(handleSharedFeatAction(feat,activeCombatant,ports)||handleSocialStyle(feat,activeCombatant,ports))return true;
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
