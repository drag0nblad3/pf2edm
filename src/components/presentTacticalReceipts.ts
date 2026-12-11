import {RESUSCITATE} from '../lib/rules/integration/nativeResuscitate';
import {TREAT_POISON} from '../lib/rules/integration/nativePoisonTreatment';
import {FIRST_AID} from '../lib/rules/integration/nativeFirstAid';
import {TREAT_CONDITION,PREPARE_CONDITION} from '../lib/rules/integration/nativeConditionTreatment';
import {DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT} from '../lib/rules/integration/medicActions';
import {BATTLE_MEDICINE} from '../lib/rules/integration/nativeBattleMedicine';
import {presentDamageActivityEvent} from './presentDamageActivityEvent';
import {presentPlayerAbilityReceipt} from './presentPlayerAbilityReceipt';
import {STRIKE_FOLLOWUP} from '../lib/rules/integration/strikeFollowupDefinitions';
import {movementMotions} from '../lib/rules/integration/movementPresentation';
import { presentSpellReceipt } from './presentSpellReceipt';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, DRINK_CHALICE } from '../lib/rules/integration/thaumaturgeActions';
import { cellsForCombatant, defenseOverlayItemsFromEventData } from '../lib/rules/combat/attackVfx';
import { SUDDEN_CHARGE } from '../lib/rules/integration/suddenCharge';
import { RUNNING_RELOAD } from '../lib/rules/integration/runningReload';
import { QUICK_DRAW } from '../lib/rules/integration/quickDraw';
import { CROSSBOW_ACE_COVER, CROSSBOW_ACE_DIVERSION } from '../lib/rules/integration/equipmentActions';
import { ACTIVATE_DEFENSES } from '../lib/rules/integration/clockworkSoldier';
import { PACK_SEEK } from '../lib/rules/integration/packAnimalSeek';
import { MIST_CONSTRICT, WOLF_WORRY } from '../lib/rules/integration/monsterConstrict';
import { MORAY_PHARYNGEAL_JAWS } from '../lib/rules/integration/morayJaws';
import { MONSTER_GRAB, heldStatisticModifier } from '../lib/rules/integration/monsterGrab';
import { WOLF_KNOCKDOWN } from '../lib/rules/integration/packAnimals';
import { ASTRAL_POUNCE } from '../lib/rules/integration/astralPounce';
import { ASTRAL_BLINK } from '../lib/rules/integration/astralBlink';
import { HEFT_CRATE } from '../lib/rules/integration/battlefieldObjects';
import { GUARD_RELOAD } from '../lib/rules/integration/guardWeapons';
import { wispDarkState } from '../lib/rules/integration/wispVisibility';
import { type LegacyTriggerPhase } from '../lib/rules/integration/legacyReactiveStrike';
import { Combatant, CombatLogEntry, DegreeOfSuccess } from '../types/pf2e';
import { degreeLabel } from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { vfxColorForDamageType } from './CombatVfxLayer';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import type {createTacticalVfxActions} from './createTacticalVfxActions';
import type {useTacticalCamera} from './useTacticalCamera';
type ReceiptPorts=ReturnType<typeof createTacticalVfxActions> & {
 combatantSnapshot:RuleSnapshot<Combatant[]>;
 presentedPilotReceipts:{current:number};
 setReachSpellActive:(active:boolean)=>void;
 setConsumablesUsedByPc:(update:(prev:Record<string,string[]>)=>Record<string,string[]>)=>void;
 pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void;
 focusActionAndReturn:ReturnType<typeof useTacticalCamera>['focusActionAndReturn'];
 enemyStepDelayRef:{current:number};
 combatants:Combatant[];
 triggerReactiveStrikes:(actor:Combatant,from:{x:number;y:number;zFt:number},reason:string,phase:LegacyTriggerPhase,strikeTarget?:Combatant)=>void;
};
export function presentTacticalReceipts({combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog, spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, focusActionAndReturn, showResultBanner, triggerUnitSlide, enemyStepDelayRef, combatants, triggerReactiveStrikes,setConsumablesUsedByPc}:ReceiptPorts){
    const receipts = combatantSnapshot.receipts.slice(presentedPilotReceipts.current);
    presentedPilotReceipts.current = combatantSnapshot.receipts.length;
    for (const receipt of receipts) {
      const actor = combatantSnapshot.state.find(c => c.id === receipt.request.actorId);
      if(!actor)continue;
      for(const debit of receipt.changes.filter(c=>c.type==='spell.debit')){
        const key=debit.data.optionKey;
        const itemId=typeof key==='string'?key.match(/^scroll:\d+:(.+)$/)?.[1]:undefined;
        const item=itemId&&actor.consumables?.find(i=>i.id===itemId&&i.scrollSpell);
        if(item&&actor.sourceCharacterId)setConsumablesUsedByPc(prev=>({...prev,[actor.sourceCharacterId!]:[...(prev[actor.sourceCharacterId!]??[]),item.name]}));
      }
      setReachSpellActive(false);
      // Presentation is derived from newly committed events, including nested
      // reactions. Enemy AC is deliberately not printed in player-facing logs.
      for(const change of receipt.changes){
        if(change.type==='strike.magic-shield'||change.type==='strike.phase-familiar'){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(reactor){
            if(change.type==='strike.magic-shield'){
              playSfx('shieldBlock');pushLog({actorName:reactor.name,side:reactor.side,action:'Shield spell — Block',detail:'Hardness '+change.data.hardness+'; Shield cannot be recast for 10 minutes.'});
            }else pushLog({actorName:reactor.name,side:reactor.side,action:'Phase Familiar',detail:Number(change.data.resistance)>0?'Resistance '+change.data.resistance+' to triggering damage; precision immunity.':'Hex disrupted; Focus Point and reaction spent.'});
          }
          continue;
        }
        if(change.type!=='strike.shield')continue;
        const defender=combatantSnapshot.state.find(c=>c.id===change.entityId);
        if(defender){
          playSfx('shieldBlock');
          pushLog({actorName:defender.name,side:defender.side,action:'Shield Block',detail:'Shield HP: '+change.data.hp+(change.data.broken?' (broken)':'')+'.'});
        }
      }
      for(const event of receipt.events){
        const a=combatantSnapshot.state.find(c=>c.id===event.actorId),t=combatantSnapshot.state.find(c=>c.id===event.targetIds[0]);
        presentDamageActivityEvent(event,a,t,pushLog,spawnFloat);
        if(event.actionId==='basic:aid'&&event.data.kind==='aid'&&a){pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:String(event.data.detail),degree:event.data.degree as DegreeOfSuccess});}
        if(event.data.kind==='movement-skill'&&a){const degree=event.data.degree as DegreeOfSuccess;pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:String(event.data.total)+' vs DC '+String(event.data.dc)+' — '+degreeLabel(degree),degree});}
        if(event.data.kind==='movement-secret'&&a){pushLog({actorName:a.name,side:a.side,action:'Sneak (Secret)',detail:'Moves carefully, hoping to stay unseen.',isSecret:true,gmDetail:JSON.stringify(event.data.rows)});}
        if(event.actionId==='movement:entry-consequence'&&a){
          const label=String(event.data.label??'Movement consequence');
          if(event.type==='check.degree'){
            const degree=event.data.degree as DegreeOfSuccess;
            pushLog({actorName:a.name,side:a.side,action:label,detail:'Entered '+String(event.data.square)+' · Reflex '+String(event.data.total)+' — '+degreeLabel(degree),degree});
          }
          if(event.type==='damage.after'){
            const amount=Number(event.data.amount),x=Number(event.data.x),y=Number(event.data.y);
            spawnFloat(x,y,'-'+amount,amount?'hit':'miss');
            pushLog({actorName:a.name,side:a.side,action:label,detail:'At ('+x+', '+y+'): '+amount+' '+String(event.data.damageType)+' damage.'});
          }
        }
        if(event.type==='check.after'&&event.actionId==='basic:strike'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess|undefined;
          const detail=degree?'Rolled '+event.data.total+' — '+degreeLabel(degree):'Visibility flat check failed.';
          pushLog({actorName:a.name,side:a.side,action:event.instance?.mode==='reaction'?(receipt.request.actionId.startsWith('monster-activity:ally-reaction-strike:')?'Allied reaction Strike':'Reactive Strike'):'Strike',detail,degree});
          if(!degree||degree==='failure'||degree==='criticalFailure'){playSfx('miss');spawnFloat(t.x,t.y,'MISS','miss');}
        }
        if(event.actionId==='critical-specialization'&&event.type==='condition.apply'&&a&&t){
          spawnFloat(t.x,t.y,String(event.data.condition),'condition');
          pushLog({actorName:a.name,side:a.side,action:'Critical specialization',detail:t.name+' gains '+String(event.data.condition)+'.'});
        }
        if(event.type==='damage.after'&&event.actionId==='creature:bone-armor'&&a&&t){
          const amount=Number(event.data.amount);
          const col=vfxColorForDamageType('piercing');
          spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:t.x,toY:t.y,color:col.primary,secondaryColor:col.secondary,damageType:'piercing',affectedCells:cellsForCombatant(t),diceCount:2},760);
          spawnFloat(t.x,t.y,'-'+amount,amount?'hit':'miss');
          pushLog({actorName:a.name,side:a.side,action:'Bone Armor',detail:t.name+' takes '+amount+' piercing damage.'});
        }
        if(event.type==='damage.after'&&event.actionId==='basic:strike'&&a&&t){
          const amount=Number(event.data.amount);
          const strikeDmgType=typeof event.data.damageType==='string'?event.data.damageType:a.weapons[0]?.damageType??'slashing';
          const strikeCol=vfxColorForDamageType(strikeDmgType);
          const strikeDice=Math.max(1,a.weapons[0]?.damageDice??1);
          const strikeDefenses=defenseOverlayItemsFromEventData(event.data);
          const strikeImmune=strikeDefenses.some(d=>d.kind==='immunity')&&amount===0;
          spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:t.x,toY:t.y,color:strikeCol.primary,secondaryColor:strikeCol.secondary,damageType:strikeDmgType,affectedCells:cellsForCombatant(t),diceCount:strikeDice},760);
          if(strikeDefenses.length>0)spawnDefenseOverlay(t,strikeDefenses);
          playSfx(strikeImmune?'miss':'hit');spawnFloat(t.x,t.y,strikeImmune?'IMMUNE!':'-'+amount,strikeImmune?'miss':'hit');
          pushLog({actorName:a.name,side:a.side,action:'Damage',detail:strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.'});
          showResultBanner({actorName:a.name,actionName:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',headline:strikeImmune?t.name+' Immune':'Hit '+t.name,highlightValue:strikeImmune?'IMMUNE':'-'+amount+' HP',detail:strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.',tone:strikeImmune?'info':'hit'});
        }
      }
      if(presentPlayerAbilityReceipt(receipt,actor,combatantSnapshot.state,pushLog,spawnFloat))continue;
      if(receipt.request.actionId===DRINK_CHALICE){
        const change=receipt.changes.find(c=>c.type==='thaumaturge.chalice');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        pushLog({actorName:actor.name,side:actor.side,action:'Drink from the Chalice',detail:receipt.status==='disrupted'?'Action disrupted.':(target?.name??'Ally')+(change?.data.mode==='drain'?' drinks deeply (up to '+(3*actor.level)+' HP restored).':' sips (up to '+Math.max(3,actor.level)+' temporary HP).')});
      }
      if(receipt.request.actionId===FLING_MAGIC){
        const save=receipt.events.find(e=>e.actionId===FLING_MAGIC&&e.type==='check.degree');
        const damage=receipt.events.find(e=>e.actionId===FLING_MAGIC&&e.type==='damage.after');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const detail=receipt.status==='disrupted'?'Action disrupted.':save?degreeLabel(save.data.degree as DegreeOfSuccess)+' Reflex save · '+String(damage?.data.amount??0)+' '+String(damage?.data.damageType??'')+' damage.':'Visibility flat check failed.';
        if(target&&damage){const type=String(damage.data.damageType);const col=vfxColorForDamageType(type);spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType:type,affectedCells:cellsForCombatant(target),diceCount:1},760);spawnFloat(target.x,target.y,'-'+String(damage.data.amount),Number(damage.data.amount)?'hit':'miss');}
        pushLog({actorName:actor.name,side:actor.side,action:'Fling Magic',detail});
      }
      if(receipt.request.actionId===EXPLOIT_VULNERABILITY){
        const result=receipt.events.find(e=>e.actionId===EXPLOIT_VULNERABILITY&&e.data.kind==='skill');
        const degree=result?.data.degree as DegreeOfSuccess|undefined;
        pushLog({actorName:actor.name,side:actor.side,action:'Exploit Vulnerability',detail:degree?degreeLabel(degree)+' '+String(result?.data.discovery??'')+(actor.exploitPending?' — choose vulnerability.':actor.exploitedVulnerability?' — '+actor.exploitedVulnerability.type+'.':' — Off-Guard until next turn.'): 'Action disrupted.',degree});
      }
      if(presentSpellReceipt(receipt,actor,combatantSnapshot.state,{pushLog,spawnFloat,spawnVfx,spawnSaveOverlay,spawnDefenseOverlay,spawnImmunityOverlay,focusActionAndReturn,showResultBanner}))continue;
      if(receipt.request.actionId==='basic:raise-shield'&&receipt.status==='completed')
        pushLog({actorName:actor.name,side:actor.side,action:'Raise Shield (1◆)',detail:'+'+(actor.shield?.acBonus??0)+' circumstance AC.'});
      else if(receipt.request.actionId===RESUSCITATE){
        const check=receipt.events.find(e=>e.type==='check.degree'&&e.data.kind==='resuscitate');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        pushLog({actorName:actor.name,side:actor.side,action:'Resuscitate (3◆)',detail:check&&target?target.name+' · Medicine '+String(check.data.total)+' vs DC 40 · '+degreeLabel(check.data.degree as DegreeOfSuccess)+(check.data.revived?' · revived at 1 HP; one week of debilitation':' · revival failed; immune for one day'):'Revival interrupted.',...(check?{degree:check.data.degree as DegreeOfSuccess}:{})});
      }
      else if(receipt.request.actionId===TREAT_POISON||receipt.request.actionId===DOCTORS_POISON_VISIT){
        const check=receipt.events.find(e=>e.type==='check.degree'&&e.data.kind==='poison-treatment');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId===DOCTORS_POISON_VISIT?"Doctor's Visitation · Treat Poison (1◆)":"Treat Poison (1◆)",detail:check&&target?target.name+' · Medicine '+String(check.data.total)+' vs DC '+String(check.data.dc)+' · '+degreeLabel(check.data.degree as DegreeOfSuccess)+' · next poison save '+String(check.data.value):'Poison treatment interrupted.',...(check?{degree:check.data.degree as DegreeOfSuccess}:{})});
      }
      else if(receipt.request.actionId===FIRST_AID||receipt.request.actionId===DOCTORS_FIRST_AID_VISIT){
        const check=receipt.events.find(e=>e.type==='check.degree'&&e.data.kind==='first-aid');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const action=receipt.request.actionId===DOCTORS_FIRST_AID_VISIT?"Doctor's Visitation · First Aid (2◆)":"Administer First Aid (2◆)";
        pushLog({actorName:actor.name,side:actor.side,action,detail:check&&target?target.name+' · '+String(check.data.mode)+' · Medicine '+String(check.data.total)+' vs DC '+String(check.data.dc)+' · '+degreeLabel(check.data.degree as DegreeOfSuccess)+(check.data.recovery?' · bleeding stopped':check.data.damage?' · '+check.data.damage+' bleed damage':''):'First Aid interrupted.',...(check?{degree:check.data.degree as DegreeOfSuccess}:{})});
      }
      else if(receipt.request.actionId===PREPARE_CONDITION){
        pushLog({actorName:actor.name,side:actor.side,action:'Preventative Treatment (2◆)',detail:receipt.status==='completed'?'Prepared '+String(receipt.request.choices?.conditionId)+' for one minute (secret check).':'Treatment interrupted.'});
      }
      else if(receipt.request.actionId===TREAT_CONDITION||receipt.request.actionId===DOCTORS_CONDITION_VISIT){
        const check=receipt.events.find(e=>e.type==='check.degree'&&e.data.kind==='condition-treatment');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId===DOCTORS_CONDITION_VISIT?"Doctor's Visitation · Treat Condition (2◆)":'Treat Condition (2◆)',detail:check&&target?target.name+': '+String(check.data.condition)+' → '+String(check.data.remaining)+' · Medicine '+String(check.data.total)+' vs DC '+String(check.data.dc)+' · '+degreeLabel(check.data.degree as DegreeOfSuccess):'Treatment interrupted.',...(check?{degree:check.data.degree as DegreeOfSuccess}:{})});
      }
      else if(receipt.request.actionId===DOCTORS_VISITATION||receipt.request.actionId===BATTLE_MEDICINE){
        const check=receipt.events.find(e=>e.type==='check.degree'&&e.data.kind==='battle-medicine');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const action=receipt.request.actionId===DOCTORS_VISITATION?"Doctor's Visitation (1◆)":"Battle Medicine (1◆)";
        if(check&&target){
          const heal=Number(check.data.heal??0),hurt=Number(check.data.hurt??0);
          if(heal)spawnFloat(target.x,target.y,'+'+heal,'heal');
          if(hurt)spawnFloat(target.x,target.y,'-'+hurt,'hit');
          pushLog({actorName:actor.name,side:actor.side,action,degree:check.data.degree as DegreeOfSuccess,detail:target.name+': Medicine '+String(check.data.total)+' vs DC '+String(check.data.dc)+' — '+degreeLabel(check.data.degree as DegreeOfSuccess)+(heal?' · '+heal+' healing':hurt?' · '+hurt+' damage':'')+(check.data.medicOverride?' · Medic immunity override spent':'')});
        }else pushLog({actorName:actor.name,side:actor.side,action,detail:'Interrupted; any completed movement and spent action are retained.'});
      }
      else if(receipt.request.actionId===SUDDEN_CHARGE){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){playSfx('move');}
        pushLog({actorName:actor.name,side:actor.side,action:'Sudden Charge (2◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Charge ended at ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===RUNNING_RELOAD){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        const reload=receipt.changes.find(c=>c.type==='equipment.change');
        if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){playSfx('move');}
        pushLog({actorName:actor.name,side:actor.side,action:'Running Reload (1◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Moved and reloaded '+String(reload?.data.name??'weapon')+'.'});
      }
      else if(receipt.request.actionId===QUICK_DRAW){
        const drawn=receipt.changes.find(c=>c.type==='equipment.change');
        pushLog({actorName:actor.name,side:actor.side,action:'Quick Draw (1◆)',detail:receipt.status==='disrupted'?(drawn?'Weapon drawn; Strike interrupted.':'Draw disrupted; action spent.'):'Drew '+String(drawn?.data.name??'weapon')+' and made a Strike.'});
      }
      else if([CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,'basic:draw','basic:stow','basic:reload','basic:grip-two','basic:grip-one','basic:release-grip'].includes(receipt.request.actionId)){
        const change=receipt.changes.find(c=>c.type==='equipment.change');
        const action=receipt.request.actionId===CROSSBOW_ACE_DIVERSION?'Crossbow Ace (Spoken Diversion + Reload)':receipt.request.actionId===CROSSBOW_ACE_COVER?'Crossbow Ace (Take Cover + Reload)':receipt.request.actionId==='basic:draw'?'Draw':receipt.request.actionId==='basic:stow'?'Stow':receipt.request.actionId==='basic:reload'?'Reload':receipt.request.actionId==='basic:grip-two'?'Two-hand grip (1◆)':receipt.request.actionId==='basic:grip-one'?'One-hand grip (1◆)':'Release grip (free)';
        if(receipt.request.actionId===CROSSBOW_ACE_DIVERSION){
          const diversion=receipt.events.find(e=>e.data.kind==='diversion');
          if(diversion)pushLog({actorName:actor.name,side:actor.side,action:'Create a Diversion',detail:diversion.data.disrupted===true?'Distracting words disrupted.':`Deception ${diversion.data.total} vs Perception DC ${diversion.data.dc}: ${diversion.data.success?'attention diverted; observed again before reload':'failed to distract'}. Target is alert to further attempts for 1 minute.`});
        }
        pushLog({actorName:actor.name,side:actor.side,action,detail:receipt.status==='disrupted'?(receipt.request.actionId==='basic:release-grip'?'Release disrupted.':'Manipulate action disrupted; action spent.'):String(change?.data.name??'Equipment updated')});
      }
      else if(['basic:step','basic:stride','basic:fly','basic:crawl','basic:tumble','basic:climb','basic:sneak','basic:leap','activity:quick-jump'].includes(receipt.request.actionId)){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        if(!move||typeof move.fromX!=='number'||typeof move.fromY!=='number'){
          if(receipt.status==='disrupted')pushLog({actorName:actor.name,side:actor.side,action:'Movement interrupted',detail:'Could not leave the starting square.'});
          continue;
        }
        const ms=movementMotions(receipt.changes,receipt.events)[actor.id]?.durationMs??0;
        if(actor.side==='enemy')enemyStepDelayRef.current=ms+260;
        playSfx('move');
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId==='basic:step'?'Step':receipt.request.actionId==='basic:fly'?'Fly':receipt.request.actionId==='basic:crawl'?'Crawl':receipt.request.actionId==='basic:tumble'?'Tumble Through':receipt.request.actionId==='basic:climb'?'Climb':receipt.request.actionId==='basic:sneak'?'Sneak':receipt.request.actionId==='basic:leap'?'Leap':receipt.request.actionId==='activity:quick-jump'?'Quick Jump':'Stride',
          detail:(receipt.status==='disrupted'?'Interrupted at (':'Moved to (')+actor.x+', '+actor.y+')'+(actor.zFt?' · terrain '+actor.zFt+' ft':'')+'.'});
      }
      else if(receipt.request.actionId===PACK_SEEK){
        pushLog({actorName:actor.name,side:actor.side,action:'Seek (1◆)',detail:'Searches the nearby area.',isSecret:true,gmDetail:receipt.changes.filter(c=>c.type==='pack.seek').map(c=>String(c.data.next)+' '+c.entityId).join('; ')||'No new detection.'});
      }
      else if(receipt.request.actionId===MONSTER_GRAB){
        const result=receipt.changes.find(c=>c.type===STRIKE_FOLLOWUP);
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const outcome=String(result?.data.degree??'unresolved'),renew=result?.data.renew===true;
        const success=outcome==='success'||outcome==='criticalSuccess';
        if(target&&success)spawnFloat(target.x,target.y,renew?'HOLD RENEWED':outcome==='criticalSuccess'?'RESTRAINED':'GRABBED','condition');
        pushLog({actorName:actor.name,side:actor.side,action:'Grab (1◆)',detail:(target?.name??'Creature')+': '+(renew?'hold renewed without a check':outcome)+'.'});
      }
      else if([MIST_CONSTRICT,WOLF_WORRY,MORAY_PHARYNGEAL_JAWS].includes(receipt.request.actionId)){
        const moray=receipt.request.actionId===MORAY_PHARYNGEAL_JAWS,worry=receipt.request.actionId===WOLF_WORRY;
        const action=moray?'Pharyngeal Jaws (2◆)':worry?'Worry (1◆)':'Constrict (1◆)';
        const damageType=moray||worry?'piercing':'bludgeoning';
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const amount=Number(receipt.events.find(e=>e.type==='damage.after')?.data.amount??0);
        const save=receipt.events.find(e=>e.type==='check.degree')?.data.degree;
        if(target){const col=vfxColorForDamageType(damageType);spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType,affectedCells:cellsForCombatant(target),diceCount:1},760);spawnFloat(target.x,target.y,'-'+amount,amount?'hit':'miss');}
        pushLog({actorName:actor.name,side:actor.side,action,detail:(target?.name??'Creature')+' takes '+amount+' '+damageType+' damage.'+(save?' Fortitude: '+String(save)+'.':'')+(moray&&target&&heldStatisticModifier(actor,target,'escape-dc')?' Escape DC increases by 2 while held.':'')});
      }
      else if(receipt.request.actionId===ACTIVATE_DEFENSES){
        const target=combatantSnapshot.state.find(c=>c.id===(receipt.request.targetIds[0]??actor.id));
        if(target)spawnFloat(target.x,target.y,'+2 AC','condition');
        pushLog({actorName:actor.name,side:actor.side,action:'Activate Defenses (1◆)',detail:(target?.name??actor.name)+' gains +2 circumstance AC until the source’s next turn or separation.'});
      }
      else if(receipt.request.actionId===WOLF_KNOCKDOWN){
        const result=receipt.changes.find(c=>c.type===STRIKE_FOLLOWUP);
        pushLog({actorName:actor.name,side:actor.side,action:'Knockdown (1◆)',detail:String(result?.data.degree??'Resolved')+'; '+String(result?.data.amount??0)+' rolled bludgeoning damage.'});
      }
      else if(receipt.request.actionId===ASTRAL_POUNCE){
        const hits=receipt.events.filter(e=>e.type==='damage.after');
        pushLog({actorName:actor.name,side:actor.side,action:'Astral Pounce (2◆)',detail:(receipt.status==='disrupted'?'Interrupted; ':'')+hits.map(e=>String(combatants.find(c=>c.id===e.targetIds[0])?.name??'Creature')+': '+String(e.data.amount)+' damage; ').join('')+'Ended at ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===ASTRAL_BLINK){
        spawnFloat(actor.x,actor.y,'ASTRAL BLINK','info');
        pushLog({actorName:actor.name,side:actor.side,action:'Astral Blink (1◆)',detail:'Teleported to ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===HEFT_CRATE){
        const hits=receipt.events.filter(e=>e.type==='damage.after');
        pushLog({actorName:actor.name,side:actor.side,action:'Heft Crate (2◆)',detail:'Crate breaks; area is difficult terrain. '+hits.map(e=>String(combatants.find(c=>c.id===e.targetIds[0])?.name??'Creature')+': '+String(e.data.amount)+' damage').join('; ')});
      }
      else if(receipt.request.actionId===GUARD_RELOAD){
        playSfx('click');pushLog({actorName:actor.name,side:actor.side,action:'Reload (1◆)',detail:'Reloaded Crossbow with a carried bolt.'});
      }
      else if(receipt.request.actionId==='creature:dockhand-draw-bottle'){
        const weaponId=receipt.changes.find(c=>c.type==='weapon.ready')?.data.weaponId;
        const label=actor.weapons.find(w=>w.id===weaponId)?.name??'Bottle';
        pushLog({actorName:actor.name,side:actor.side,action:'Draw '+label+' (1◆)',detail:'Draws one carried '+label.toLowerCase()+'.'});
      }
      else if(receipt.request.actionId==='creature:wisp-go-dark'){
        pushLog({actorName:actor.name,side:actor.side,action:'Go Dark (1◆)',detail:wispDarkState(actor)?'Glow extinguished; Wisp is invisible.':'Glow reignited.'});
      }
      else if(receipt.request.actionId.startsWith('monster-modifier:')){
        const effect=receipt.changes.find(c=>c.type==='enemy.timed-modifiers');
        if(effect)pushLog({actorName:actor.name,side:actor.side,action:effect.source.name,detail:'Allies gain status bonuses until the end of the origin’s next turn.'});
      }
      else if(receipt.request.actionId.startsWith('monster-heal:authored:')){
        const heal=receipt.changes.find(c=>c.type==='primitive.native-healing');
        if(heal){playSfx('heal');pushLog({actorName:actor.name,side:actor.side,action:heal.source.name,detail:'Restored '+String(heal.data.restored??0)+' HP.'});}
      }
      else if(receipt.request.actionId==='creature:wisp-feed-on-fear'){
        const amount=receipt.changes.find(c=>c.type==='primitive.native-healing')?.data.amount;
        playSfx('heal');pushLog({actorName:actor.name,side:actor.side,action:'Feed on Fear (1◆)',detail:'Rolled '+String(amount??0)+' healing (limited by maximum HP).'});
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
