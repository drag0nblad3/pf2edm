import type { Combatant, DegreeOfSuccess } from '../../../types/pf2e';
import { playSfx } from '../../sfx';
import { degreeLabel } from '../../pf2eRules';
import { SUDDEN_CHARGE } from './suddenCharge';
import { RUNNING_RELOAD } from './runningReload';
import { QUICK_DRAW } from './quickDraw';
import type { CombatantSnapshot } from './basicCombatActions';
import type { LegacyTriggerPhase } from './legacyReactiveStrike';
import type { BoardActionPresentation } from './boardTacticalSkillActions';

interface ReceiptPresentationContext extends BoardActionPresentation {
  combatantSnapshot: CombatantSnapshot;
  presentedPilotReceipts: { current: number };
  setReachSpellActive: (active: boolean) => void;
  enemyStepDelayRef: { current: number };
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase, strikeTarget?: Combatant) => void;
}

/** Translate committed rule receipts to player-facing logs and visual feedback. */
export function presentBoardReceipts({ combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog, spawnFloat, spawnVfx, showResultBanner, focusActionAndReturn, triggerUnitSlide, enemyStepDelayRef, triggerReactiveStrikes }: ReceiptPresentationContext) {
  const receipts = combatantSnapshot.receipts.slice(presentedPilotReceipts.current);
  presentedPilotReceipts.current = combatantSnapshot.receipts.length;
  for (const receipt of receipts) {
    const actor = combatantSnapshot.state.find(c => c.id === receipt.request.actorId);
    if(!actor)continue;
    setReachSpellActive(false);
    // Presentation is derived from newly committed events, including nested
    // reactions. Enemy AC is deliberately not printed in player-facing logs.
    for(const change of receipt.changes){
      if(change.type!=='strike.shield')continue;
      const defender=combatantSnapshot.state.find(c=>c.id===change.entityId);
      if(defender){
        playSfx('shieldBlock');
        pushLog({actorName:defender.name,side:defender.side,action:'Shield Block',detail:'Shield HP: '+change.data.hp+(change.data.broken?' (broken)':'')+'.'});
      }
    }
    for(const event of receipt.events){
      const a=combatantSnapshot.state.find(c=>c.id===event.actorId),t=combatantSnapshot.state.find(c=>c.id===event.targetIds[0]);
      if(event.type==='check.after'&&event.actionId==='basic:strike'&&a&&t){
        const degree=event.data.degree as DegreeOfSuccess|undefined;
        const detail=degree?'Rolled '+event.data.total+' — '+degreeLabel(degree):'Visibility flat check failed.';
        pushLog({actorName:a.name,side:a.side,action:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',detail,degree});
        if(!degree||degree==='failure'||degree==='criticalFailure'){playSfx('miss');spawnFloat(t.x,t.y,'MISS','miss');}
      }
      if(event.actionId==='critical-specialization'&&event.type==='condition.apply'&&a&&t){
        spawnFloat(t.x,t.y,String(event.data.condition),'condition');
        pushLog({actorName:a.name,side:a.side,action:'Critical specialization',detail:t.name+' gains '+String(event.data.condition)+'.'});
      }
      if(event.type==='damage.after'&&event.actionId==='basic:strike'&&a&&t){
        const amount=Number(event.data.amount);
        playSfx('hit');spawnFloat(t.x,t.y,'-'+amount,'hit');
        pushLog({actorName:a.name,side:a.side,action:'Damage',detail:t.name+' takes '+amount+' damage.'});
        showResultBanner({actorName:a.name,actionName:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',headline:'Hit '+t.name,highlightValue:'-'+amount+' HP',detail:t.name+' takes '+amount+' damage.',tone:'hit'});
      }
    }
    if(receipt.request.actionId.startsWith('spell:compiled-effect:')){
      const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
      const applied=receipt.changes.find(c=>c.type==='spell.compiled-effect');
      const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
      const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':applied?(target?.name??'Target')+' gains '+String(applied.data.effectName)+' ('+String(applied.data.rounds)+' rounds).':receipt.events.some(e=>e.data.immune===true)?'Target immune.':'Targeting flat check failed.';
      if(applied&&target){
        spawnFloat(target.x,target.y,String(applied.data.effectName),'condition');
        spawnVfx({kind:'spell_bolt',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
        focusActionAndReturn([actor,target],900);
      }
      playSfx(applied?'hit':'miss');
      pushLog({actorName:actor.name,side:actor.side,action:name,detail});
      showResultBanner({actorName:actor.name,actionName:name,headline:applied?'Effect applied':receipt.status==='disrupted'?'Spell disrupted':'No effect',detail,tone:applied?'hit':'info'});
      continue;
    }
    if(receipt.request.actionId.startsWith('spell:direct-save:')){
      const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
      const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
      const save=receipt.events.find(e=>e.type==='check.degree');
      const damage=receipt.events.find(e=>e.type==='damage.after');
      const degree=save?.data.degree as DegreeOfSuccess|undefined;
      const amount=Number(damage?.data.amount??0);
      const conditions=receipt.events.filter(e=>e.type==='condition.apply').map(e=>String(e.data.condition)+(e.data.value===undefined?'':' '+e.data.value));
      const immune=receipt.events.some(e=>e.data.immune===true);
      const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':immune?'Target immune.':degree
        ?(target?.name??'Target')+': '+degreeLabel(degree)+(damage?' · '+amount+' damage':'')+(conditions.length?' · '+conditions.join(', '):'')
        :'Targeting flat check failed.';
      if(target&&receipt.status==='completed'){
        if(damage)spawnFloat(target.x,target.y,'-'+amount,degree==='criticalFailure'?'crit':'hit');
        for(const condition of conditions)spawnFloat(target.x,target.y,condition,'condition');
        if(immune||!degree)spawnFloat(target.x,target.y,immune?'IMMUNE':'MISS','miss');
        spawnVfx({kind:'spell_bolt',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
        focusActionAndReturn([actor,target],900);
      }
      playSfx(receipt.status==='disrupted'||immune||!degree?'miss':degree==='criticalFailure'?'crit':'hit');
      pushLog({actorName:actor.name,side:actor.side,action:name,detail,degree});
      showResultBanner({actorName:actor.name,actionName:name,headline:receipt.status==='disrupted'?'Spell disrupted':degree?degreeLabel(degree):immune?'Immune':'Missed',detail,tone:receipt.status==='disrupted'||immune||!degree?'info':'hit'});
      continue;
    }
    if(receipt.request.actionId==='basic:raise-shield'&&receipt.status==='completed')
      pushLog({actorName:actor.name,side:actor.side,action:'Raise Shield (1◆)',detail:'+'+(actor.shield?.acBonus??0)+' circumstance AC.'});
    else if(receipt.request.actionId===SUDDEN_CHARGE){
      const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
      if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);playSfx('move');}
      pushLog({actorName:actor.name,side:actor.side,action:'Sudden Charge (2◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Charge ended at ('+actor.x+', '+actor.y+').'});
    }
    else if(receipt.request.actionId===RUNNING_RELOAD){
      const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
      const reload=receipt.changes.find(c=>c.type==='equipment.change');
      if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);playSfx('move');}
      pushLog({actorName:actor.name,side:actor.side,action:'Running Reload (1◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Moved and reloaded '+String(reload?.data.name??'weapon')+'.'});
    }
    else if(receipt.request.actionId===QUICK_DRAW){
      const drawn=receipt.changes.find(c=>c.type==='equipment.change');
      pushLog({actorName:actor.name,side:actor.side,action:'Quick Draw (1◆)',detail:receipt.status==='disrupted'?(drawn?'Weapon drawn; Strike interrupted.':'Draw disrupted; action spent.'):'Drew '+String(drawn?.data.name??'weapon')+' and made a Strike.'});
    }
    else if(['basic:draw','basic:stow','basic:reload','basic:grip-two','basic:grip-one','basic:release-grip'].includes(receipt.request.actionId)){
      const change=receipt.changes.find(c=>c.type==='equipment.change');
      const action=receipt.request.actionId==='basic:draw'?'Draw':receipt.request.actionId==='basic:stow'?'Stow':receipt.request.actionId==='basic:reload'?'Reload':receipt.request.actionId==='basic:grip-two'?'Two-hand grip (1◆)':receipt.request.actionId==='basic:grip-one'?'One-hand grip (1◆)':'Release grip (free)';
      pushLog({actorName:actor.name,side:actor.side,action,detail:receipt.status==='disrupted'?(receipt.request.actionId==='basic:release-grip'?'Release disrupted.':'Manipulate action disrupted; action spent.'):String(change?.data.name??'Equipment updated')});
    }
    else if(receipt.request.actionId==='basic:step'||receipt.request.actionId==='basic:stride'){
      const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
      if(!move||typeof move.fromX!=='number'||typeof move.fromY!=='number'){
        if(receipt.status==='disrupted')pushLog({actorName:actor.name,side:actor.side,action:'Movement interrupted',detail:'Could not leave the starting square.'});
        continue;
      }
      const ms=triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);
      if(actor.side==='enemy')enemyStepDelayRef.current=ms+260;
      playSfx('move');
      pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId==='basic:step'?'Step':'Stride',
        detail:(receipt.status==='disrupted'?'Interrupted at (':'Moved to (')+actor.x+', '+actor.y+') at '+actor.zFt+' ft elevation.'});
    }
    else if(receipt.request.actionId==='basic:stand'){
      spawnFloat(actor.x,actor.y,'STOOD UP','info');
      pushLog({actorName:actor.name,side:actor.side,action:'Stand (1◆)',detail:'Stood up from Prone.'});
      // Stationary move triggers at completion. Legacy reaction execution is
      // still outside the resolver; do not pretend this is a resumable window.
      triggerReactiveStrikes(actor,actor,'Stand','stationary');
    }
  }
}
