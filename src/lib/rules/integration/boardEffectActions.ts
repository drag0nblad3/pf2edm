import {submergedWaterFootprint} from '../combat/waterMovement';
import {championDamageChoices} from './championDamageChoices';
import {damageReactionCandidate} from './damageReactionEligibility';
import type { Combatant, GridTile, CombatLogEntry, DamagePacket, DamageComponent, ConditionInstance, FloatingText, PendingReaction } from '../../../types/pf2e';
import type { CombatVfxEvent } from '../../../components/CombatVfxLayer';
import type { DamageSourceContext } from '../imports/monsterDamageDefenses';
import type { PlayerActionKind } from '../../playerRules';
import { rollDie } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import {planBoneArmor} from './ruggedTravel';
import { applyCombatDamage } from './combatDamage';
import { applyCombatHealing } from './combatHealing';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { buildDefenseOverlayItems, footprintCenter } from '../combat/attackVfx';
import { damageTypeImmunity } from '../../damagePackets';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;

interface BoardEffectContext {
  combatants: Combatant[];
  activeCombatant: Combatant | undefined | null;
  setCombatants: CombatantUpdater;
  setPendingReaction: (reaction: PendingReaction | null) => void;
  turnIndexRef: { current: number };
  setTurnIndex: (index: number) => void;
  setLogs: (update: (prev: CombatLogEntry[]) => CombatLogEntry[]) => void;
  round: number;
  nowSeconds?:number;
  tileMap: Map<string,GridTile>;
  spawnFloat: (x: number, y: number, text: string, tone: FloatingText['tone']) => void;
  spawnVfx: (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
  setReachSpellActive: (active: boolean) => void;
}

/** Legacy UI adapter over the existing damage, healing and action-debit resolvers. */
export function createBoardEffectActions({ combatants, activeCombatant, setCombatants, setPendingReaction, turnIndexRef, setTurnIndex, setLogs, round, nowSeconds, tileMap, spawnFloat, spawnVfx, setReachSpellActive }: BoardEffectContext) {
  const applyDamageToCombatant = (
    targetId: string,
    rawDamage: number,
    damageType: string,
    isCrit = false,
    sourceName = 'Attack',
    extra?: { spell?: boolean; precision?: number; attackerId?: string; physicalAttack?: boolean; strike?:boolean; packets?: DamagePacket[]; persistent?: DamageComponent[]; persistentRecovery?:readonly ConditionInstance[]; falling?:boolean; magical?:boolean; criticalAttack?:boolean; nonlethal?:boolean; damageSource?:DamageSourceContext;reactionResistance?:number;reactionDamageIncrease?:number; phaseFamiliarResistance?:number; defensiveReactionResolved?:boolean; singleHostileDamage?:boolean }
  ): number => {
    const receiver=combatants.find(c=>c.id===targetId);
    const reaction=!extra?.defensiveReactionResolved?damageReactionCandidate(combatants,targetId,!!extra?.magical,rawDamage):undefined;
    if(reaction?.kind==='phase-familiar'&&receiver){
      setPendingReaction({type:'phase_familiar',reactorId:reaction.reactorId,allyProtectedId:targetId,triggerActorId:extra?.attackerId??activeCombatant?.id??targetId,triggerActionLabel:sourceName+' would damage '+receiver.name,incomingDamage:rawDamage,damagePackets:extra?.packets,persistentOnHit:extra?.persistent,persistentRecovery:extra?.persistentRecovery,fallingDamage:extra?.falling,precisionDamage:extra?.precision,damageType,isCrit,magicalDamage:extra?.magical,criticalAttack:extra?.criticalAttack,nonlethalDamage:extra?.nonlethal,phaseFamiliarDamage:true});return 0;
    }
    if(reaction?.kind==='magic-shield-block'&&receiver&&extra){
      setPendingReaction({type:'magic_shield_block',reactorId:reaction.reactorId,allyProtectedId:receiver.id,triggerActorId:extra.attackerId??activeCombatant?.id??receiver.id,triggerActionLabel:sourceName+' deals '+rawDamage+' damage to '+receiver.name,incomingDamage:rawDamage,damagePackets:extra.packets,persistentOnHit:extra.persistent,precisionDamage:extra.precision,damageType,isCrit,magicalDamage:true,criticalAttack:extra.criticalAttack});return 0;
    }
    // Only explicit immediate hostile source attribution is eligible; never
    // infer the enemy from initiative for falling or persistent recovery.
    const hostile=extra?.attackerId&&!extra.persistentRecovery?.length&&!extra.falling?combatants.find(c=>c.id===extra.attackerId&&c.side==='enemy'):undefined;
    // Multi-target legacy actions have no reaction queue: never suspend several damage settlements into one prompt.
    if(extra?.singleHostileDamage&&!extra.defensiveReactionResolved&&receiver&&hostile&&rawDamage>0){
      const packets=extra?.packets??[{amount:rawDamage,type:damageType,precision:extra?.precision}];
      const choices=championDamageChoices(combatants,receiver,hostile,packets,tileMap,{...extra,nowSeconds},isCrit);
      if(choices.length){
        setPendingReaction({type:choices[0].type,reactorId:choices[0].reactorId,allyProtectedId:targetId,triggerActorId:hostile.id,triggerActionLabel:sourceName+' would damage '+receiver.name,incomingDamage:rawDamage,damagePackets:packets,persistentOnHit:extra?.persistent,damageType,isCrit,magicalDamage:extra?.magical,criticalAttack:extra?.criticalAttack,nonlethalDamage:extra?.nonlethal,choices,originalDamageContext:{spell:extra?.spell,physicalAttack:extra?.physicalAttack,strike:extra?.strike,damageSource:extra?.damageSource}});return 0;
      }
    }
    let finalApplied=0;
    // The existing React caller remains the state owner for legacy damage.
    // A damage reaction can consume several different dice. Replay the exact
    // per-invocation tape on React updater re-execution, not one cached result.
    const damageDice:{sides:number;value:number}[]=[];
    const ownerId=combatants[turnIndexRef.current]?.id;
    let armorPresentationQueued=false;
    let persistentPresentationQueued=false;
    let defenseOverlayQueued=false;
    setCombatants(prev=>{
      const victim=prev.find(c=>c.id===targetId);
      const boneArmor=victim&&(extra?.packets??[{type:damageType,amount:rawDamage}]).some(p=>p.type==='bludgeoning'&&p.amount>0)?planBoneArmor(victim,prev,tileMap):undefined;
      let cursor=0;
      const result=applyCombatDamage(prev,{targetId,rawDamage,damageType,isCrit,extra:{...extra,nowSeconds,auraTileMap:tileMap,boneArmor,aquaticResistance:!!victim&&submergedWaterFootprint(victim,tileMap)}},ownerId,
        sides=>{
          const index=cursor++,cached=damageDice[index];
          if(cached){if(cached.sides!==sides)throw Error('Damage replay dice mismatch');return cached.value;}
          const value=rollDie(sides);damageDice[index]={sides,value};return value;
        });
      const {target,mitigation,damage,initiativeShift}=result;
      finalApplied=damage;
      if(!target||!mitigation)return prev;
      const persistentImmunities=(extra?.persistent??[])
        .map(p=>damageTypeImmunity(target,p.type,{nowSeconds}))
        .filter((x):x is string=>Boolean(x));
      const effectiveMitigation=persistentImmunities.length
        ? {...mitigation,immunities:Array.from(new Set([...mitigation.immunities,...persistentImmunities]))}
        : mitigation;
      const defenseItems=buildDefenseOverlayItems(effectiveMitigation);
      if(defenseItems.length>0&&!defenseOverlayQueued){
        defenseOverlayQueued=true;
        const center=footprintCenter(target);
        queueMicrotask(()=>spawnVfx({
          kind:'defense_badge',
          fromX:center.x,
          fromY:center.y,
          toX:center.x,
          toY:center.y,
          color:defenseItems[0].kind==='weakness'?'#FB923C':defenseItems[0].kind==='resistance'?'#60A5FA':'#C084FC',
          defenseItems,
        },1240));
      }
      if(effectiveMitigation.immunities.length&&damage===0)spawnFloat(target.x,target.y,'IMMUNE!','miss');
      else{
        const tag=mitigation.weaknesses.length?' (WEAK +'+mitigation.weaknesses.reduce((n,w)=>n+w.value,0)+')':
          mitigation.resistances.length?' (RESIST)':'';
        spawnFloat(target.x,target.y,'-'+damage+tag,isCrit?'crit':'hit');
      }
      if(result.persistentRecovery?.length&&!persistentPresentationQueued){
        persistentPresentationQueued=true;
        const checks=result.persistentRecovery;
        queueMicrotask(()=>{
          for(const {type,recovery} of checks){
            if(recovery.success)spawnFloat(target.x,target.y,'RECOVERED!','heal');
            setLogs(logs=>[{id:'log-persistent-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),round,actorName:target.name,side:target.side,action:'Persistent '+type+' recovery',detail:`Flat check ${recovery.natural} vs DC ${recovery.dc}: ${recovery.success?'Stopped':'Continues'}.`},...logs]);
          }
        });
      }
      if(result.boneArmor&&!armorPresentationQueued){
        armorPresentationQueued=true;
        const reaction=result.boneArmor;
        queueMicrotask(()=>{
          const hits=reaction.hits.map(h=>{
            const actor=result.state.find(c=>c.id===h.targetId);
            if(actor)spawnFloat(actor.x,actor.y,h.amount>0?'-'+h.amount:'0',h.amount>0?'hit':'miss');
            return (actor?.name??'Creature')+': '+h.amount+' piercing ('+h.degree+')';
          });
          setLogs(logs=>[{id:'log-bone-armor-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),round,actorName:target.name,side:target.side,action:'Bone Armor',detail:hits.join('; ')},...logs]);
        });
      }
      if(initiativeShift){
        turnIndexRef.current=initiativeShift.ownerIndex;
        setTurnIndex(initiativeShift.ownerIndex);
        const dying=result.state.find(c=>c.id===initiativeShift.actorId);
        if(dying)spawnFloat(dying.x,dying.y,'INIT SHIFT','condition');
        setLogs(prevLogs=>[{id:'log-dying-init-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),round,
          actorName:initiativeShift.actorName,side:'system',action:'Initiative Shift (Dying)',detail:initiativeShift.detail},...prevLogs]);
      }
      return result.state;
    });
    return finalApplied;
  };

  const healCombatant = (targetId: string, amount: number, magical = false, healingPolarity?:'vitality'|'void', divine = false) => {
    setCombatants((prev) => {
      const target = prev.find((c) => c.id === targetId);
      if (!target) return prev;
      spawnFloat(target.x, target.y, `+${amount} HP`, 'heal');
      spawnVfx(
        {
          kind: 'heal_aura',
          fromX: target.x,
          fromY: target.y,
          toX: target.x,
          toY: target.y,
          color: '#62C38E',
          secondaryColor: '#DCFCE7',
        },
        820
      );
      return applyCombatHealing(prev,targetId,amount,{magical,healingPolarity,nowSeconds,divine}).state;
    });
    playSfx('heal');
  };

  const spendActions = (actorId: string, cost: number, addAttacks = 0, kind:PlayerActionKind='ordinary',preserveSpellshape=false) => {
    if(cost>0&&!preserveSpellshape&&actorId===activeCombatant?.id)setReachSpellActive(false);
    setCombatants(prev=>{
      const debit=planCombatActionDebit(prev,actorId,cost,addAttacks,kind);
      return debit?applyCombatActionDebit(prev,debit):prev;
    });
  };
  return { applyDamageToCombatant, healCombatant, spendActions };
}
