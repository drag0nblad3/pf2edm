import {WOUNDED_RAGE_CHANGE} from '../lib/rules/integration/rage';
import {BURROW} from '../lib/rules/integration/burrowMovement';
import {DISCOVER_LOOSE_ITEM} from '../lib/rules/integration/unattendedItemIdentity';
import {PICKUP_ITEM,RELEASE_ITEM} from '../lib/rules/integration/unattendedItemIdentity';
import {PLAYER_AMMUNITION_CHANGE} from '../lib/rules/integration/playerAmmunition';
import {RESUSCITATE} from '../lib/rules/integration/nativeResuscitate';
import {TREAT_POISON} from '../lib/rules/integration/nativePoisonTreatment';
import {FIRST_AID} from '../lib/rules/integration/nativeFirstAid';
import {TREAT_CONDITION,PREPARE_CONDITION} from '../lib/rules/integration/nativeConditionTreatment';
import {DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT} from '../lib/rules/integration/medicActions';
import {BATTLE_MEDICINE} from '../lib/rules/integration/nativeBattleMedicine';
import {presentTacticalReceiptEvents} from './presentTacticalReceiptEvents';
import {presentPlayerAbilityReceipt} from './presentPlayerAbilityReceipt';
import { STRIKE_FOLLOWUP, IMPROVED_GRAB, IMPROVED_KNOCKDOWN, IMPROVED_PUSH } from '../lib/rules/integration/strikeFollowupDefinitions';
import {movementMotions,routeDistanceFt} from '../lib/rules/integration/movementPresentation';
import { presentSpellReceipt } from './presentSpellReceipt';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, DRINK_CHALICE } from '../lib/rules/integration/thaumaturgeActions';
import { cellsForCombatant, defenseOverlayItemsFromEventData } from '../lib/rules/combat/attackVfx';
import { SUDDEN_CHARGE } from '../lib/rules/integration/suddenCharge';
import { RUNNING_RELOAD,TOUCH_AND_GO } from '../lib/rules/integration/runningReload';
import {HOOD_ACTION,RETRIEVE_ITEM} from '../lib/rules/integration/equipmentActions';
import {SHIFT_WEAPON,shiftingFormName} from '../lib/shiftingWeapon';
import {CLEAR_MISFIRE,SWITCH_FORM} from '../lib/rules/combat/loadedShot';
import {ALCHEMICAL_SHOT,RISKY_RELOAD} from '../lib/rules/combat/loadedShot';
import { QUICK_DRAW } from '../lib/rules/integration/quickDraw';
import { CROSSBOW_ACE_COVER, CROSSBOW_ACE_DIVERSION } from '../lib/rules/integration/equipmentActions';
import { ACTIVATE_DEFENSES } from '../lib/rules/integration/clockworkSoldier';
import { PACK_SEEK } from '../lib/rules/integration/packAnimalSeek';
import { WOLF_WORRY } from '../lib/rules/integration/monsterConstrict';
import { MORAY_PHARYNGEAL_JAWS } from '../lib/rules/integration/morayJaws';
import { MONSTER_GRAB, heldStatisticModifier } from '../lib/rules/integration/monsterGrab';
import { RADIAL_FOLLOWUP, isRadialFollowup } from '../lib/rules/integration/radialStrikeFollowup';
import { WOLF_KNOCKDOWN } from '../lib/rules/integration/packAnimals';
import { ASTRAL_POUNCE } from '../lib/rules/integration/astralPounce';
import { ASTRAL_BLINK } from '../lib/rules/integration/astralBlink';
import { HEFT_CRATE } from '../lib/rules/integration/battlefieldObjects';
import { GUARD_RELOAD } from '../lib/rules/integration/guardWeapons';
import { wispDarkState } from '../lib/rules/integration/wispVisibility';
import {unsettledStationaryReactors} from '../lib/rules/integration/stationaryMoveReactions';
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
 triggerReactiveStrikes:(actor:Combatant,from:{x:number;y:number;zFt:number},reason:string,phase:LegacyTriggerPhase,strikeTarget?:Combatant,onlyReactorIds?:readonly string[])=>void;
};
export function presentTacticalReceipts({combatantSnapshot, presentedPilotReceipts, setReachSpellActive, pushLog:writeLog, spawnFloat, spawnVfx, spawnSaveOverlay, spawnDefenseOverlay, spawnImmunityOverlay, focusActionAndReturn, showResultBanner, triggerUnitSlide, enemyStepDelayRef, combatants, triggerReactiveStrikes,setConsumablesUsedByPc}:ReceiptPorts){
    const receipts = combatantSnapshot.receipts.slice(presentedPilotReceipts.current);
    presentedPilotReceipts.current = combatantSnapshot.receipts.length;
    for (const receipt of receipts) {
      const actor = combatantSnapshot.state.find(c => c.id === receipt.request.actorId);
      if(!actor)continue;
      // Tell the board who acted on whom; nested reactions name their own actor.
      const pushLog:typeof writeLog=entry=>writeLog(entry.actorName===actor.name&&receipt.request.targetIds.length?{actorId:actor.id,targetIds:receipt.request.targetIds,...entry}:entry);
      for(const debit of receipt.changes.filter(c=>c.type==='spell.debit')){
        const key=debit.data.optionKey;
        const itemId=typeof key==='string'?key.match(/^scroll:\d+:(.+)$/)?.[1]:undefined;
        const item=itemId&&actor.consumables?.find(i=>i.id===itemId&&i.scrollSpell);
        if(item&&actor.sourceCharacterId)setConsumablesUsedByPc(prev=>({...prev,[actor.sourceCharacterId!]:[...(prev[actor.sourceCharacterId!]??[]),item.name]}));
      }
      for(const spent of receipt.changes.filter(c=>c.type===PLAYER_AMMUNITION_CHANGE)){
        const item=actor.consumables?.find(i=>i.id===spent.data.itemId),n=Number(spent.data.quantity);
        if(item&&actor.sourceCharacterId&&Number.isSafeInteger(n)&&n>0)setConsumablesUsedByPc(prev=>({...prev,[actor.sourceCharacterId!]:[...(prev[actor.sourceCharacterId!]??[]),...Array(n).fill(item.name)]}));
      }
      for(const spent of receipt.changes.filter(c=>c.type==='ability.consume-item')){
        const item=actor.consumables?.find(i=>i.id===spent.data.itemId);
        if(item&&actor.sourceCharacterId)setConsumablesUsedByPc(prev=>({...prev,[actor.sourceCharacterId!]:[...(prev[actor.sourceCharacterId!]??[]),item.name]}));
      }
      setReachSpellActive(false);
      presentTacticalReceiptEvents(receipt,combatantSnapshot,{pushLog,spawnFloat,spawnVfx,spawnDefenseOverlay,showResultBanner});
      for(const rage of receipt.changes.filter(c=>c.type===WOUNDED_RAGE_CHANGE)){
        const angry=combatantSnapshot.state.find(c=>c.id===rage.entityId);
        if(angry)pushLog({actorName:angry.name,side:angry.side,action:'Wounded Rage (reaction)',detail:'Enters a rage.'});
      }
      for(const backup of receipt.changes.filter(c=>c.type==='strike.instant-backup')){
        const drawn=actor.weapons.find(w=>w.id===backup.data.drawId);
        pushLog({actorName:actor.name,side:actor.side,action:'Instant Backup (reaction)',detail:'Drops the jammed firearm and draws '+(drawn?.name??'another weapon')+'.'});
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
      else if(receipt.request.actionId===TOUCH_AND_GO){
        const did=receipt.changes.flatMap(c=>c.type==='ground.move'?['Stepped']:c.type==='equipment.change'?[c.data.actionId===SWITCH_FORM?'changed form':'reloaded']:[]);
        if(did.includes('Stepped'))playSfx('move');
        pushLog({actorName:actor.name,side:actor.side,action:'Touch and Go (1◆)',detail:(did.join(', ')||'Nothing done')+(receipt.status==='disrupted'?'; then interrupted.':'.')});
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
      else if(receipt.request.actionId===RISKY_RELOAD||receipt.request.actionId===ALCHEMICAL_SHOT){
        const readied=receipt.changes.some(c=>c.type==='equipment.change'),risky=receipt.request.actionId===RISKY_RELOAD;
        pushLog({actorName:actor.name,side:actor.side,action:risky?'Risky Reload (1◆)':'Alchemical Shot (2◆)',detail:!readied?'Disrupted; actions spent.':risky?'Reloaded and made a Strike.':'Poured a bomb into the shot and made a Strike.'});
      }
      else if([CLEAR_MISFIRE as string,HOOD_ACTION,RETRIEVE_ITEM,SWITCH_FORM,SHIFT_WEAPON,CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,'basic:draw','basic:stow','basic:reload','basic:grip-two','basic:grip-one','basic:release-grip',PICKUP_ITEM,RELEASE_ITEM].includes(receipt.request.actionId)){
        const change=receipt.changes.find(c=>c.type==='equipment.change');
        const action=receipt.request.actionId===HOOD_ACTION?'Pull hood up or down (1◆)':receipt.request.actionId===RETRIEVE_ITEM?'Retrieve from belt (free)':receipt.request.actionId===PICKUP_ITEM?'Pick Up Item (1◆)':receipt.request.actionId===RELEASE_ITEM?'Release Item (free)':receipt.request.actionId===CROSSBOW_ACE_DIVERSION?'Crossbow Ace (Spoken Diversion + Reload)':receipt.request.actionId===CROSSBOW_ACE_COVER?'Crossbow Ace (Take Cover + Reload)':receipt.request.actionId==='basic:draw'?'Draw':receipt.request.actionId==='basic:stow'?'Stow':receipt.request.actionId==='basic:reload'?'Reload':receipt.request.actionId===CLEAR_MISFIRE?'Clear misfire (1◆)':receipt.request.actionId===SWITCH_FORM?'Change weapon form (1◆)':receipt.request.actionId===SHIFT_WEAPON?'Shift Weapon (1◆)':receipt.request.actionId==='basic:grip-two'?'Two-hand grip (1◆)':receipt.request.actionId==='basic:grip-one'?'One-hand grip (1◆)':'Release grip (free)';
        if(receipt.request.actionId===CROSSBOW_ACE_DIVERSION){
          const diversion=receipt.events.find(e=>e.data.kind==='diversion');
          if(diversion)pushLog({actorName:actor.name,side:actor.side,action:'Create a Diversion',detail:diversion.data.disrupted===true?'Distracting words disrupted.':`Deception ${diversion.data.total} vs Perception DC ${diversion.data.dc}: ${diversion.data.success?'attention diverted; observed again before reload':'failed to distract'}. Target is alert to further attempts for 1 minute.`});
        }
        pushLog({actorName:actor.name,side:actor.side,action,detail:receipt.status==='disrupted'?((receipt.request.actionId==='basic:release-grip'||receipt.request.actionId===RELEASE_ITEM)?'Release disrupted.':'Manipulate action disrupted; action spent.'):receipt.request.actionId===SHIFT_WEAPON?String(change?.data.name)+' becomes a '+(shiftingFormName(change?.data.form)??'new weapon')+'.':String(change?.data.name??'Equipment updated')});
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
          detail:(receipt.status==='disrupted'?'Interrupted after ':'Moved ')+routeDistanceFt(movementMotions(receipt.changes,receipt.events)[actor.id])+' ft'+(actor.zFt?' · terrain '+actor.zFt+' ft':'')+'.'});
      }
      else if(receipt.request.actionId===BURROW){
        playSfx('move');
        pushLog({actorName:actor.name,side:actor.side,action:'Burrow (1◆)',detail:receipt.status==='disrupted'?'Interrupted.':receipt.request.choices?.surface===true?'Comes back up to the surface.':'Moves underground.'});
      }
      else if(receipt.request.actionId===PACK_SEEK){
        const found=receipt.changes.filter(c=>c.type===DISCOVER_LOOSE_ITEM).map(c=>String(c.data.name));
        pushLog({actorName:actor.name,side:actor.side,action:'Seek (1◆)',detail:actor.side==='pc'&&found.length?'Found '+found.join(', ')+'.':'Searches the nearby area.',isSecret:true,gmDetail:[...receipt.changes.filter(c=>c.type==='pack.seek').map(c=>String(c.data.next)+' '+c.entityId),...found.map(n=>'Found '+n)].join('; ')||'No new detection.'});
      }
      else if(receipt.request.actionId===MONSTER_GRAB||receipt.request.actionId===IMPROVED_GRAB){
        const result=receipt.changes.find(c=>c.type===STRIKE_FOLLOWUP);
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const outcome=String(result?.data.degree??'unresolved'),renew=result?.data.renew===true;
        const success=outcome==='success'||outcome==='criticalSuccess';
        if(target&&success)spawnFloat(target.x,target.y,renew?'HOLD RENEWED':outcome==='criticalSuccess'?'RESTRAINED':'GRABBED','condition');
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId===IMPROVED_GRAB?'Improved Grab (free)':'Grab (1◆)',detail:(target?.name??'Creature')+': '+(renew?'hold renewed without a check':outcome==='unresolved'?'interrupted':degreeLabel(outcome as DegreeOfSuccess))+'.'});
      }
      else if([WOLF_WORRY,MORAY_PHARYNGEAL_JAWS].includes(receipt.request.actionId)){
        const moray=receipt.request.actionId===MORAY_PHARYNGEAL_JAWS,worry=receipt.request.actionId===WOLF_WORRY;
        const action=moray?'Pharyngeal Jaws (2◆)':worry?'Worry (1◆)':'Constrict (1◆)';
        const damageType=moray||worry?'piercing':'bludgeoning';
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const amount=Number(receipt.events.find(e=>e.type==='damage.after')?.data.amount??0);
        const save=receipt.events.find(e=>e.type==='check.degree')?.data.degree;
        if(target){const col=vfxColorForDamageType(damageType);spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType,affectedCells:cellsForCombatant(target),diceCount:1},760);spawnFloat(target.x,target.y,'-'+amount,amount?'hit':'miss');}
        pushLog({actorName:actor.name,side:actor.side,action,detail:(target?.name??'Creature')+' takes '+amount+' '+damageType+' damage.'+(save?' Fortitude: '+degreeLabel(save as DegreeOfSuccess)+'.':'')+(moray&&target&&heldStatisticModifier(actor,target,'escape-dc')?' Escape DC increases by 2 while held.':'')});
      }
      else if(receipt.request.actionId===ACTIVATE_DEFENSES){
        const target=combatantSnapshot.state.find(c=>c.id===(receipt.request.targetIds[0]??actor.id));
        if(target)spawnFloat(target.x,target.y,'+2 AC','condition');
        pushLog({actorName:actor.name,side:actor.side,action:'Activate Defenses (1◆)',detail:(target?.name??actor.name)+' gains +2 circumstance AC until the source’s next turn or separation.'});
      }
      else if(receipt.request.actionId===WOLF_KNOCKDOWN||receipt.request.actionId===IMPROVED_KNOCKDOWN){
        const result=receipt.changes.find(c=>c.type===STRIKE_FOLLOWUP);
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId===IMPROVED_KNOCKDOWN?'Improved Knockdown (free)':'Knockdown (1◆)',detail:(result?.data.degree?degreeLabel(result.data.degree as DegreeOfSuccess):'Resolved')+'; '+String(result?.data.amount??0)+' rolled bludgeoning damage.'});
      }
      else if(isRadialFollowup(receipt.request.actionId)){
        const change=receipt.changes.find(c=>c.type===RADIAL_FOLLOWUP),target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const degree=String(change?.data.degree??'unresolved'),name=String(change?.source.name??'Push');
        const landed=degree==='success'||degree==='criticalSuccess';
        if(target&&landed&&change?.data.bladeBrake!==true)spawnFloat(target.x,target.y,name==='Pull'?'PULLED':'PUSHED','condition');
        pushLog({actorName:actor.name,side:actor.side,action:name+(receipt.request.actionId===IMPROVED_PUSH?' (free)':' (1◆)'),detail:(target?.name??'Creature')+': '+degree+(target&&landed?'; now at ('+target.x+', '+target.y+')':'')+'.'});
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
        // The resolver settles reactions to a stationary move. Only a reactor
        // whose Strike it cannot run yet still uses the board Strike.
        triggerReactiveStrikes(actor,actor,'Stand','stationary',actor,unsettledStationaryReactors(receipt.events));
      }
    }
}
