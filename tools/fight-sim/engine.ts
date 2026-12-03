// Development-only headless balance harness. No browser or remote AI.
import type { CharacterSheet, Combatant, CombatEncounterData, ConditionInstance, SpellEntry, WeaponAttack, DegreeOfSuccess } from '../../src/types/pf2e';
import { addOrUpdateCondition, buildTileMap, cannotAct, checkLineAndCover, computeReachableCells, decideEnemyAction, getBurstCells, getConeCells, getLineCells, getEmanationCells, getEffectiveAC, getEffectiveAttackBonus, getEffectiveSave, getEffectivePerception, getConditionValue, getPf2eDistanceFt3D, getTargetVisibilityState, getTileElevationFt, hasCondition, initializeEncounterWithExploration, isShieldBroken, removeCondition, statusBonus, statusPenalty, tickConditionDurations, tileKey, unseenStateFor } from '../../src/lib/combatEngine';
import type { EnemyDecision } from '../../src/lib/combatEngine';
import { evaluateDegreeOfSuccess, extractCritTraitDie, rollD20, rollDie, rollFormula, computeMAP, chooseMedicineTier } from '../../src/lib/pf2eRules';

export type PartyPolicy = 'basic' | 'tactical';
export type Outcome = 'victory' | 'defeat' | 'timeout';
export interface FightOptions { seed: number; maxRounds?: number; difficulty?: CombatEncounterData['enemyDifficulty']; policy?: PartyPolicy; flags?: string[]; template?: 'none'|'weak'|'elite'; trace?: boolean; heroPoints?: boolean; }
export interface Event { round:number; actor:string; action:string; target?:string; damage?:number; roll?:number; degree?:DegreeOfSuccess; }
export interface FightResult { seed:number; outcome:Outcome; rounds:number; pcDowns:number; pcDeaths:number; survivors:number; remainingHp:number; enemyRemainingHp:number; actions:Record<string,number>; damageDealt:number; damageTaken:number; heroPointsSpent:number; spellSlotsSpent:number; enemiesDefeated:number; trace?:Event[]; warnings:string[]; }
type Action = EnemyDecision | { type:'cast'; spell:SpellEntry; casterIndex:number; cost:number; targets:string[] } | {type:'raise_shield'} | {type:'potion';itemIndex:number} | {type:'medicine';targetId:string};
type Choice={action:Action;score:number};
const up=(c:Combatant)=>c.currentHp>0&&!c.defeated;
const alive=(c:Combatant)=>up(c)&&!cannotAct(c);
const friendly=(a:Combatant,b:Combatant)=>(a.side==='enemy')===(b.side==='enemy');
const dist=(a:Combatant,b:Combatant)=>getPf2eDistanceFt3D(a.x,a.y,a.zFt,b.x,b.y,b.zFt);
const hit=(d:DegreeOfSuccess)=>d==='success'||d==='criticalSuccess';
const basicMultiplier=(d:DegreeOfSuccess)=>d==='criticalSuccess'?0:d==='success'?0.5:d==='failure'?1:2;
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0);
const validFormula=(s:string|undefined):s is string=>!!s&&/^(?:\d+d\d+(?:[+-]\d+)?|\d+)$/i.test(s.replace(/\s/g,''));
function meanFormula(s:string|undefined){if(!validFormula(s))return 0;const m=/^(\d+)d(\d+)([+-]\d+)?$/i.exec(s.replace(/\s/g,''));return m?Number(m[1])*(Number(m[2])+1)/2+Number(m[3]??0):Number(s);}
export function seededRandom(seed:number):()=>number {
  let state=seed>>>0;
  return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
/** Production dice helpers read Math.random. Scope the override to one synchronous fight. */
function seeded<T>(seed:number,fn:()=>T):T{const previous=Math.random;Math.random=seededRandom(seed);try{return fn();}finally{Math.random=previous;}}
function expectedMultiplier(bonus:number,dc:number,save=false){let total=0;for(let n=1;n<=20;n++){const d=evaluateDegreeOfSuccess(n,n+bonus,dc);total+=save?basicMultiplier(d):d==='criticalSuccess'?2:d==='success'?1:0;}return total/20;}
function typeMatches(t:string,dt:string){const k=t.toLowerCase();return k===dt||k==='all'||k==='all-damage'||(k==='physical'&&['slashing','piercing','bludgeoning'].includes(dt));}
export function adjustedDamage(target:Combatant,raw:number,type:string,precision=0){
  const dt=type.toLowerCase();
  if((target.immunities??[]).some(i=>typeMatches(i,dt)))return 0;
  let dmg=Math.max(0,raw);
  if(target.hasPrecisionImmunity||(target.immunities??[]).some(i=>/precision/i.test(i)))dmg=Math.max(0,dmg-precision);
  if(!dmg)return 0;
  const w=Math.max(0,...(target.weaknesses??[]).filter(x=>typeMatches(x.type,dt)).map(x=>x.value));
  const r=Math.max(0,...(target.resistances??[]).filter(x=>typeMatches(x.type,dt)).map(x=>x.value));
  return Math.max(0,dmg+w-r);
}

export function simulateFight(party:CharacterSheet[],encounter:CombatEncounterData,options:FightOptions):FightResult{
  if(!Number.isInteger(options.seed)||!party.length||!encounter.enemies.length)throw Error('Fight requires a seed, party and enemies');
  if(new Set(party.map(p=>p.id)).size!==party.length)throw Error('Party character IDs must be unique');
  if(party.some(p=>p.companions?.length))throw Error('Companions/eidolons require shared-turn simulation; remove them or select another party for this benchmark.');
  const maxRounds=options.maxRounds??30;
  if(!Number.isInteger(maxRounds)||maxRounds<1||maxRounds>200)throw Error('maxRounds must be 1..200');
  return seeded(options.seed,()=>runFight(structuredClone(party),structuredClone(encounter),{...options,maxRounds}));
}
function runFight(party:CharacterSheet[],encounter:CombatEncounterData,o:FightOptions&{maxRounds:number}):FightResult{
  encounter.enemyDifficulty=o.difficulty??encounter.enemyDifficulty??'standard';
  const init=initializeEncounterWithExploration(party,encounter,o.flags??[],o.template??'none');
  let cs=init.combatants;
  const map=buildTileMap(encounter.terrainTiles);
  const initialPcs=cs.filter(c=>c.side==='pc'),initialEnemies=cs.filter(c=>c.side==='enemy');
  const pcMaxHp=sum(initialPcs.map(c=>c.maxHp)),enemyMaxHp=sum(initialEnemies.map(c=>c.maxHp));
  if(!initialEnemies.length)throw Error('No enemies spawned; check encounter flags.');
  const warnings=new Set<string>();
  for(const e of encounter.enemies){if(e.manualReview?.length)warnings.add(e.name+': reference-only mechanics not simulated');}
  const result:FightResult={seed:o.seed,outcome:'timeout',rounds:0,pcDowns:0,pcDeaths:0,survivors:0,remainingHp:0,enemyRemainingHp:0,actions:{},damageDealt:0,damageTaken:0,heroPointsSpent:0,spellSlotsSpent:0,enemiesDefeated:0,trace:o.trace?[]:undefined,warnings:[]};
  const byId=(id?:string)=>cs.find(c=>c.id===id);
  const note=(a:Combatant,action:string,target?:Combatant,extra:Partial<Event>={})=>{
    const key=(a.side==='enemy'?'enemy':'party')+':'+action;
    result.actions[key]=(result.actions[key]??0)+1;
    result.trace?.push({round:result.rounds,actor:a.id,action,target:target?.id,...extra});
  };
  const los=(a:Combatant,b:Combatant)=>!checkLineAndCover(a.x,a.y,b.x,b.y,map).blocked;
  const visible=(a:Combatant,b:Combatant)=>unseenStateFor(b,a)!=='undetected'&&los(a,b);
  const lights=()=>[...(encounter.lightSources??[]),...init.extraLightSources].map(l=>{const a=byId(l.attachedToCombatantId);return a?{...l,x:a.x,y:a.y}:l;});
  const flat=(a:Combatant,b:Combatant)=>getTargetVisibilityState(a,b,encounter,map,lights(),encounter.darknessZones??[]).flatCheckDC;
  const clear=(a:Combatant,...names:ConditionInstance['name'][])=>{for(const name of names)a.conditions=removeCondition(a.conditions,name);};
  const condition=(a:Combatant,c:ConditionInstance)=>{a.conditions=addOrUpdateCondition(a.conditions,c,a.hasBravery);};
  const heal=(t:Combatant,amount:number)=>{
    if(t.defeated)return;
    t.currentHp=Math.min(t.maxHp,t.currentHp+Math.max(0,amount));
    if(t.currentHp>0){if(hasCondition(t,'Dying'))condition(t,{name:'Wounded',value:getConditionValue(t,'Wounded')+1});clear(t,'Dying','Unconscious');}
  };
  const damage=(source:Combatant,t:Combatant,raw:number,type:string,crit=false,precision=0)=>{
    if(t.defeated)return 0;
    let amount=adjustedDamage(t,raw,type,precision);
    if(amount>0&&t.hasShieldBlock&&t.reactionAvailable&&hasCondition(t,'Shield Raised')&&t.shield&&!isShieldBroken(t.shield)&&['slashing','piercing','bludgeoning'].includes(type)){
      t.reactionAvailable=false;amount=Math.max(0,amount-t.shield.hardness);t.shield.currentHp=Math.max(0,t.shield.currentHp-amount);note(t,'shield_block',source);
    }
    const absorbed=Math.min(t.tempHp,amount);t.tempHp-=absorbed;
    const loss=Math.min(t.currentHp,amount-absorbed);
    const wasUp=t.currentHp>0;t.currentHp=Math.max(0,t.currentHp-loss);
    if(t.side==='enemy')result.damageDealt+=loss;else result.damageTaken+=loss;
    if(amount-absorbed>0&&t.currentHp===0){
      if(t.side==='enemy'){t.defeated=true;}
      else{
        if(wasUp)result.pcDowns++;
        const dying=wasUp?1+getConditionValue(t,'Wounded')+(crit?1:0):getConditionValue(t,'Dying')+(crit?2:1);
        clear(t,'Dying','Unconscious');condition(t,{name:'Dying',value:dying});condition(t,{name:'Unconscious'});condition(t,{name:'Prone'});
        if(dying>=4-getConditionValue(t,'Doomed')){t.defeated=true;result.pcDeaths++;}
      }
    }
    return loss;
  };
  const spend=(a:Combatant,n:number)=>{if(!Number.isInteger(n)||n<1||n>a.actionsRemaining)throw Error('Illegal action cost '+n+' for '+a.id);a.actionsRemaining-=n;};
  const weaponRange=(w:WeaponAttack)=>w.isRanged?(w.rangeIncrementFt??60)*6:w.reachFt;
  const canStrike=(a:Combatant,t:Combatant,w:WeaponAttack)=>up(t)&&visible(a,t)&&dist(a,t)<=weaponRange(w)&&!(w.reload>0&&w.loaded===false);
  const attackCheck=(a:Combatant,bonus:number,dc:number,allowHero:boolean)=>{
    let nat=rollD20(),degree=evaluateDegreeOfSuccess(nat,nat+bonus,dc);
    if(allowHero&&o.heroPoints!==false&&a.side!=='enemy'&&a.heroPoints>0&&!hit(degree)){a.heroPoints--;result.heroPointsSpent++;nat=rollD20();degree=evaluateDegreeOfSuccess(nat,nat+bonus,dc);}
    return {nat,degree};
  };
  function strike(a:Combatant,t:Combatant,w:WeaponAttack,reaction=false){
    if(!canStrike(a,t,w))throw Error('Illegal Strike: '+a.id+' -> '+t.id);
    const vis=flat(a,t),hidden=unseenStateFor(a,t)!==null;
    const acInfo=getEffectiveAC(t,a,cs,map,{ranged:w.isRanged});
    let ac=acInfo.ac-(hidden&&!acInfo.isOffGuard?2:0);
    let bonus=getEffectiveAttackBonus(a,w,t,reaction?0:undefined).bonus;
    const traits=w.traits.map(v=>v.toLowerCase());
    if(traits.includes('sweep')&&a.targetsAttackedThisTurn?.some(id=>id!==t.id))bonus++;
    const volley=w.traits.map(v=>/volley[-\s]*(\d+)/i.exec(v)).find(Boolean);
    if(volley&&dist(a,t)<=Number(volley[1]))bonus-=2;
    if(!reaction){spend(a,1);a.attacksThisTurn++;a.targetsAttackedThisTurn=[...(a.targetsAttackedThisTurn??[]),t.id];}
    if(w.reload>0)w.loaded=false;
    clear(a,'Taking Cover','Hidden','Undetected','Aided','Sure Strike');
    if(vis&&rollD20()<vis){note(a,reaction?'reactive_strike':'strike',t,{degree:'failure'});return;}
    if(t.hasNimbleDodge&&t.reactionAvailable&&alive(t)&&!(t.hasShieldBlock&&hasCondition(t,'Shield Raised'))){t.reactionAvailable=false;ac+=2;}
    const {nat,degree}=attackCheck(a,bonus,ac,!reaction&&a.attacksThisTurn===1);
    let applied=0;
    if(hit(degree)){
      const crit=degree==='criticalSuccess';
      const fatal=crit?extractCritTraitDie(w.traits,'fatal'):null;
      const two=!a.shield?extractCritTraitDie(w.traits,'two-hand'):null;
      const sides=fatal??two??w.damageDie;
      let raw=w.damageBonus+sum(Array.from({length:w.damageDice},()=>rollDie(sides)));
      raw+=statusBonus(a,'damage')-(!w.isRanged||traits.some(x=>x.startsWith('thrown'))?statusPenalty(a,'damage-str'):0);
      if(hasCondition(a,'Raging')&&!w.isRanged)raw+=traits.some(x=>x.includes('agile'))?1:2;
      if(traits.includes('forceful')&&!reaction)raw+=Math.min(2,Math.max(0,a.attacksThisTurn-1))*w.damageDice;
      let precision=0;
      if((acInfo.isOffGuard||hidden)&&a.sneakAttackDice>0&&(w.isRanged||traits.some(x=>/agile|finesse/.test(x))))precision+=rollFormula(a.sneakAttackDice+'d'+(a.sneakAttackDie??6)).total;
      if((acInfo.isOffGuard||hidden)&&traits.includes('backstabber'))precision+=w.damageDice>=3?2:1;
      raw=Math.max(1,raw+precision)*(crit?2:1);precision*=crit?2:1;
      if(fatal)raw+=rollDie(fatal);
      const deadly=crit?extractCritTraitDie(w.traits,'deadly'):null;
      if(deadly)raw+=sum(Array.from({length:w.damageDice>=4?3:w.damageDice>=3?2:1},()=>rollDie(deadly)));
      applied=damage(a,t,raw,w.damageType,crit,precision);
      for(const rune of w.propertyRunes??[])if(!t.defeated&&validFormula(rune.damageFormula))applied+=damage(a,t,rollFormula(rune.damageFormula).total*(crit?2:1),rune.damageType??w.damageType,crit);
    }
    note(a,reaction?'reactive_strike':'strike',t,{roll:nat,degree,damage:applied});
  }
  function provoke(a:Combatant){
    for(const e of cs.filter(c=>!friendly(a,c)&&alive(c)&&c.hasReactiveStrike&&c.reactionAvailable)){
      const w=e.weapons.find(w=>!w.isRanged&&canStrike(e,a,w));
      if(w&&alive(a)){e.reactionAvailable=false;strike(e,a,w,true);}
    }
  }
  function area(a:Combatant,t:Combatant,shape:string,radius:number,range:number){
    return shape==='cone'?getConeCells(a.x,a.y,t.x,t.y,radius,encounter,map):shape==='line'?getLineCells(a.x,a.y,t.x,t.y,range,encounter,map):shape==='emanation'?getEmanationCells(a.x,a.y,radius,encounter,map,false):getBurstCells(t.x,t.y,radius,encounter,map);
  }
  const saveDegree=(t:Combatant,save:'fortitude'|'reflex'|'will',dc:number)=>{const n=rollD20();return evaluateDegreeOfSuccess(n,n+getEffectiveSave(t,save),dc);};
  function enemyAbility(a:Combatant,d:EnemyDecision){
    const ab=a.abilities?.[d.abilityIndex??-1],t=byId(d.targetId);
    if(!ab||!t||typeof ab.actions!=='number')throw Error('Invalid enemy ability');
    spend(a,ab.actions);a.enemyAbilitiesUsedThisTurn=[...(a.enemyAbilitiesUsedThisTurn??[]),d.abilityIndex!];
    note(a,'ability:'+ab.name,t);
    if(ab.type==='aoe'){
      const radius=ab.areaRadiusFt??15,shape=ab.areaShape??((ab.rangeFt??0)>radius?'burst':'emanation');
      const cells=area(a,t,shape,radius,ab.rangeFt??30);
      // Match the current board: enemy area abilities affect player-side creatures only.
      for(const v of cs.filter(c=>!friendly(a,c)&&!c.defeated&&cells.has(tileKey(c.x,c.y)))){
        const degree=saveDegree(v,ab.saveType??'reflex',ab.dc??17);
        const n=damage(a,v,Math.floor(rollFormula(ab.damageFormula??'2d6').total*basicMultiplier(degree)),ab.damageType??'fire',degree==='criticalFailure');
        if(ab.persistentDamage&&(degree==='failure'||degree==='criticalFailure'))condition(v,{name:'Persistent Damage',damageFormula:ab.persistentDamage.formula,damageType:ab.persistentDamage.type});
        result.trace?.push({round:result.rounds,actor:a.id,action:'area_result',target:v.id,degree,damage:n});
      }
    }else if(ab.type==='debuff'&&ab.conditionApplied){
      const degree=saveDegree(t,ab.saveType??'will',ab.dc??16);if(!hit(degree))condition(t,ab.conditionApplied);
    }else throw Error('Unsupported selected enemy ability '+ab.name);
  }
  function slot(a:Combatant,idx:number,s:SpellEntry,consume=false):boolean{
    const sc=a.spellcasters?.[idx];if(!sc)return false;
    if(s.rank===0)return !sc.preparedCantrips||sc.preparedCantrips.some(n=>n.toLowerCase()===s.name.toLowerCase());
    const rank=s.rank,prepared=sc.preparedSlots?.[rank];
    if((sc.slotsUsed[rank]??0)>=(sc.slotsMax[rank]??0))return false;
    const item=prepared?.find(p=>!p.expended&&p.spellName?.toLowerCase()===s.name.toLowerCase());
    if(prepared&&!item)return false;
    if(!prepared&&sc.castingType==='prepared')warnings.add(a.name+': prepared slots unspecified; shared rank pool approximation');
    if(consume){sc.slotsUsed[rank]=(sc.slotsUsed[rank]??0)+1;if(item)item.expended=true;result.spellSlotsSpent++;}
    return true;
  }
  function cast(a:Combatant,d:Extract<Action,{type:'cast'}>){
    const sc=a.spellcasters![d.casterIndex],s=d.spell;
    if(!slot(a,d.casterIndex,s,true))throw Error('Unavailable spell '+s.name);
    spend(a,d.cost);clear(a,'Taking Cover','Hidden','Undetected');
    const targets=d.targets.map(byId).filter((c):c is Combatant=>!!c);
    note(a,'cast:'+s.name,targets[0]);
    if(s.healFormula){for(const t of targets)heal(t,rollFormula(s.healFormula).total);return;}
    if(s.name.toLowerCase()==='shield'){condition(a,{name:'Shield Raised'});return;}
    if(!validFormula(s.damageFormula))throw Error('Unsupported spell formula '+s.name);
    if(s.isSpellAttack){
      a.attacksThisTurn++;
      const t=targets[0];if(!t||!up(t))return;
      const dc=getEffectiveAC(t,a,cs,map,{ranged:true}).ac,visibility=flat(a,t);
      if(visibility&&rollD20()<visibility)return;
      const bonus=sc.attackBonus+computeMAP(a.attacksThisTurn-1)-statusPenalty(a,'attack-spell')+statusBonus(a,'attack');
      const {nat,degree}=attackCheck(a,bonus,dc,a.attacksThisTurn===1);
      if(hit(degree)){const dmg=damage(a,t,rollFormula(s.damageFormula).total*(degree==='criticalSuccess'?2:1),s.damageType??'untyped',degree==='criticalSuccess');result.trace?.push({round:result.rounds,actor:a.id,action:'spell_result',target:t.id,roll:nat,degree,damage:dmg});if(degree==='criticalSuccess'&&s.persistentDamage)condition(t,{name:'Persistent Damage',damageFormula:s.persistentDamage.formula,damageType:s.persistentDamage.type});}
    }else for(const t of targets){
      if(t.defeated)continue;
      const degree=s.saveType?saveDegree(t,s.saveType,sc.spellDC-statusPenalty(a,'spell-dc')):'failure';
      const amount=/force barrage|magic missile/i.test(s.name)?sum(Array.from({length:d.cost},()=>rollFormula(s.damageFormula!).total)):rollFormula(s.damageFormula).total;
      const n=damage(a,t,Math.floor(amount*basicMultiplier(degree)),s.damageType??'untyped',degree==='criticalFailure');
      result.trace?.push({round:result.rounds,actor:a.id,action:'spell_result',target:t.id,degree,damage:n});
    }
  }
  function partyDecision(a:Combatant):Action{
    const enemies=cs.filter(t=>!friendly(a,t)&&up(t)&&unseenStateFor(t,a)!=='undetected');
    const allies=cs.filter(t=>friendly(a,t)&&!t.defeated);
    if(hasCondition(a,'Restrained'))return {type:a.escapeLockedThisTurn?'end':'escape'};
    if(hasCondition(a,'Prone')&&!hasCondition(a,'Grabbed')&&!hasCondition(a,'Immobilized'))return {type:'stand'};
    if(hasCondition(a,'Disarmed'))return {type:'regrip'};
    if(!enemies.length)return {type:'seek'};
    const tactical=o.policy!=='basic',choices:Choice[]=[];
    const add=(action:Action,score:number)=>{if(Number.isFinite(score))choices.push({action,score});};
    const attacks:Choice[]=[];
    for(const w of a.weapons){
      for(const t of enemies){
        if(!visible(a,t)||dist(a,t)>weaponRange(w))continue;
        if(w.reload>0&&w.loaded===false){if(w.reload<=a.actionsRemaining)add({type:'reload',weapon:w},3);continue;}
        const bonus=getEffectiveAttackBonus(a,w,t).bonus;
        const ac=tactical?getEffectiveAC(t,a,cs,map,{ranged:w.isRanged}).ac:14+t.level;
        const avg=w.damageDice*(w.damageDie+1)/2+w.damageBonus;
        const score=expectedMultiplier(bonus,ac)*avg*(1-Math.max(0,flat(a,t)-1)/20)+(tactical?Math.max(0,2-t.currentHp/t.maxHp*2):0);
        attacks.push({action:{type:'strike',weapon:w,targetId:t.id},score});
      }
    }
    choices.push(...attacks);
    if(tactical){
      for(const [idx,sc] of (a.spellcasters??[]).entries())for(const s of sc.spells){
        const name=s.name.toLowerCase();
        if(!slot(a,idx,s))continue;
        const cost=typeof s.actions==='number'?s.actions:name==='heal'?2:/force barrage|magic missile/.test(name)?Math.min(3,a.actionsRemaining):0;
        if(cost<1||cost>a.actionsRemaining)continue;
        if(validFormula(s.healFormula)&&s.targetType==='singleAlly'){
          for(const t of allies.filter(t=>visible(a,t)&&dist(a,t)<=s.rangeFt&&t.currentHp<t.maxHp)){
            const score=(t.currentHp===0?35:Math.min(t.maxHp-t.currentHp,meanFormula(s.healFormula))*(t.currentHp/t.maxHp<0.45?1.25:0.45))/cost;
            add({type:'cast',spell:s,casterIndex:idx,cost,targets:[t.id]},score);
          }continue;
        }
        if(name==='shield'&&!a.shield&&!hasCondition(a,'Shield Raised')){add({type:'cast',spell:s,casterIndex:idx,cost,targets:[a.id]},a.actionsRemaining===1?2.6:0.5);continue;}
        if(!validFormula(s.damageFormula)||(!s.saveType&&!s.isSpellAttack&&!/force barrage|magic missile/.test(name)))continue;
        const candidates=enemies.filter(t=>visible(a,t)&&dist(a,t)<=s.rangeFt&&(!/vitality lash|disrupt undead/.test(name)||t.traits?.some(v=>v.toLowerCase()==='undead')));
        for(const t of candidates){
          let victims=[t];
          if(s.targetType==='multiEnemy')victims=[t,...candidates.filter(x=>x.id!==t.id&&dist(t,x)<=30).slice(0,1)];
          else if(['aoeBurst','aoeCone','aoeLine','emanation'].includes(s.targetType)){
            const shape=s.targetType==='aoeBurst'?'burst':s.targetType==='aoeCone'?'cone':s.targetType==='aoeLine'?'line':'emanation';
            const cells=area(a,t,shape,s.areaRadiusFt??s.rangeFt,s.rangeFt);
            if(allies.some(x=>x.id!==a.id&&cells.has(tileKey(x.x,x.y))))continue;
            victims=enemies.filter(x=>cells.has(tileKey(x.x,x.y)));
          }else if(s.targetType!=='singleEnemy')continue;
          const avg=meanFormula(s.damageFormula)*(/force barrage|magic missile/.test(name)?cost:1);
          const score=sum(victims.map(v=>s.saveType?avg*expectedMultiplier(getEffectiveSave(v,s.saveType),sc.spellDC,true):s.isSpellAttack?avg*expectedMultiplier(sc.attackBonus+computeMAP(a.attacksThisTurn),getEffectiveAC(v,a,cs,map).ac):avg))/cost+(s.rank===0?0:0.2);
          if(victims.length)add({type:'cast',spell:s,casterIndex:idx,cost,targets:victims.map(x=>x.id)},score);
        }
      }
      if(a.hasBattleMedicine)for(const t of allies.filter(t=>dist(a,t)<=5&&los(a,t)&&!a.battleMedicineUsedOn.includes(t.id)&&t.currentHp<t.maxHp)){
        if(t.currentHp/t.maxHp<0.55)add({type:'medicine',targetId:t.id},t.currentHp===0?30:Math.min(9,t.maxHp-t.currentHp)*0.9);
      }
      if(a.currentHp/a.maxHp<0.45)for(const [i,item] of (a.consumables??[]).entries())if(validFormula(item.healFormula)&&item.quantity>item.usedThisSession)add({type:'potion',itemIndex:i},Math.min(a.maxHp-a.currentHp,meanFormula(item.healFormula))*0.9);
      if(a.shield&&!isShieldBroken(a.shield)&&!hasCondition(a,'Shield Raised'))add({type:'raise_shield'},a.actionsRemaining===1?3.3:0.8);
    }
    if(!a.escapeLockedThisTurn&&(hasCondition(a,'Grabbed')||hasCondition(a,'Immobilized'))&&!attacks.length)add({type:'escape'},10);
    if(!hasCondition(a,'Prone')&&a.speedFt>0){
      const desired=a.weapons.some(w=>!w.isRanged)?5:25;
      const nearest=(c:Combatant)=>Math.min(...enemies.map(t=>Math.max(0,dist(c,t)-desired)+(los(c,t)?0:20)));
      const before=nearest(a);
      let best:Choice|undefined;
      for(const [key,cell] of computeReachableCells(a,encounter,map,cs,'stride')){
        if(cell.dropFt||map.get(key)?.terrain==='hazard')continue;
        const [x,y]=key.split(',').map(Number),pos={...a,x,y,zFt:getTileElevationFt(x,y,map)};
        const gain=before-nearest(pos);
        if(gain<=0)continue;
        const score=Math.min(8,gain/6)+(a.actionsRemaining>1?1:0)-cell.cost*0.015;
        if(!best||score>best.score)best={action:{type:'move',destX:x,destY:y},score};
      }
      if(best&&(!attacks.length||a.actionsRemaining>1&&attacks.every(x=>x.score<3)))choices.push(best);
    }
    choices.sort((x,y)=>y.score-x.score);
    return choices[0]?.action??(tactical&&a.actionsRemaining===1&&!hasCondition(a,'Taking Cover')?{type:'take_cover'}:{type:'end'});
  }
  function perform(a:Combatant,d:Action){
    switch(d.type){
      case 'end':a.actionsRemaining=0;return;
      case 'move':{
        const key=tileKey(d.destX!,d.destY!);
        if(!computeReachableCells(a,encounter,map,cs,'stride').has(key))throw Error('Illegal move: '+a.id+' '+key);
        spend(a,1);provoke(a);if(alive(a)){a.x=d.destX!;a.y=d.destY!;a.zFt=getTileElevationFt(a.x,a.y,map);clear(a,'Taking Cover');}note(a,'move');return;
      }
      case 'strike':{const t=byId(d.targetId),w=a.weapons.find(w=>w.id===d.weapon?.id);if(!t||!w)throw Error('Missing Strike target or weapon');if(w.isRanged){provoke(a);if(!alive(a)){a.actionsRemaining=0;return;}}strike(a,t,w);return;}
      case 'reload':{const w=a.weapons.find(w=>w.id===d.weapon?.id);if(!w||w.loaded!==false)throw Error('Invalid reload');spend(a,Math.max(1,w.reload));w.loaded=true;note(a,'reload');return;}
      case 'stand':spend(a,1);provoke(a);if(alive(a))clear(a,'Prone');note(a,'stand');return;
      case 'regrip':spend(a,1);clear(a,'Disarmed');note(a,'regrip');return;
      case 'escape':{
        const source=byId(a.conditions.find(c=>['Grabbed','Restrained','Immobilized'].includes(c.name))?.sourceId)??cs.filter(c=>!friendly(a,c)&&alive(c)).sort((x,y)=>dist(a,x)-dist(a,y))[0];
        const dc=source?10+(source.skills.athletics??source.level+5):16;
        const n=rollD20(),degree=evaluateDegreeOfSuccess(n,n+Math.max(a.skills.athletics??0,a.skills.acrobatics??0)+computeMAP(a.attacksThisTurn,['Agile']),dc);
        spend(a,1);a.attacksThisTurn++;if(hit(degree))clear(a,'Grabbed','Restrained','Immobilized');if(degree==='criticalFailure')a.escapeLockedThisTurn=true;note(a,'escape',source,{roll:n,degree});return;
      }
      case 'take_cover':spend(a,1);condition(a,{name:'Taking Cover'});note(a,'take_cover');return;
      case 'raise_shield':spend(a,1);condition(a,{name:'Shield Raised'});note(a,'raise_shield');return;
      case 'seek':{
        spend(a,1);
        for(const t of cs.filter(t=>!friendly(a,t)&&up(t)&&unseenStateFor(t,a)&&dist(a,t)<=15&&los(a,t))){
          const n=rollD20();if(hit(evaluateDegreeOfSuccess(n,n+getEffectivePerception(a),10+(t.skills.stealth??5)))){
            t.conditions=t.conditions.flatMap(c=>c.name!=='Hidden'&&c.name!=='Undetected'?[c]:c.vsId?(c.vsId===a.id?[]:[c]):cs.filter(x=>friendly(x,a)&&x.id!==a.id).map(x=>({...c,vsId:x.id})));
          }
        }note(a,'seek');return;
      }
      case 'ability':enemyAbility(a,d);return;
      case 'cast':cast(a,d);return;
      case 'potion':{const item=a.consumables![d.itemIndex];spend(a,1);item.usedThisSession++;heal(a,rollFormula(item.healFormula!).total);note(a,'potion');return;}
      case 'medicine':{
        const t=byId(d.targetId)!;spend(a,1);a.battleMedicineUsedOn.push(t.id);const mod=a.skills.medicine??0,tier=chooseMedicineTier(mod,a.skillRanks?.medicine??2),n=rollD20(),degree=evaluateDegreeOfSuccess(n,n+mod,tier.dc);
        if(hit(degree))heal(t,rollFormula(degree==='criticalSuccess'?'4d8':'2d8').total+tier.bonus);
        if(degree==='criticalFailure')damage(a,t,rollDie(8),'untyped');note(a,'medicine',t,{roll:n,degree});return;
      }
    }
  }
  const outcome=():Outcome|undefined=>!cs.some(c=>c.side==='enemy'&&up(c))?'victory':!cs.some(c=>c.side!=='enemy'&&up(c))?'defeat':undefined;
  const order=cs.map(c=>c.id);
  fight: for(let round=1;round<=o.maxRounds;round++){
    result.rounds=round;
    for(const id of order){
      if(outcome()){result.outcome=outcome()!;break fight;}
      cs=tickConditionDurations(cs,[id],'start').combatants;
      const a=byId(id)!;
      if(a.defeated)continue;
      if(hasCondition(a,'Dying')){
        const n=rollD20(),value=getConditionValue(a,'Dying'),deg=evaluateDegreeOfSuccess(n,n,10+value);
        const next=value+(deg==='criticalSuccess'?-2:deg==='success'?-1:deg==='failure'?1:2);
        clear(a,'Dying');
        if(next>=4-getConditionValue(a,'Doomed')){a.defeated=true;result.pcDeaths++;}
        else if(next>0)condition(a,{name:'Dying',value:next});else condition(a,{name:'Wounded',value:getConditionValue(a,'Wounded')+1});
        note(a,'recovery',undefined,{roll:n,degree:deg});
      }
      if(alive(a)){
        const stun=getConditionValue(a,'Stunned'),slow=getConditionValue(a,'Slowed');
        a.actionsRemaining=Math.max(0,3-Math.max(stun,slow));clear(a,'Shield Raised','Stunned');
        if(stun>3)condition(a,{name:'Stunned',value:stun-3});
        a.reactionAvailable=true;a.attacksThisTurn=0;a.targetsAttackedThisTurn=[];a.enemyAbilitiesUsedThisTurn=[];a.escapeLockedThisTurn=false;
        let steps=0;
        while(alive(a)&&a.actionsRemaining>0&&!outcome()){
          if(++steps>6)throw Error('Action loop exceeded safety bound: '+a.id);
          const before=a.actionsRemaining;
          const action=a.side==='enemy'?decideEnemyAction(a,cs,encounter,map,Math.random):partyDecision(a);
          perform(a,action);
          if(a.actionsRemaining>=before)throw Error('Action did not consume budget: '+action.type);
        }
      }
      if(!a.defeated){
        for(const c of [...a.conditions])if(c.name==='Persistent Damage'&&validFormula(c.damageFormula)){
          damage(a,a,rollFormula(c.damageFormula).total,c.damageType??'untyped');
          if(rollD20()>=15)a.conditions=a.conditions.filter(x=>x!==c);
        }
        const fear=getConditionValue(a,'Frightened');if(fear){clear(a,'Frightened');if(fear>1)condition(a,{name:'Frightened',value:fear-1});}
      }
      cs=tickConditionDurations(cs,[id],'end').combatants;
    }
    const end=outcome();if(end){result.outcome=end;break;}
  }
  result.survivors=cs.filter(c=>c.side==='pc'&&up(c)).length;
  result.remainingHp=sum(cs.filter(c=>c.side==='pc').map(c=>c.currentHp))/pcMaxHp;
  result.enemyRemainingHp=sum(cs.filter(c=>c.side==='enemy').map(c=>c.currentHp))/enemyMaxHp;
  result.enemiesDefeated=cs.filter(c=>c.side==='enemy'&&c.defeated).length;
  result.warnings=[...warnings].sort();return result;
}
export function summarize(results:FightResult[]){
  if(!results.length)throw Error('No fights to summarize');
  const n=results.length,win=results.filter(r=>r.outcome==='victory').length,rate=win/n,z=1.96,denom=1+z*z/n;
  const center=(rate+z*z/(2*n))/denom,margin=z*Math.sqrt(rate*(1-rate)/n+z*z/(4*n*n))/denom;
  const mean=(k:'rounds'|'pcDowns'|'pcDeaths'|'remainingHp'|'enemyRemainingHp'|'damageDealt'|'damageTaken'|'heroPointsSpent'|'spellSlotsSpent')=>sum(results.map(r=>r[k]))/n;
  const actions:Record<string,number>={};for(const r of results)for(const [k,v] of Object.entries(r.actions))actions[k]=(actions[k]??0)+v/n;
  return {trials:n,wins:win,losses:results.filter(r=>r.outcome==='defeat').length,timeouts:results.filter(r=>r.outcome==='timeout').length,winRate:rate,winRate95:[Math.max(0,center-margin),Math.min(1,center+margin)],meanRounds:mean('rounds'),meanDowns:mean('pcDowns'),meanDeaths:mean('pcDeaths'),meanHpFraction:mean('remainingHp'),meanEnemyHpFraction:mean('enemyRemainingHp'),meanDamageDealt:mean('damageDealt'),meanDamageTaken:mean('damageTaken'),meanHeroPoints:mean('heroPointsSpent'),meanSpellSlots:mean('spellSlotsSpent'),meanActions:actions,warnings:[...new Set(results.flatMap(r=>r.warnings))].sort()};
}
