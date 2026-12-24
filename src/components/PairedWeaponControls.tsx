import { useState } from 'react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import type { Combatant, WeaponAttack } from '../types/pf2e';
import { ownedArchetypeGrant } from '../lib/rules/imports/archetypeGrants';
import { hasActionGrant } from '../lib/rules/imports/actionGrants';
import { pairedDoubleSliceHands, pairedMeleeHands, pairedShotHands } from '../lib/rules/integration/pairedHandOwnership';
import { pairedActivityRequest, previewBasicAction, rechargingFlurryRequest } from '../lib/rules/integration/basicCombatActions';

type Row = {
  activity: 'double-slice' | 'paired-shots' | 'recharging-flurry'; title: string; help: string;
  owns: (a: Combatant) => boolean; hands: (a: Combatant, first: WeaponAttack, second: WeaponAttack) => boolean; secondTarget?: true;
};
const ROWS: readonly Row[] = [
  { activity: 'double-slice', title: 'Dual Thrower · Double Slice', help: 'Choose Strike order. Only supported held ranged profiles appear.',
    owns: (a) => !!ownedArchetypeGrant(a, 'dualThrower'), hands: (a, x, y) => (x.isRanged || y.isRanged) && pairedDoubleSliceHands(a, x, y) },
  { activity: 'paired-shots', title: 'Paired Shots', help: 'One shot from each hand at the same target. Damage is combined.',
    owns: (a) => hasActionGrant(a, 'activity:paired-shots'), hands: pairedShotHands },
  { activity: 'recharging-flurry', title: 'Recharging Flurry', help: 'One Strike with each weapon, then your Spellstrike is ready again.', secondTarget: true,
    owns: (a) => hasActionGrant(a, 'activity:recharging-flurry'), hands: pairedMeleeHands },
];
/** Two-weapon activities where the player picks the order of the Strikes. */
export function PairedWeaponControls({ context }: { context: TacticalBoardViewContext }) {
  const { activeCombatant: a, selectedTarget: t, boardStrikeGeometry, combatantSnapshot, dispatchBoardTransaction, pilotSequence } = context;
  const [other, setOther] = useState('');
  if (!a) return null;
  const geometry = boardStrikeGeometry(), foes = context.storedCombatants.filter((c) => c.side === 'enemy' && !c.defeated && c.id !== t?.id);
  return <>{ROWS.filter((row) => row.owns(a)).map((row) => {
    const pairs = a.weapons.flatMap((first) => a.weapons.filter((second) => row.hands(a, first, second)).map((second) => [first, second] as const));
    if (!pairs.length) return null;
    const request = (id: string, ids: string[]) => row.activity === 'recharging-flurry'
      ? rechargingFlurryRequest(id, a.id, [t!.id, ...(foes.some((c) => c.id === other) ? [other] : [])], ids) : pairedActivityRequest(id, row.activity, a.id, t!.id, ids);
    return <div key={row.activity} className="rounded border border-white/15 p-2 space-y-1">
      <div className="text-xs font-semibold">{row.title} · 2 actions</div>
      <div className="text-[10px] text-[#9CA3AF]">{t ? row.help : 'Select a target. ' + row.help}</div>
      {row.secondTarget && <select aria-label={row.title + ' second target'} className="w-full rounded border border-white/20 bg-black/40 px-2 py-1 text-xs" value={other} onChange={(e) => setOther(e.target.value)}>
        <option value="">Second Strike at the same target</option>
        {foes.map((c) => <option key={c.id} value={c.id}>Second Strike at {c.name}</option>)}</select>}
      {pairs.map((pair) => {
        const ids = pair.map((w) => w.id), key = JSON.stringify(ids), preview = t && previewBasicAction(combatantSnapshot, request('preview:' + row.activity + key, ids), geometry);
        const allowed = !!preview && preview.route === 'resolver' && preview.result.allowed;
        return <button key={key} type="button" disabled={!allowed} className="block w-full min-h-[44px] rounded border border-white/20 px-2 text-xs disabled:opacity-40"
          onClick={() => { if (allowed) dispatchBoardTransaction(request('board:' + row.activity + ':' + (++pilotSequence.current), ids), boardStrikeGeometry()); }}>{pair[0].name} → {pair[1].name}</button>;
      })}
    </div>;
  })}</>;
}
