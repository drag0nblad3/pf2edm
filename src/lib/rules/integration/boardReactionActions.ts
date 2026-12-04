import type { Combatant, PendingReaction, DefensiveReactionChoice } from '../../../types/pf2e';
import { addOrUpdateCondition, cannotAct, isShieldBroken, getConditionValue, getPf2eDistanceFt3D, hasCondition, removeCondition } from '../../combatEngine';
import { playSfx } from '../../sfx';
import { physicalDamage, reduceDamagePackets } from '../../damagePackets';
import { canOfferReaction, weaponReady } from '../../playerRules';
import type { BoardActionContext } from './boardTacticalSkillActions';
import type { createBoardClassActions } from './boardClassActions';

interface BoardReactionContext extends Pick<BoardActionContext, 'combatants' | 'setCombatants' | 'pushLog' | 'spawnVfx' | 'showResultBanner' | 'applyDamageToCombatant'> {
  pendingReaction: PendingReaction | null;
  setPendingReaction: (reaction: PendingReaction | null) => void;
  executeStrike: Parameters<typeof createBoardClassActions>[0]['executeStrike'];
}

/** Legacy defensive reaction decisions, separate from resolver-owned prompts. */
export function createBoardReactionActions({ setCombatants, combatants, pendingReaction, setPendingReaction, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike }: BoardReactionContext) {
  const handleResolveReaction = (accept: boolean,choice?:DefensiveReactionChoice) => {
    if (!pendingReaction) return;
    const pr = choice?{...pendingReaction,type:choice.type,reactorId:choice.reactorId}:pendingReaction;
    setPendingReaction(null);
    const reactor = combatants.find((c) => c.id === pr.reactorId);
    if(pr.onDecision){pr.onDecision(accept&&!!reactor&&canOfferReaction(reactor)&&!cannotAct(reactor));return;}
    const targetId = pr.allyProtectedId ?? pr.reactorId;
    let dmg = pr.incomingDamage ?? 0;
    let packets=pr.damagePackets??[{amount:dmg,type:pr.damageType??'slashing',precision:pr.precisionDamage}];

    if (accept && reactor&&canOfferReaction(reactor)&&!cannotAct(reactor)) {
      if(pr.type==='magic_shield_block'&&reactor.reactionAvailable&&hasCondition(reactor,'Magic Shield')){
        const hard=getConditionValue(reactor,'Magic Shield');packets=reduceDamagePackets(packets,hard,!pr.magicalDamage);dmg=packets.reduce((n,p)=>n+p.amount,0);
        setCombatants(prev=>prev.map(c=>c.id===reactor.id?{...c,reactionAvailable:false,conditions:addOrUpdateCondition(removeCondition(c.conditions,'Magic Shield'),{name:'Shield Spell Immunity',durationRounds:100})}:c));
        pushLog({actorName:reactor.name,side:'pc',action:'Shield spell — Block',detail:'Hardness '+hard+'; '+dmg+' damage remaining. Cannot cast Shield for 10 minutes.'});
      } else if (pr.type === 'shield_block' && reactor.shield&&reactor.shieldHeld!==false&&hasCondition(reactor,'Shield Raised')&&!isShieldBroken(reactor.shield)) {
        const hard = reactor.shield.hardness;
        packets=reduceDamagePackets(packets,hard,true);
        const shieldDmg=packets.filter(p=>physicalDamage(p.type)).reduce((sum,p)=>sum+p.amount,0);
        dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id && c.shield
              ? {
                  ...c,
                  reactionAvailable: false,
                  shield: { ...c.shield, currentHp: Math.max(0, c.shield.currentHp - shieldDmg) },
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: reactor.x,
            toY: reactor.y,
            color: '#60A5FA',
            secondaryColor: '#DBEAFE',
          },
          820
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Shield Block ↺',
          headline: `Blocked ${hard} Damage!`,
          highlightValue: `-${dmg} HP`,
          detail: `Hardness ${hard} absorbed blow (${dmg} HP to self & shield).`,
          tone: 'buff',
        });
        pushLog({
          actorName: reactor.name,
          side: 'pc',
          action: 'Shield Block ↺',
          detail: `Hardness ${hard} absorbed damage (${dmg} HP to self & shield).`,
        });
      } else if (pr.type === 'champions_reaction') {
        // Each champion cause has its own reaction. Most give the ally resistance 2 + level.
        const cause = (reactor.championCause ?? 'justice').toLowerCase();
        const res = 2 + reactor.level;
        const protectedUnit = combatants.find((c) => c.id === targetId) ?? reactor;
        const foe = combatants.find((c) => c.id === pr.triggerActorId);
        let detail = '';
        let enfeebleFoe = false;
        if (cause.includes('redemption')) {
          // Glimpse of Redemption: the foe chooses — the ally is unharmed, or the ally gains resistance and the foe is Enfeebled 2 until the end of its turn.
          if (dmg - res > 0) {
            dmg = Math.max(0, dmg - res);
            enfeebleFoe = true;
            detail = `Glimpse of Redemption: ${foe?.name ?? 'the foe'} presses on — ${protectedUnit.name} resists ${res} and the foe is Enfeebled 2 until the end of its turn.`;
          } else {
            dmg = 0;
            detail = `Glimpse of Redemption: ${foe?.name ?? 'the foe'} relents — ${protectedUnit.name} takes no damage.`;
          }
        } else if (cause.includes('liberation')) {
          dmg = Math.max(0, dmg - res);
          detail = `Liberating Step: ${protectedUnit.name} resists ${res} damage and may Step as a free action (or attempt to Escape if grabbed, restrained or immobilized).`;
        } else if (cause.includes('justice') || cause === '') {
          dmg = Math.max(0, dmg - res);
          detail = `Retributive Strike: ${protectedUnit.name} resists ${res} damage.`;
        } else {
          dmg = Math.max(0, dmg - res);
          detail = `${reactor.championCause} reaction: ${protectedUnit.name} resists ${res} damage. Apply the rest of your cause's reaction by hand.`;
        }
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id
              ? { ...c, reactionAvailable: false }
              : c.id === pr.triggerActorId && enfeebleFoe
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Enfeebled',
                    value: 2,
                    durationRounds: 1,
                    expiresOnId: c.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: protectedUnit.x,
            toY: protectedUnit.y,
            color: '#F5C563',
            secondaryColor: '#FEF9C3',
          },
          840
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Champion’s Reaction ↺',
          headline: `Shielded ${protectedUnit.name}!`,
          highlightValue: `-${res} DMG`,
          detail,
          tone: 'buff',
        });
        pushLog({ actorName: reactor.name, side: 'pc', action: 'Champion’s Reaction ↺', detail });
        // Retributive Strike: Strike the foe if it's within reach.
        if ((cause.includes('justice') || cause === '') && foe && !foe.defeated) {
          const melee = reactor.weapons.find((w) => !w.isRanged&&weaponReady(reactor,w));
          if (melee && getPf2eDistanceFt3D(reactor.x, reactor.y, reactor.zFt, foe.x, foe.y, foe.zFt) <= melee.reachFt) {
            window.setTimeout(() => {
              executeStrike(reactor, foe, melee, { actionCost: 0, mapIncrement: 0, mapOverride: 0, labelOverride: 'Retributive Strike' });
            }, 0);
          }
        }
      }
    }

    const attacker = combatants.find((c) => c.id === pr.triggerActorId);
    if (pr.attackSummary) {
      pushLog({
        actorName: attacker?.name ?? 'Enemy',
        side: attacker?.side ?? 'enemy',
        action: 'Strike',
        detail: pr.attackSummary,
        degree: pr.degree,
      });
    }

    if(pr.type!=='shield_block'&&pr.type!=='magic_shield_block') packets=reduceDamagePackets(packets,Math.max(0,(pr.incomingDamage??0)-dmg));
    if (dmg > 0 || pr.persistentOnHit?.length) {
      playSfx(pr.isCrit ? 'crit' : 'hit');
      applyDamageToCombatant(targetId, dmg, pr.damageType ?? 'slashing', Boolean(pr.isCrit), attacker?.name ?? 'Enemy Strike', { packets, persistent:pr.persistentOnHit,attackerId:attacker?.id,physicalAttack:!!pr.attackSummary,criticalAttack:pr.criticalAttack===true });
    } else if (accept) {
      playSfx('shieldBlock');
    }
  };
  return { handleResolveReaction };
}
