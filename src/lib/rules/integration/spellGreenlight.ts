import {visibleTeleportSquares} from './nativePrimitiveTeleport';
import {timberTrees} from './timberSentinelStock';
import {combatTerrainRoster} from './temporaryBattlefieldTerrain';
import {DEFAULT_FORCED_DIRECTION} from '../../compendium/primitiveDirectionChoice';
import {namesPrimitiveFoe,requiresPrimitiveDirectionChoice,requiresPrimitiveSecondaryRecipient,requiresPrimitiveActionTargets,requiresPrimitiveWeaponChoice,requiresPrimitiveCasterWeaponChoice,publishedCastChoices,primitiveCastChoices,requiresPrimitiveTeleportDestination} from '../../compendium/primitiveSpellDisplay';
import {casterWeaponChoices} from './weaponStrikeProgram';
import {basicTimedBuffCoverageIssues} from '../../compendium/basicTimedBuffSpells';
import {compiledAllyArea,compiledSpellCoverageIssues} from '../../compendium/compiledSpells';
import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {SeededRandom} from '../core/transactionSupport';
import {defaultHeadlessDecision} from '../core/actionDecision';
import type {RandomSource} from '../core/contracts';
import {initialCombatantSnapshot,previewBasicAction} from './basicCombatActions';
import {sustainTerrainRequest} from './terrainSustain';
import {buildCastOptions,type CastOption} from '../spellcasting/castOptions';
import {availableCastCosts} from './spellCastVariants';
import {planCastResources,planCastExecution} from './spellCastResources';
import {primitiveSpellRow,primitiveEmanationTargets} from './primitiveSpellBinding';
import {isBattleFormSpell} from './battleFormState';
import {sendsItem} from './thoughtfulGift';
import {anyBonusType,compiledAllySpellRequest,compiledMultiAreaSpellRequest,compiledAreaSpellRequest,compiledAllocatedSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell,resumeCompiledEffectSpell} from './atomicSpellEffect';
import {HERO_POINT} from './nativePrimitiveSpellAttack';
import {hasSelfConditionSpellSource,selfConditionSpellBinding} from './selfConditionSpell';
import {magicShieldHardnessFor} from './magicShieldBlock';
import {createDamageWindows,NativeDamageWindow,type DamageDecision} from './nativeDamageWindows';
import {settleSaveOutcome} from './saveOutcomeSettlement';
import {advanceElapsedConditions} from './elapsedConditions';
import {getEffectiveAC} from '../combat/statistics';
import {carriedIlluminationLights} from './illumination';
import {paidAuraReview} from './compiledSpellAuras';
import {probePaidAuraCast} from './paidAuraGreenlight';
import {tickConditionDurations} from '../combat/conditionState';
import {directSaveSpellRequest,areaSaveSpellRequest,canRouteDirectSaveSpell,executeDirectSaveSpell} from './atomicSpellSave';
import type {StrikeGeometry} from './atomicStrike';
import {grantedUseIssue} from './spellGreenlightGrants';
import {PROBE_WEAPON,runeUpgradeIssue,probe,arena} from './spellGreenlightFixtures';

/** Spell greenlight: run each castable option's native route for several seeds, or name the missing route. */
export const SPELL_GREENLIGHT_SEEDS=[3,11,42,2024] as const;
export interface SpellProbe {key:string;name:string;sourceId?:string;rank:number;casterIndex?:number;kind?:CastOption['kind'];testedModes?:{rank:number;cost:1|2|3;route?:'compiled-effect'|'direct-save'|'area-save';issues:string[]}[];route?:'compiled-effect'|'direct-save'|'area-save';issues:string[]}

const ok=(status:string)=>status==='completed'||status==='disrupted';
/** Required ordinary decisions are part of the cast, not automation gaps.
 * Do not silently consume optional reaction or fortune windows here. */
function settleRequiredChoices(result:ReturnType<typeof executeCompiledEffectSpell>,geometry:StrikeGeometry,random:RandomSource){
 for(let n=0;n<128&&result.status==='pending'&&result.pending.choices.every(c=>c.decisionLabel!==undefined);n++)result=resumeCompiledEffectSpell(result.snapshot,defaultHeadlessDecision(result.pending,n),result.snapshot.revision,geometry,random);
 return result;
}

/** A burst can include its caster (e.g. a critical failure against Noise Blast).
 * Check the actual spell payment separately from the root activity's Stunned
 * settlement, which can legitimately consume additional remaining actions. */
function primitiveCastDebitMatches(result:ReturnType<typeof executeCompiledEffectSpell>,caster:Combatant,cost:number):boolean{
 if(result.status!=='completed')return false;
 const after=result.snapshot.state.find(c=>c.id===caster.id);
 const debits=result.receipt.changes.filter(c=>c.type==='spell.debit'&&c.entityId===caster.id);
 const stuns=result.receipt.changes.filter(c=>c.type==='combat.midturn-stun'&&c.entityId===caster.id);
 if(!after||debits.length!==1||debits[0].data.cost!==cost||stuns.length>1)return false;
 const remaining=caster.actionsRemaining-cost;
 if(!stuns.length)return after.actionsRemaining===remaining;
 // The separate settlement must actually remove a legal number of actions;
 // with one action left, this also checks the exact post-stun balance.
 return Number.isInteger(after.actionsRemaining)&&after.actionsRemaining>=0&&after.actionsRemaining<remaining;
}

/** The native route family a spell with no route would need. Drives the
 * blocker ranking (one route contract unlocks every spell of its family). */
export function missingRoute(spell:SpellEntry):string{
 if(spell.summonSubtype)return 'summon';
 if(spell.isSpellAttack)return 'spell-attack';
 if(spell.healFormula)return 'healing';
 if(spell.lightEffect)return 'light';
 if(spell.saveType)return spell.areaRadiusFt||String(spell.targetType).startsWith('aoe')?'area-save-unadmitted':'direct-save-unadmitted';
 if(spell.damageFormula||spell.damageComponents?.length)return 'automatic-damage';
 if(spell.conditionApplied)return 'condition-effect';
 return 'effect-or-utility';
}
/** Probe every castable option of one caster. The caster must be a real
 * combatant projected from its sheet (resources and spellcasters included).
 * Every option runs on its own state and seeds, so a caller that needs only
 * some of them passes `only` instead of discarding executed probes. */
export function probeCasterSpells(casterIn:Combatant,programChoice?:string,only?:(option:CastOption)=>boolean):SpellProbe[]{
 const caster={...casterIn,x:0,y:0,zFt:0,actionsRemaining:3,conditions:[],heroPoints:0,reactionAvailable:false} as Combatant;
 const foe=probe('greenlight-foe','enemy',2,caster.level),ally={...probe('greenlight-ally','pc',1,caster.level),weapons:[PROBE_WEAPON]};
 const encounter=arena();
 const tileMap=new Map();
 const geometry={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
 const results:SpellProbe[]=[];
 for(const option of buildCastOptions(caster) as CastOption[]){
  if(!option.usable||only&&!only(option))continue;
  const spell=option.spell as SpellEntry;
  const rank=option.defaultRank??spell.rank;
  const base={key:option.key,name:spell.name,sourceId:spell.publishedSpellSourceId,rank,casterIndex:option.casterIndex,kind:option.kind};
  if(spell.manualOnly&&!([1,2,3] as const).some(cost=>primitiveSpellRow(spell,caster,cost))){results.push({...base,issues:['bind:manual-only-spell']});continue;}
  const ranks=option.kind==='prepared'||option.kind==='spontaneous'?option.ranks.filter(r=>r.free>0).map(r=>r.rank):[rank];
  const issues=new Set<string>(),testedModes:NonNullable<SpellProbe['testedModes']>=[],routes=new Set<NonNullable<SpellProbe['route']>>();
  for(const actualRank of [...new Set(ranks)]){
   const resources=planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank:actualRank});
   if(!resources.ok){issues.add('bind:'+resources.reason);continue;}
   const costs=availableCastCosts(resources.spell,caster.level);
   if(!costs.length){issues.add('bind:no-supported-action-cost');continue;}
   for(const cost of costs){
    const forms=publishedCastChoices(resources.spell)??primitiveCastChoices(resources.spell,caster.level),destination=requiresPrimitiveTeleportDestination(resources.spell)?visibleTeleportSquares(caster,[caster,ally,foe],geometry,resources.spell.rangeFt)[0]:undefined,secondary=requiresPrimitiveSecondaryRecipient(resources.spell);
    const selection={actorId:caster.id,optionKey:option.key,rank:actualRank,actionCost:cost,...(namesPrimitiveFoe(resources.spell)?{programChoice:foe.id}:secondary?{programChoice:ally.id}:programChoice?{programChoice}:destination?{programChoice:destination.x+','+destination.y}:forms?{programChoice:forms[0].key}:requiresPrimitiveWeaponChoice(resources.spell)?{programChoice:PROBE_WEAPON.id}:requiresPrimitiveDirectionChoice(resources.spell)?{programChoice:DEFAULT_FORCED_DIRECTION}:requiresPrimitiveCasterWeaponChoice(resources.spell)&&casterWeaponChoices(caster,resources.spell).length?{programChoice:casterWeaponChoices(caster,resources.spell)[0].key}:{})};
    const plan=planCastExecution(caster,selection);
    const modeIssues=new Set<string>();let route:SpellProbe['route'];
    if(!plan.ok)modeIssues.add('bind:'+plan.reason);
    else {
     const resolved=plan.spell;
     if(paidAuraReview(resolved)){route='compiled-effect';for(const seed of SPELL_GREENLIGHT_SEEDS)for(const i of probePaidAuraCast(caster,ally,foe,selection,resolved,encounter,seed))modeIssues.add(i);}
     else
     for(const seed of SPELL_GREENLIGHT_SEEDS){
      const snapshot=initialCombatantSnapshot([caster,ally,foe]);
      const random=new SeededRandom(seed);
      try{
       if(hasSelfConditionSpellSource(resolved)&&resolved.name==='Shield'){
        route='compiled-effect';
        const request=compiledEffectSpellRequest('greenlight:condition:'+seed,selection,caster.id);
        const result=executeCompiledEffectSpell(snapshot,request,snapshot.revision,geometry,random,resolved);
        if(result.status!=='completed'){modeIssues.add('probe:self-condition-'+result.status);continue;}
        const binding=selfConditionSpellBinding(resolved,caster),after=result.snapshot.state.find(c=>c.id===caster.id)!;
        const hardness=magicShieldHardnessFor(after);
        if(!binding||hardness===undefined||hardness!==binding.condition.value||after.actionsRemaining!==caster.actionsRemaining-cost){modeIssues.add('probe:self-condition-settlement');continue;}
        const ac=getEffectiveAC(caster,foe,[caster,ally,foe],tileMap).ac;
        const shieldAC=getEffectiveAC(after,foe,[after,ally,foe],tileMap,{extraCircumstanceAC:1}).ac;
        const ordinaryCircumstanceAC=getEffectiveAC(caster,foe,[caster,ally,foe],tileMap,{extraCircumstanceAC:1}).ac;
        if(getEffectiveAC(after,foe,[after,ally,foe],tileMap).ac!==ordinaryCircumstanceAC||shieldAC!==ordinaryCircumstanceAC||ordinaryCircumstanceAC<ac)modeIssues.add('probe:magic-shield-ac-stacking');
        const end=tickConditionDurations([after],[caster.id],'end').combatants[0];
        const start=tickConditionDurations([end],[caster.id],'start').combatants[0];
        if(magicShieldHardnessFor(end)===undefined||magicShieldHardnessFor(start)!==undefined)modeIssues.add('probe:self-condition-expiration');
        // Feed real post-cast state into the same save damage window and
        // settlement used by native hostile save effects, not direct marker consumption.
        const protectedActor={...after,reactionAvailable:true,immunities:[],resistances:[],weaknesses:[],tempHp:0,currentHp:999,maxHp:999};
        const damageRequest={id:'greenlight:shield-damage:'+seed,actorId:foe.id,actionId:'spell:probe',targetIds:[caster.id]};
        const settle=(decisions:readonly DamageDecision[])=>{
         const windows=createDamageWindows(damageRequest,decisions,0,100);
         const damage=settleSaveOutcome([protectedActor,ally,foe],{packets:[{type:'fire',amount:hardness+2}],conditions:[],persistent:[]},{
          originId:foe.id,targetId:caster.id,turnOwnerId:foe.id,fallbackDamageType:'fire',criticalDamage:false,magical:true,spell:true,
          damageSource:{magical:true,ghostTouch:false},protectDamage:(state,packets,die,mitigated)=>windows.protect(state,caster.id,true,packets,'Shield probe',die,mitigated)
         },()=>{throw Error('Unexpected Shield damage die');});
         windows.finish();return damage;
        };
        let window:NativeDamageWindow|undefined;
        try{settle([]);}catch(e){if(!(e instanceof NativeDamageWindow))throw e;window=e;}
        if(!window||window.choice.actionId!=='reaction:magic-shield-block'){modeIssues.add('probe:magic-shield-damage-window');continue;}
        const declined=settle([{windowId:window.event.id,choiceId:null}]);
        const accepted=settle([{windowId:window.event.id,choiceId:window.choice.id}]);
        const blocked=accepted.state.find(c=>c.id===caster.id)!;
        if(declined.damage!==hardness+2||!declined.state.find(c=>c.id===caster.id)?.reactionAvailable||accepted.damage!==2||blocked.currentHp!==997||blocked.reactionAvailable||magicShieldHardnessFor(blocked)!==undefined||!blocked.conditions.some(c=>c.name==='Shield Spell Immunity'&&c.expiresAtSeconds===700))modeIssues.add('probe:magic-shield-block-cooldown');
        for(const [now,expected] of [[699,'rejected'],[700,'completed']] as const){
         const actor={...blocked,actionsRemaining:3,conditions:advanceElapsedConditions(blocked.conditions,now)};
         const retry=initialCombatantSnapshot([actor,ally,foe]);
         const recast=executeCompiledEffectSpell(retry,compiledEffectSpellRequest('greenlight:cooldown:'+seed+':'+now,selection,caster.id),retry.revision,{...geometry,nowSeconds:now},random,resolved);
         if(recast.status!==expected)modeIssues.add('probe:magic-shield-cooldown-recast:'+now);
         if(recast.status==='rejected'&&recast.snapshot.revision!==retry.revision)modeIssues.add('probe:magic-shield-rejected-recast-mutated');
        }
        modeIssues.add('bind:magic-shield-remaining-damage-routes-unverified');
        continue;
       }
       if(isBattleFormSpell(resolved)){
        route='compiled-effect';
        for(const form of forms?.map(f=>f.key)??[undefined]){
         const alone=initialCombatantSnapshot([caster]),cast=executeCompiledEffectSpell(alone,compiledEffectSpellRequest('greenlight:form:'+seed+':'+form,{...selection,...(form?{programChoice:form}:{})},caster.id),alone.revision,geometry,random,resolved),after=cast.snapshot.state.find(c=>c.id===caster.id);
         if(cast.status!=='completed')modeIssues.add('probe:battle-form-'+cast.status+(('issues' in cast&&cast.issues?.[0])?': '+cast.issues[0].message:''));
         else if(!after?.battleForm||form&&after.battleForm.form!==form||after.actionsRemaining!==caster.actionsRemaining-cost)modeIssues.add('probe:battle-form-settlement');
        }
        continue;
       }
       const primitiveProfile=primitiveSpellRow(resolved,caster,cost,selection.programChoice);
       const multi=primitiveProfile&&primitiveProfile.maxTargets>1;
       const second={...foe,id:'greenlight-foe-2',x:3},volley=[foe,second,{...foe,id:'greenlight-foe-3',x:3,y:1}].slice(0,primitiveProfile?.row.exactTargets??2);
       const actionTargets=requiresPrimitiveActionTargets(resolved);
       const injuredAllies=[{...ally,currentHp:0,conditions:[{name:'Dying' as const,value:1},{name:'Wounded' as const,value:2},{name:'Unconscious' as const}]},{...ally,id:'greenlight-ally-2',x:0,y:1,currentHp:1},{...ally,id:'greenlight-ally-3',x:1,y:1,currentHp:1}];
       const selectedAllies=injuredAllies.slice(0,cost);
       const vital=primitiveProfile?.vitality;
       const vitalAlly={...ally,voidHealing:vital?.energy==='void',currentHp:10};
       const vitalFoe={...foe,voidHealing:vital?.energy==='vitality'};
       const closeArea=primitiveProfile?.area?.type==='emanation'&&primitiveProfile.area.value===5;
       // Bearer-only activations target the caster.
       const bearer=resolved.itemActivation?.recipient==='bearer';
       const illuminates=!!primitiveProfile&&(primitiveProfile.steps as {primitive?:unknown}[]).some(step=>step?.primitive==='effect.illumination');
       const stabilizes=!!primitiveProfile&&(primitiveProfile.steps as {primitive?:unknown}[]).some(step=>step?.primitive==='vitality.stabilize');
       const dyingAlly={...ally,currentHp:0,conditions:[{name:'Dying',value:2},{name:'Unconscious'}]} as Combatant;
       // Clearing a condition needs an ally who has it, and echoing a weapon one of the chosen damage type.
       const cleared=(primitiveProfile?.steps as {primitive?:unknown;input?:{condition?:unknown;suppresses?:unknown}}[]|undefined)?.find(step=>step?.primitive==='effect.counteract-condition'&&step.input?.suppresses===true)?.input?.condition;
       const afflicted={...ally,conditions:[{name:cleared,value:1,sourceId:foe.id}]} as Combatant;
       const echoes=primitiveProfile&&'weaponEcho' in primitiveProfile.row&&primitiveProfile.row.weaponEcho===true,echoed=selection.programChoice;
       const armed={...caster,weapons:[...caster.weapons,{...PROBE_WEAPON,...(echoed&&echoed!=='spirit'?{damageType:echoed}:{})}]};
       // Sending an object needs one in hand, and a hand to receive it.
       const sends=sendsItem(primitiveProfile?.steps),parcel={id:'greenlight-parcel',name:'Parcel',hands:1 as const,drawAllowed:true,equipmentSourceId:'equipment:2RuepCemJhrpKKao'};
       const emptyHanded={heldWeaponHands:{},shieldHeld:false,combatGrabHands:0,combatBulkBasis:undefined,gearLoans:undefined};
       const sender={...caster,...emptyHanded,carriedItems:[...caster.carriedItems??[],parcel],heldItemHands:{...caster.heldItemHands,[parcel.id]:1 as const}},receiver={...ally,...emptyHanded,carriedItems:[],heldItemHands:{},freeHands:2};
       const primitiveSnapshot=sends?initialCombatantSnapshot([sender,receiver,foe]):cleared?initialCombatantSnapshot([caster,afflicted,foe]):echoes?initialCombatantSnapshot([armed,ally,foe]):stabilizes?initialCombatantSnapshot([caster,dyingAlly,foe]):actionTargets?initialCombatantSnapshot([caster,...selectedAllies,foe]):closeArea?initialCombatantSnapshot([caster,{...foe,x:1},{...ally,x:0,y:1}]):vital?initialCombatantSnapshot([caster,vitalAlly,vitalFoe]):multi?initialCombatantSnapshot([caster,ally,...volley]):primitiveProfile?.rangeFt===5?initialCombatantSnapshot([caster,ally,{...foe,x:0,y:1}]):primitiveProfile?.row.targetText==='1 creature that is undead or otherwise has void healing'?initialCombatantSnapshot([caster,ally,{...foe,voidHealing:true}]):snapshot;
       const areaIds=primitiveProfile?.emanation?primitiveEmanationTargets(primitiveSnapshot.state,caster,primitiveProfile,geometry):undefined;
       const plainRequest=primitiveProfile?.multiArea?compiledMultiAreaSpellRequest('greenlight:primitive:'+seed,selection,[{x:foe.x,y:foe.y}],primitiveSnapshot.state,resolved,geometry):primitiveProfile?.area?compiledAreaSpellRequest('greenlight:primitive:'+seed,selection,primitiveProfile.area.type==='emanation'?undefined:primitiveProfile.row.areaSquare&&primitiveProfile.row.areaTerrain?{x:foe.x,y:foe.y+1}:{x:foe.x,y:foe.y},primitiveSnapshot.state,resolved,geometry):primitiveProfile?.allocation?compiledAllocatedSpellRequest('greenlight:primitive:'+seed,selection,Array.from({length:primitiveProfile.allocation.count},(_,i)=>i%2?second.id:foe.id)):primitiveProfile?compiledEffectSpellRequest('greenlight:primitive:'+seed,selection,areaIds??(actionTargets?selectedAllies.map(a=>a.id):(bearer||primitiveProfile.row.target==='self')?caster.id:multi&&primitiveProfile.row.target!=='ally'?volley.map(f=>f.id):vital||primitiveProfile.row.target==='ally'?ally.id:foe.id)):undefined;
       const addressed=plainRequest&&sends?{...plainRequest,choices:{...plainRequest.choices,sendItem:parcel.id}}:plainRequest;
       const primitiveRequest=addressed&&anyBonusType(primitiveSnapshot.state,addressed,geometry,resolved);
       if(primitiveRequest&&previewCompiledEffectSpell(primitiveSnapshot,primitiveRequest,geometry,resolved).allowed){
        route='compiled-effect';
        const result=settleRequiredChoices(executeCompiledEffectSpell(primitiveSnapshot,primitiveRequest,primitiveSnapshot.revision,geometry,random,resolved),geometry,random);
        // One-use grants (Guidance, Sure Strike) must leave the grant and its immunity.
        const granted=grantedUseIssue(primitiveProfile!.steps,result.snapshot.state,caster.id,ally.id);
        const runes=runeUpgradeIssue(primitiveProfile!.steps,result.snapshot.state,ally.id);
        if(sends&&result.status==='completed'&&!result.snapshot.state.some(c=>c.id===ally.id&&Object.keys(c.heldItemHands??{}).length===1))modeIssues.add('probe:sent-object-not-received');
        if(result.status!=='completed')modeIssues.add('probe:primitive-'+result.status+(('issues' in result&&result.issues?.[0])?': '+result.issues[0].message:''));
        else if(!primitiveCastDebitMatches(result,caster,cost))modeIssues.add('probe:incorrect-action-debit');
        else if(illuminates){
         // The bearer carries the emitter at its live position.
         const bearerActor=bearer?caster:ally;
         const lights=carriedIlluminationLights(result.snapshot.state).filter(l=>l.attachedToCombatantId===bearerActor.id);
         if(lights.length!==1||lights[0].x!==bearerActor.x||lights[0].y!==bearerActor.y||!lights[0].magical)modeIssues.add('probe:illumination-not-projected');
         // A bearer-only activation never lights another creature.
         if(bearer&&previewCompiledEffectSpell(primitiveSnapshot,compiledEffectSpellRequest('greenlight:bearer-only:'+seed,selection,ally.id),geometry,resolved).allowed)modeIssues.add('probe:item-activation-recipient-not-bearer');
        }
        else if(granted!==undefined){if(granted)modeIssues.add(granted);}
        else if(runes!==undefined){if(runes)modeIssues.add(runes);}
        else if(actionTargets){
         for(const before of selectedAllies){
          const after=result.snapshot.state.find(c=>c.id===before.id);
          if(!after||after.currentHp<=before.currentHp||before.currentHp===0&&(after.conditions.some(c=>c.name==='Dying')||after.conditions.find(c=>c.name==='Wounded')?.value!==2))modeIssues.add('probe:action-target-healing-not-settled');
         }
         if(result.snapshot.state.find(c=>c.id===caster.id)?.focusPointsCurrent!==(caster.focusPointsCurrent??0)-1)modeIssues.add('probe:incorrect-focus-debit');
        }else if(secondary){
         const target=result.snapshot.state.find(c=>c.id===foe.id),recipient=result.snapshot.state.find(c=>c.id===ally.id);
         if(!target||!recipient||Boolean(recipient.compiledEffects?.recurringHealing?.length)!==(target.currentHp<foe.currentHp))modeIssues.add('probe:secondary-healing-not-settled');
        }
        else if(stabilizes){
         const after=result.snapshot.state.find(c=>c.id===ally.id);
         if(!after||after.currentHp!==0||after.conditions.some(c=>c.name==='Dying')||after.conditions.find(c=>c.name==='Wounded')?.value!==1||!after.conditions.some(c=>c.name==='Unconscious'))modeIssues.add('probe:stabilize-settlement');
         // A recipient that is not dying is refused before any debit.
         const refused=executeCompiledEffectSpell(snapshot,{...primitiveRequest,id:'greenlight:stabilize-refused:'+seed},snapshot.revision,geometry,random,resolved);
         if(refused.status!=='rejected'||refused.snapshot.revision!==snapshot.revision)modeIssues.add('probe:stabilize-healthy-recipient-not-refused');
        }
        else if(vital&&!primitiveProfile?.emanation){
         // Single-target vitality/void spells choose heal or damage from the
         // recipient's physiology. Prove both: the ally cast above must heal,
         // and the same mode against the opposite physiology must settle as
         // a Fortitude-save damage effect through the same native route.
         // Recipients with unmigrated save responses are refused by preflight
         // (primitiveSpellIssue), the same contract as other save spells.
         const healed=result.snapshot.state.find(c=>c.id===vitalAlly.id);
         if(!healed||healed.currentHp<=vitalAlly.currentHp)modeIssues.add('probe:vitality-heal-not-settled');
         // Adjacent, so the 1-action touch mode is in range too.
         const opposite={...vitalFoe,x:0,y:1},oppositeSnapshot=initialCombatantSnapshot([caster,vitalAlly,opposite]);
         const harmRequest=compiledEffectSpellRequest('greenlight:primitive-opposite:'+seed,selection,opposite.id);
         const harmPreview=previewCompiledEffectSpell(oppositeSnapshot,harmRequest,geometry,resolved);
         if(!harmPreview.allowed){modeIssues.add('probe:vitality-opposite-physiology-preflight-rejected'+(harmPreview.issues?.[0]?': '+harmPreview.issues[0].message:''));continue;}
         const harm=executeCompiledEffectSpell(oppositeSnapshot,harmRequest,oppositeSnapshot.revision,geometry,random,resolved);
         const harmed=harm.status==='completed'?harm.snapshot.state.find(c=>c.id===opposite.id):undefined;
         if(harm.status!=='completed')modeIssues.add('probe:vitality-opposite-physiology-'+harm.status);
         else if(!harmed||harmed.currentHp>opposite.currentHp||harm.snapshot.state.find(c=>c.id===caster.id)?.actionsRemaining!==caster.actionsRemaining-cost)modeIssues.add('probe:vitality-opposite-physiology-settlement');
         else if(!harm.receipt.events.some(e=>e.type==='check.degree'&&(e.data as {subjectId?:unknown;statistic?:unknown}).subjectId===opposite.id&&(e.data as {statistic?:unknown}).statistic==='fortitude'))modeIssues.add('probe:vitality-opposite-physiology-no-save');
        }
        const zones=primitiveProfile?.areaTerrain&&result.status==='completed'?combatTerrainRoster(result.snapshot.state,geometry.encounter):[];
        if(primitiveProfile?.areaTerrain&&result.status==='completed'&&!timberTrees(result.snapshot.state).length&&!zones.some(z=>z.difficult||!!z.balance||!!z.sustain||!!z.contact||!!z.damage||z.concealment===true))modeIssues.add('probe:terrain-not-settled');
        // A sustained zone must also be Sustainable through the native action: a
        // spell's own area on the next turn, since the cast has sustained it for this one. What the
        // area did to its own caster (Fleeing, say) is not what is asked here.
        for(const zone of zones.filter(z=>z.sustain&&z.originId===caster.id)){
         const later=result.snapshot.state.map(c=>c.temporaryTerrain?{...c,actionsRemaining:3,conditions:caster.conditions,temporaryTerrain:c.temporaryTerrain.map(z=>z.contact&&z.sustain?{...z,sustain:{remainingEnds:1 as const,spent:false}}:z)}:c);
         const sustain=previewBasicAction({...result.snapshot,state:later},sustainTerrainRequest('greenlight:sustain:'+seed,caster.id,zone.id),{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});
         if(sustain.route!=='resolver'||!sustain.result.allowed)modeIssues.add('probe:sustain-terrain-preflight-rejected');
        }
        if(primitiveProfile?.row.manualFollowups?.length)modeIssues.add(primitiveProfile.areaTerrain?'bind:terrain-manual-followup':'bind:manual-followup');
        if(primitiveProfile&&'lightCounteraction' in primitiveProfile.row)modeIssues.add('bind:light-counteraction-legacy-or-unowned-emitter-unmigrated');
        if(resolved.traits?.includes('attack')&&result.status==='completed'){
         // A caster with a Hero Point gets the fortune window: decline keeps
         // the roll, accept rerolls and spends exactly one Hero Point.
         const heroState=primitiveSnapshot.state.map(c=>c.id===caster.id?{...c,heroPoints:1}:c);
         const heroSnapshot=initialCombatantSnapshot(heroState);
         const heroRequest={...primitiveRequest,id:'greenlight:hero:'+seed};
         const pending=executeCompiledEffectSpell(heroSnapshot,heroRequest,heroSnapshot.revision,geometry,new SeededRandom(seed),resolved);
         if(pending.status!=='pending'||pending.pending.choices.length!==1||pending.pending.choices[0].actionId!==HERO_POINT){modeIssues.add('probe:spell-attack-hero-point-window-missing');continue;}
         for(const accept of [false,true]){
          const choice=pending.pending.choices[0];
          const rerollRandom=new SeededRandom(seed+1);
          let resumed=settleRequiredChoices(resumeCompiledEffectSpell(pending.snapshot,{id:'greenlight:hero-decision:'+seed+':'+accept,transactionId:heroRequest.id,windowId:pending.pending.windowId,choiceId:accept?choice.id:null},pending.snapshot.revision,geometry,rerollRandom),geometry,rerollRandom);
          // Each later attack of a volley offers it again while one is left.
          for(let n=1;resumed.status==='pending'&&n<3;n++)resumed=settleRequiredChoices(resumeCompiledEffectSpell(resumed.snapshot,{id:'greenlight:hero-decision:'+seed+':'+accept+':'+n,transactionId:heroRequest.id,windowId:resumed.pending.windowId,choiceId:null},resumed.snapshot.revision,geometry,rerollRandom),geometry,rerollRandom);
          const after=resumed.status==='completed'?resumed.snapshot.state.find(c=>c.id===caster.id):undefined;
          if(!after||after.heroPoints!==(accept?0:1)||after.actionsRemaining!==caster.actionsRemaining-cost)modeIssues.add('probe:spell-attack-hero-point-'+(accept?'reroll':'decline')+'-settlement');
         }
        }
        continue;
       }
       if(primitiveProfile?.nativeOnly){modeIssues.add('bind:reviewed-primitive-preflight-rejected');break;}
       if(resolved.compiledEffect!==undefined){
        route='compiled-effect';
        // A cast that must name several creatures gets as many allies.
        const recipient=resolved.targetType==='self'?caster:resolved.targetType==='singleAlly'?ally:foe,crowd=[ally,{...ally,id:'greenlight-ally-2',x:0,y:1},{...ally,id:'greenlight-ally-3',x:1,y:1}].slice(0,resolved.targetCount?.min??1),
         held=crowd.length>1?initialCombatantSnapshot([caster,...crowd,foe]):snapshot,
         request=compiledAllyArea(resolved)?compiledAllySpellRequest('greenlight:'+seed,selection,held.state,resolved,geometry):compiledEffectSpellRequest('greenlight:'+seed,selection,crowd.length>1?crowd.map(a=>a.id):recipient.id);
        if(!request){modeIssues.add('probe:compiled-effect-no-ally-in-area');continue;}
        const result=executeCompiledEffectSpell(held,request,held.revision,geometry,random,resolved);
        if(!ok(result.status))modeIssues.add('probe:compiled-effect-'+result.status+(('issues' in result&&result.issues?.[0])?': '+result.issues[0].message:''));
        else if(result.status==='completed'&&result.snapshot.state.find(c=>c.id===caster.id)?.actionsRemaining!==caster.actionsRemaining-cost)modeIssues.add('probe:incorrect-action-debit');
        for(const issue of [...compiledSpellCoverageIssues(resolved),...basicTimedBuffCoverageIssues(resolved,actualRank)])modeIssues.add(issue);
        continue;
       }
       const requests:[NonNullable<SpellProbe['route']>,ActionRequest|undefined][]=[
        ['direct-save',directSaveSpellRequest('greenlight:d:'+seed,selection,foe.id)],
        ['area-save',areaSaveSpellRequest('greenlight:a:'+seed,selection,{x:foe.x,y:foe.y},snapshot.state,resolved,geometry)],
       ];
       const routed=requests.find(([,request])=>request&&canRouteDirectSaveSpell(snapshot,request,geometry,resolved));
       if(!routed){modeIssues.add('bind:no-native-route:'+missingRoute(resolved));break;}
       route=routed[0];
       const result=executeDirectSaveSpell(snapshot,routed[1]!,snapshot.revision,geometry,random);
       if(!ok(result.status))modeIssues.add('probe:'+route+'-'+result.status+(('issues' in result&&result.issues?.[0])?': '+result.issues[0].message:''));
       else if(result.status==='completed'&&result.snapshot.state.find(c=>c.id===caster.id)?.actionsRemaining!==caster.actionsRemaining-cost)modeIssues.add('probe:incorrect-action-debit');
      }catch(e){modeIssues.add('probe:threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
     }
    }
    if(route)routes.add(route);
    for(const issue of modeIssues)issues.add(issue);
    testedModes.push({rank:actualRank,cost,...(route?{route}:{}),issues:[...modeIssues]});
   }
  }
  if(!testedModes.length&&!issues.size)issues.add('bind:no-castable-mode');
  results.push({...base,...(routes.size===1?{route:[...routes][0]}:{}),testedModes,issues:[...issues]});
 }
 return results;
}
