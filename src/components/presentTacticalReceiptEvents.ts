import {COUNTERSPELL_REACTION,isCounterspell} from '../lib/rules/integration/counterspell';
import {PUBLISHED_REACTION_PAYMENT,publishedReactionLabel} from '../lib/rules/integration/publishedReactions';
import {ENEMY_ESCAPE} from '../lib/rules/integration/enemyEscape';
import {ordinaryAthleticsDefinitions} from '../lib/rules/integration/ordinaryAthleticsActions';
import {ENEMY_RETCH,ENEMY_RETORT} from '../lib/rules/integration/enemyRetch';
import {APPLY_POISON_CHANGE,POISON_WEAPON} from '../lib/rules/integration/injuryPoison';
import {STRIKE_AFFLICTION} from '../lib/rules/integration/strikeAffliction';
import {VITALITY_RIDER,VITALITY_RIDER_NAMES} from '../lib/rules/integration/vitalityRiders';
import {CREATURE_CLOUD} from '../lib/rules/integration/temporaryBattlefieldTerrain';
import {SPELL_ANSWER} from '../lib/rules/integration/spellAnswer';
import {WEAPON_STUCK} from '../lib/rules/integration/stuckWeapon';
import {DUST_FORM} from '../lib/rules/integration/dustForm';
import {LANDED} from '../lib/rules/integration/landingStrike';
import {TRAIL_LAID} from '../lib/rules/integration/trailStride';
import type {TemporaryTerrainGrant} from '../lib/rules/integration/temporaryBattlefieldTerrain';
import {INTERPOSE_PAYMENT} from '../lib/rules/integration/interpose';
import {CRITICAL_RECOIL} from '../lib/rules/integration/criticalRecoil';
import {ENTRY_DEFENSE_PAYMENT} from '../lib/rules/integration/entryDefenseReactions';
import type {Combatant,CombatLogEntry,DegreeOfSuccess} from '../types/pf2e';
import type {RuleSnapshot} from '../lib/rules/core/transactions';
import type {createTacticalVfxActions} from './createTacticalVfxActions';
import {presentDamageActivityEvent} from './presentDamageActivityEvent';
import {cellsForCombatant,defenseOverlayItemsFromEventData} from '../lib/rules/combat/attackVfx';
import {SUSTAIN_TERRAIN,repeats} from '../lib/rules/integration/terrainSustain';
import {spellAreaOf} from '../lib/rules/imports/compiledSpellAreas';
import {DEATH_BLAST} from '../lib/rules/integration/deathBlast';
import {terrainName} from '../lib/rules/integration/temporaryBattlefieldTerrain';
import {REACTION_SPELL_CAST,REACTION_SPELL_WINDOW,reactionSpellResult} from '../lib/rules/integration/reactionSpells';
import {degreeLabel} from '../lib/pf2eRules';
import {playSfx} from '../lib/sfx';
import {vfxColorForDamageType} from './CombatVfxLayer';
import {wearingSpellWords} from './wearingSpellWords';
type Ports=Pick<ReturnType<typeof createTacticalVfxActions>,'spawnFloat'|'spawnVfx'|'spawnDefenseOverlay'|'showResultBanner'>&{pushLog:(entry:Omit<CombatLogEntry,'id'|'round'>)=>void};
export function presentTacticalReceiptEvents(receipt:RuleSnapshot<Combatant[]>['receipts'][number],combatantSnapshot:RuleSnapshot<Combatant[]>,{pushLog,spawnFloat,spawnVfx,spawnDefenseOverlay,showResultBanner}:Ports){
      // Presentation is derived from newly committed events, including nested
      // reactions. Enemy AC is deliberately not printed in player-facing logs.
      for(const {type,data,targetIds} of receipt.events)if(type==='check.after'&&data.kind===REACTION_SPELL_WINDOW){
        const caster=combatantSnapshot.state.find(c=>c.id===data.casterId),target=combatantSnapshot.state.find(c=>c.id===targetIds[0]);
        if(caster)pushLog({actorName:caster.name,side:caster.side,action:data.name+' ↺',detail:reactionSpellResult({data,source:{id:String(data.sourceId)}},target?.id===caster.id?undefined:target?.name)});
      }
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
        if(change.type===REACTION_SPELL_CAST){
          const caster=combatantSnapshot.state.find(c=>c.id===change.entityId),target=combatantSnapshot.state.find(c=>c.id===change.data.targetId);
          if(caster)pushLog({actorName:caster.name,side:caster.side,action:change.source.name+' ↺',detail:reactionSpellResult(change,target?.id===caster.id?undefined:target?.name)});
          continue;
        }
        if(change.type===PUBLISHED_REACTION_PAYMENT){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId),label=publishedReactionLabel('reaction:published:'+change.source.id,reactor);
          if(reactor&&label)pushLog({actorName:reactor.name,side:reactor.side,action:change.source.name+' ↺',detail:label.slice(label.indexOf('(')+1,-1).replace(/^./,c=>c.toUpperCase())+'.'});
          continue;
        }
        if(change.type==='strike.unexpected-shift'){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(reactor)pushLog({actorName:reactor.name,side:reactor.side,action:'Unexpected Shift',detail:'Flat check '+change.data.natural+' against DC 16: '+(Number(change.data.resistance)>0?'resistance '+change.data.resistance+' to this damage, and Dazzled for 1 round.':'no effect.')});
          continue;
        }
        if(change.type===WEAPON_STUCK){
          const wielder=combatantSnapshot.state.find(c=>c.id===change.entityId),ooze=combatantSnapshot.state.find(c=>c.id===change.data.targetId);
          if(wielder&&ooze)pushLog({actorName:ooze.name,side:ooze.side,action:change.source.name,detail:wielder.name+"'s "+(wielder.weapons.find(w=>w.id===change.data.weaponId)?.name??'weapon')+' sticks fast. Pull it free with one action.'});
          continue;
        }
        if(change.type===DUST_FORM){
          const shifter=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(shifter)pushLog({actorName:shifter.name,side:shifter.side,action:change.source.name,detail:change.data.dust?'Turns into a cloud of glittering dust: it flies, casts, and cannot Strike.':'Takes solid form again.'});
          continue;
        }
        if(change.type===LANDED){
          const mover=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(mover)pushLog({actorName:mover.name,side:mover.side,action:change.source.name,detail:change.data.leap?'Bursts out of the ground.':'Translocates'+(change.data.free?', fed by the magic beside it: the spell is not used up.':'.')});
          continue;
        }
        if(change.type===SPELL_ANSWER){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(reactor)pushLog({actorName:reactor.name,side:reactor.side,action:change.source.name+' ↺',detail:'Answers the '+String(change.data.tradition)+' spell: '+String(change.data.gains)+'.'});
          continue;
        }
        if(change.type===CREATURE_CLOUD){
          const maker=combatantSnapshot.state.find(c=>c.id===change.entityId),ground=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
          if(maker)pushLog({actorName:maker.name,side:maker.side,action:change.source.name,detail:'Fills '+ground.cells.length+' squares with smoke for '+(ground.duration.remaining===10?'1 minute':ground.duration.remaining+' rounds')+'. Whoever enters it or begins a turn there saves against DC '+ground.saveDC+'.'});
          continue;
        }
        if(change.type===TRAIL_LAID){
          const walker=combatantSnapshot.state.find(c=>c.id===change.entityId),ground=change.data.laidGround as unknown as TemporaryTerrainGrant;
          if(walker)pushLog({actorName:walker.name,side:walker.side,action:change.source.name,detail:'Leaves '+ground.cells.length+' burning '+(ground.cells.length===1?'square':'squares')+' for 1 minute: '+ground.damage!.formula+' '+ground.damage!.type+' damage to whoever enters one or starts a turn there.'});
          continue;
        }
        if(change.type===INTERPOSE_PAYMENT||change.type===CRITICAL_RECOIL){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(reactor)pushLog({actorName:reactor.name,side:reactor.side,action:change.source.name+' ↺',detail:change.type===INTERPOSE_PAYMENT?'Stands in the way: +'+change.data.value+' AC for its ally against this attack.':'The attacker\'s save: '+String(change.data.degree).replace(/([A-Z])/g,' $1').toLowerCase()+'.'});
          continue;
        }
        if(change.type===ENTRY_DEFENSE_PAYMENT){
          const reactor=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(reactor)pushLog({actorName:reactor.name,side:reactor.side,action:change.source.name+' ↺',detail:'Harder to hit with the triggering attack.'});
          continue;
        }
        if(change.type===VITALITY_RIDER){
          const giver=combatantSnapshot.state.find(c=>c.id===change.entityId),healed=combatantSnapshot.state.find(c=>c.id===change.data.recipientId);
          if(giver&&healed)pushLog({actorName:giver.name,side:giver.side,action:VITALITY_RIDER_NAMES[String(change.data.kind)]??'Healing',detail:healed.name+' regains '+change.data.amount+' HP.'});
          continue;
        }
        if(change.type===APPLY_POISON_CHANGE&&change.source.id===POISON_WEAPON){
          const user=combatantSnapshot.state.find(c=>c.id===change.entityId),weapon=user?.weapons.find(w=>w.id===change.data.weaponId);
          if(user)pushLog({actorName:user.name,side:user.side,action:change.source.name,detail:'Poisons '+(weapon?.name??'a weapon')+'.'});
          continue;
        }
        if(change.type===STRIKE_AFFLICTION&&change.source.id===POISON_WEAPON){
          const user=combatantSnapshot.state.find(c=>c.id===change.data.attackerId),hit=combatantSnapshot.state.find(c=>c.id===change.entityId);
          if(user&&hit)pushLog({actorName:user.name,side:user.side,action:change.source.name,detail:hit.name+' takes '+String(receipt.events.find(e=>e.type==='damage.after'&&e.actionId===POISON_WEAPON&&e.targetIds[0]===change.entityId)?.data.amount??0)+' poison damage.'});
          continue;
        }
        if(change.type!=='strike.shield')continue;
        const defender=combatantSnapshot.state.find(c=>c.id===change.entityId);
        if(defender){
          playSfx('shieldBlock');
          pushLog({actorName:defender.name,side:defender.side,action:'Shield Block',detail:'Shield HP: '+change.data.hp+(change.data.broken?' (broken)':'')+'.'});
        }
      }
      if(receipt.request.actionId===SUSTAIN_TERRAIN&&receipt.status==='completed'){
        const {grantId,to}=receipt.request.choices??{},caster=combatantSnapshot.state.find(c=>c.id===receipt.request.actorId),zone=caster?.temporaryTerrain?.find(z=>z.id===grantId);
        if(caster&&zone)pushLog({actorName:caster.name,side:caster.side,action:'Sustain '+(terrainName(caster,zone)??'area spell')+' (1◆)',detail:to?'The area moves.':repeats(zone)?'Everyone in it attempts a new save.':zone.contact&&spellAreaOf(zone.contact.entry,zone.contact.choice)?.data.grips?'Those it holds take damage.':'It stays where it is.'});
      }
      if(receipt.request.actionId===DEATH_BLAST&&receipt.status==='completed'&&!receipt.events.some(e=>e.actionId===DEATH_BLAST&&e.targetIds[0]!==receipt.request.actorId)){
        const fallen=combatantSnapshot.state.find(c=>c.id===receipt.request.actorId);
        if(fallen)pushLog({actorName:fallen.name,side:fallen.side,action:'Death blast',detail:'It reaches no one.'});
      }
      for(const event of receipt.events){
        const a=combatantSnapshot.state.find(c=>c.id===event.actorId),t=combatantSnapshot.state.find(c=>c.id===event.targetIds[0]);
        presentDamageActivityEvent(event,a,t,pushLog,spawnFloat);
        if(isCounterspell(event.actionId)&&event.type==='check.after'&&a)pushLog({actorName:a.name,side:a.side,action:event.actionId===COUNTERSPELL_REACTION?'Counterspell ↺':'Counter Thought ↺',detail:String(event.data.summary),degree:event.data.degree as DegreeOfSuccess});
        if(event.actionId==='basic:aid'&&event.data.kind==='aid'&&a){pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:String(event.data.detail),degree:event.data.degree as DegreeOfSuccess});}
        if((event.actionId==='basic:aid'||event.actionId==='feat:one-for-all')&&event.data.kind==='prepare-aid'&&a){pushLog({actorName:a.name,side:a.side,action:event.actionId==='feat:one-for-all'?'One for All':'Aid',detail:'Prepares to Aid '+String(event.data.allyName??t?.name??'ally')+'.'});}
        if(event.actionId==='basic:demoralize'&&event.data.kind==='demoralize'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess;
          const f=Number(event.data.frightened??0);
          if(f>0)spawnFloat(t.x,t.y,'FRIGHTENED '+f,'condition');
          pushLog({actorName:a.name,side:a.side,action:String(event.data.label??'Demoralize'),detail:t.name+': '+String(event.data.total)+' vs Will DC '+String(event.data.dc)+' — '+degreeLabel(degree)+(f>0?` (Frightened ${f})`:'')+(typeof event.data.aidValue==='number'?` (Aid ${event.data.aidValue>=0?'+':''}${event.data.aidValue})`:''),degree});
        }
        if(event.actionId==='basic:feint'&&event.data.kind==='feint'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess;
          if(degree==='success'||degree==='criticalSuccess')spawnFloat(t.x,t.y,event.data.overextend===true?'OVEREXTENDED':'OFF-GUARD','condition');
          pushLog({actorName:a.name,side:a.side,action:String(event.data.label??'Feint'),detail:t.name+': '+String(event.data.total)+' vs Perception DC '+String(event.data.dc)+' — '+degreeLabel(degree)+(typeof event.data.aidValue==='number'?` (Aid ${event.data.aidValue>=0?'+':''}${event.data.aidValue})`:''),degree});
        }
        if(event.actionId==='feat:enjoy-the-show'&&event.data.kind==='enjoy-the-show'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess;
          if(degree!=='failure')spawnFloat(t.x,t.y,degree==='criticalFailure'?'EGGED ON':'DISTRACTED','condition');
          pushLog({actorName:a.name,side:a.side,action:'Perform (Enjoy the Show)',detail:t.name+': '+String(event.data.total)+' vs Will DC '+String(event.data.dc)+' — '+degreeLabel(degree)+(degree==='criticalSuccess'?' (-2 to attacks against others)':degree==='success'?' (-1 to attacks against others)':degree==='criticalFailure'?' (+1 to attacks against you)':''),degree});
        }
        if(event.actionId==='basic:take-cover'&&event.data.kind==='take-cover'&&a){
          spawnFloat(a.x,a.y,'COVER','condition');
          pushLog({actorName:a.name,side:a.side,action:'Take Cover',detail:'Takes cover for heightened AC and Reflex protection.'});
        }
        if(event.actionId===ENEMY_ESCAPE&&event.type==='check.degree'&&a){
          const degree=event.data.degree as DegreeOfSuccess;
          pushLog({actorName:a.name,side:a.side,action:'Escape (1◆)',detail:'Rolled '+event.data.total+' vs DC '+event.data.dc+' — '+degreeLabel(degree)+'.',degree});
        }
        if(event.actionId===ENEMY_RETORT&&event.type==='condition.remove'&&a)pushLog({actorName:a.name,side:a.side,action:'Retort (1◆)',detail:'Answers the jibe. Bon Mot ends.'});
        if(event.actionId===ENEMY_RETCH&&event.type==='check.degree'&&a){
          const degree=event.data.degree as DegreeOfSuccess,left=Number(event.data.remaining);
          pushLog({actorName:a.name,side:a.side,action:'Retch',degree,detail:'Fortitude save vs DC '+String(event.data.dc)+'; '+(left?'Sickened '+left+' remains.':'Sickened removed.')});
        }
        if(event.actionId==='basic:hide'&&event.data.kind==='hide'&&a){
          pushLog({actorName:a.name,side:a.side,action:'Hide (Secret)',detail:'Attempts to conceal position from observers.',isSecret:true});
        }
        if(event.actionId==='basic:recall-knowledge'&&event.data.kind==='recall-knowledge'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess;
          pushLog({actorName:a.name,side:a.side,action:'Recall Knowledge (Secret)',detail:'Studies '+t.name+' ('+String(event.data.skill)+').',isSecret:true,degree});
        }
        if(event.data.kind==='class-feat'&&a){const secret=event.data.secret===true,degree=event.data.degree as DegreeOfSuccess|undefined,detail=String(event.data.detail);pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:secret?'The result is secret.':detail,...(secret?{isSecret:true,gmDetail:detail+(degree?' — '+degreeLabel(degree):'')}:degree?{degree}:{})});}
        const maneuver=event.type==='check.after'?ordinaryAthleticsDefinitions.find(d=>d.id===event.actionId):undefined;
        if(maneuver&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess|undefined,label=typeof event.data.label==='string'?event.data.label:maneuver.source.name;
          pushLog({actorName:a.name,side:a.side,action:label,detail:degree?t.name+': '+(event.data.assured===true?'Assurance ':'')+event.data.total+' vs DC '+event.data.dc+' — '+degreeLabel(degree):t.name+': visibility flat check failed.',...(degree?{degree}:{}),actorId:a.id,targetIds:[t.id]});
        }
        if(event.data.kind==='movement-skill'&&a){const degree=event.data.degree as DegreeOfSuccess;pushLog({actorName:a.name,side:a.side,action:String(event.data.label),detail:String(event.data.total)+' vs DC '+String(event.data.dc)+' — '+degreeLabel(degree),degree});}
        if(event.data.kind==='movement-secret'&&a){pushLog({actorName:a.name,side:a.side,action:'Sneak (Secret)',detail:'Moves carefully, hoping to stay unseen.',isSecret:true,gmDetail:JSON.stringify(event.data.rows)});}
        if(event.actionId==='movement:entry-consequence'&&a){
          const label=String(event.data.label??'Movement consequence');
          if(event.type==='check.degree'){
            const degree=event.data.degree as DegreeOfSuccess;
            pushLog({actorName:a.name,side:a.side,action:label,detail:'Entered '+String(event.data.square)+' · '+(event.data.saveType==='will'?'Will ':event.data.saveType==='fortitude'?'Fortitude ':'Reflex ')+String(event.data.total)+' — '+degreeLabel(degree)+(event.data.gained?' · gains '+String(event.data.gained):''),degree});
          }
          if(event.type==='damage.after'){
            const amount=Number(event.data.amount),x=Number(event.data.x),y=Number(event.data.y);
            spawnFloat(x,y,'-'+amount,amount?'hit':'miss');
            pushLog({actorName:a.name,side:a.side,action:label,detail:'At ('+x+', '+y+'): '+amount+' '+String(event.data.damageType)+' damage.'});
          }
        }
        // Reaction windows use the same event type; only a roll or a flat check is worth a line.
        if(event.type==='check.after'&&event.actionId==='basic:strike'&&a&&t&&(event.data.kind==='flat'||event.data.degree!==undefined&&event.data.total!==undefined)){
          const degree=event.data.degree as DegreeOfSuccess|undefined;
          const detail=degree?'Rolled '+event.data.total+' — '+degreeLabel(degree):'Visibility flat check failed.';
          pushLog({actorName:a.name,side:a.side,action:event.instance?.mode==='reaction'?(receipt.request.actionId.startsWith('monster-activity:ally-reaction-strike:')?'Allied reaction Strike':'Reactive Strike'):a.weapons.find(w=>w.id===event.data.weaponId)?.name??'Strike',detail,degree,actorId:a.id,targetIds:[t.id]});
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
        if(event.type==='damage.after'&&event.actionId==='basic:strike'&&event.data.window===undefined&&a&&t){
          const amount=Number(event.data.amount);
          const strikeDmgType=typeof event.data.damageType==='string'?event.data.damageType:a.weapons[0]?.damageType??'slashing';
          const strikeCol=vfxColorForDamageType(strikeDmgType);
          const strikeDice=Math.max(1,a.weapons[0]?.damageDice??1);
          const strikeDefenses=defenseOverlayItemsFromEventData(event.data);
          const strikeImmune=strikeDefenses.some(d=>d.kind==='immunity')&&amount===0;
          spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:t.x,toY:t.y,color:strikeCol.primary,secondaryColor:strikeCol.secondary,damageType:strikeDmgType,affectedCells:cellsForCombatant(t),diceCount:strikeDice},760);
          if(strikeDefenses.length>0)spawnDefenseOverlay(t,strikeDefenses);
          playSfx(strikeImmune?'miss':'hit');spawnFloat(t.x,t.y,strikeImmune?'IMMUNE!':'-'+amount,strikeImmune?'miss':'hit');
          pushLog({actorName:a.name,side:a.side,action:'Damage',detail:(strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.')+wearingSpellWords(t)});
          showResultBanner({actorName:a.name,actionName:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',headline:strikeImmune?t.name+' Immune':'Hit '+t.name,highlightValue:strikeImmune?'IMMUNE':'-'+amount+' HP',detail:strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.',tone:strikeImmune?'info':'hit'});
        }
      }
 }
