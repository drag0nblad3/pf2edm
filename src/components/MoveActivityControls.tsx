import { useState } from 'react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import {
  activityFirearms, MANEUVERS, moveThenLeap,canUseActivityMovement, endManeuverTargets, moveActivityLeapRoutes, MOVE_ACTIVITIES, moveActivityRequest, moveActivityRoutes, moveActivityStrikes, ownsMoveActivity, planMoveActivity, graspable, swapPartners, rescuable, allyPushSquares,
  type MoveActivity, type MoveActivitySelection,
} from '../lib/rules/integration/moveActivities';
import { creatureDistanceFt } from '../lib/rules/combat/gridGeometry';

const select = 'w-full bg-black/30 text-xs';
/** One feat: the player picks the move, where it ends, and the attack that follows. */
function MoveActivityPanel({ row, context }: { row: MoveActivity; context: TacticalBoardViewContext }) {
  const [moveKind, setMoveKind] = useState(row.moves[0].kind), [routeKey, setRouteKey] = useState(''), [followKey, setFollowKey] = useState(''), [at, setAt] = useState(''), [ally, setAlly] = useState(''), [gun, setGun] = useState(''), [leapTo,setLeapTo]=useState(''), [pushTo, setPushTo] = useState(''), [secondKey, setSecondKey] = useState('');
  const { activeCombatant: a, selectedTarget: t, storedCombatants: state, boardStrikeGeometry, dispatchBoardTransaction, pilotSequence, canPay } = context;
  if (!a) return null;
  const g = boardStrikeGeometry();
  const all = moveActivityRoutes(state, a.id, moveKind, g, row);
  // Interpose: only squares beside someone to trade places with.
  const routes = !row.swaps ? all : all.filter((r) => { const [x, y] = r.path.at(-1)!.split(',').map(Number); return state.some((c) => c.id !== a.id && c.side === a.side && !c.defeated && creatureDistanceFt({ ...a, x, y }, c) <= 5); });
  const path = (moveKind === 'stay' ? routes[0] : routes.find((r) => r.path.join(' ') === routeKey))?.path;
  const stops = routes.find((r) => r.path.join(' ') === routeKey)?.stops;
  const guns = row.fires ? activityFirearms(a) : [], firearmId = guns.length === 1 ? guns[0].id : guns.find((w) => w.id === gun)?.id;
  const moved: MoveActivitySelection | undefined = path ? { actorId: a.id, actionId: row.id, move: moveKind, path: [...path], ...(stops ? { stops: [...stops] } : {}), ...(leapTo&&moveThenLeap(moveKind)?{leapTo}:{}), ...(firearmId ? { firearmId } : {}) } : undefined;
  const partners = moved && row.swaps ? swapPartners(state, moved, g) : moved && row.pushesAlly ? rescuable(state, moved, g) : [], partner = partners.length === 1 ? partners[0] : partners.find((c) => c.id === ally);
  const pushes = row.pushesAlly && path && partner ? allyPushSquares(state.map((c) => { const [x, y] = path.at(-1)!.split(',').map(Number); return c.id === a.id ? { ...c, x, y } : c; }), a.id, partner.id, g) : [];
  const base = moved && { ...moved, ...(partner ? { swapWithId: partner.id } : {}), ...(pushes.includes(pushTo) ? { pushTo } : {}) };
  const prey = base && row.then.kind === 'grapple-bite' ? graspable(state, base, g) : [], held = prey.find((c) => c.id === followKey);
  const strikes = base ? moveActivityStrikes(state, base, g) : [];
  const strike = strikes.find((s) => s.targetId + '|' + s.weaponId === followKey);
  const others = row.then.kind === 'strike' && row.then.twice === 'apart' && strike ? strikes.filter((s) => s.targetId !== strike.targetId) : [], second = others.find((s) => s.targetId + '|' + s.weaponId === secondKey);
  const maneuver = row.then.kind === 'maneuver' && t && at !== '' ? MANEUVERS.find((m) => m.actionId === followKey) : undefined;
  const endOptions=base&&row.then.kind==='tackle'?(row.then.maneuvers??['basic:grapple','basic:shove']).flatMap(actionId=>endManeuverTargets(state,base,g,actionId).map(t=>({actionId,targetId:t.id,label:actionId.replace('basic:','')+' '+t.name}))):[];
  const end=endOptions.find(s=>s.actionId+'|'+s.targetId===followKey);
  const selection = base && { ...base, ...(strike ? { strike: { targetId: strike.targetId, weaponId: strike.weaponId } } : {}), ...(second ? { second: { targetId: second.targetId, weaponId: second.weaponId } } : {}), ...(maneuver ? { at: Number(at), maneuver: { targetId: t!.id, actionId: maneuver.actionId } } : {}), ...(end?{at:base.path.length-1,maneuver:{targetId:end.targetId,actionId:end.actionId}}:{}), ...(held ? { at: base.path.length - 1, maneuver: { targetId: held.id, actionId: 'basic:grapple' } } : {}) };
  const plan = selection && planMoveActivity(state, selection, g);
  const ready = !!plan?.ok && canPay(a, row.cost);
  const pickRoute = (key: string) => { setRouteKey(key);setLeapTo(''); setFollowKey(''); setAt(''); setAlly(''); setPushTo(''); setSecondKey(''); };
  const run = () => {
    if (ready && selection && dispatchBoardTransaction(moveActivityRequest('board:move-activity:' + ++pilotSequence.current, selection), g)) pickRoute('');
  };
  return <div className="rounded border border-white/15 p-2 space-y-1">
    <div className="text-xs font-semibold">{row.name} · {row.cost} {row.cost === 1 ? 'action' : 'actions'}</div>
    <div className="text-[10px] text-[#9CA3AF]">{row.text}{plan && !plan.ok ? ' ' + plan.reason : ''}</div>
    {row.moves.length > 1 && <select aria-label={row.name + ' move'} className={select} value={moveKind} onChange={(e) => { setMoveKind(e.target.value as typeof moveKind); pickRoute(''); }}>
      {row.moves.filter(m=>canUseActivityMovement(a,m.kind,g.strike?.nowSeconds??g.nowSeconds)).map((m) => <option key={m.kind} value={m.kind}>{m.label}</option>)}</select>}
    {guns.length > 1 && <select aria-label={row.name + ' firearm'} className={select} value={gun} onChange={(e) => setGun(e.target.value)}>
      <option value="">Firearm to fire</option>
      {guns.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
    {moveKind !== 'stay' && <select aria-label={row.name + ' destination'} className={select} value={routeKey} onChange={(e) => pickRoute(e.target.value)}>
      <option value="">Move to</option>
      {routes.map((r) => <option key={r.path.join(' ')} value={r.path.join(' ')}>Square {r.path.at(-1)}{r.foes.length ? ' through ' + r.foes.map((f) => f.name).join(', ') : ''}</option>)}
    </select>}
    {moved&&moveThenLeap(moveKind)&&<select aria-label={row.name+(moveKind==='leap-swim'?' Swim destination':moveKind==='step-sneak'?' Sneak destination':' Leap landing')} className={select} value={leapTo} onChange={e=>{setLeapTo(e.target.value);setFollowKey('');}}>
      <option value="">{moveKind==='leap-swim'?'Do not Swim farther':moveKind==='step-sneak'?'Sneak to':'Leap to'}</option>
      {moveActivityLeapRoutes(state,moved,g).map(key=><option key={key} value={key}>Square {key}</option>)}
    </select>}
    {path&&row.then.kind==='tackle'&&<select aria-label={row.name+' follow-up'} className={select} value={followKey} onChange={e=>setFollowKey(e.target.value)}>
      <option value="">No maneuver</option>
      {endOptions.map(s=><option key={s.actionId+'|'+s.targetId} value={s.actionId+'|'+s.targetId}>{s.label}</option>)}
    </select>}
    {path && partners.length > 1 && <select aria-label={row.name + ' ally'} className={select} value={ally} onChange={(e) => { setAlly(e.target.value); setFollowKey(''); }}>
      <option value="">{row.pushesAlly ? 'Ally to help' : 'Trade places with'}</option>
      {partners.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
    {partner && pushes.length > 0 && <select aria-label={row.name + ' push'} className={select} value={pushTo} onChange={(e) => { setPushTo(e.target.value); setFollowKey(''); }}>
      <option value="">Leave {partner.name} where they are</option>
      {pushes.map((key) => <option key={key} value={key}>Push {partner.name} to square {key}</option>)}</select>}
    {path && row.then.kind === 'grapple-bite' && <select aria-label={row.name + ' Grapple'} className={select} value={followKey} onChange={(e) => setFollowKey(e.target.value)}>
      <option value="">No Grapple</option>
      {prey.map((c) => <option key={c.id} value={c.id}>Grapple {c.name}</option>)}</select>}
    {path && row.then.kind === 'strike' && <select aria-label={row.name + ' Strike'} className={select} value={followKey} onChange={(e) => setFollowKey(e.target.value)}>
      <option value="">No Strike</option>
      {strikes.map((s) => <option key={s.targetId + '|' + s.weaponId} value={s.targetId + '|' + s.weaponId}>{s.label}</option>)}
    </select>}
    {others.length > 0 && <select aria-label={row.name + ' second Strike'} className={select} value={secondKey} onChange={(e) => setSecondKey(e.target.value)}>
      <option value="">No second Strike</option>
      {others.map((s) => <option key={s.targetId + '|' + s.weaponId} value={s.targetId + '|' + s.weaponId}>{s.label}</option>)}</select>}
    {path && row.then.kind === 'maneuver' && <>
      <select aria-label={row.name + ' attack'} className={select} value={followKey} onChange={(e) => setFollowKey(e.target.value)}>
        <option value="">No attack</option>
        {t && MANEUVERS.filter((m) => m.actionId === 'basic:trip' || !(row.then.kind === 'maneuver' && row.then.prank)).map((m) => <option key={m.actionId} value={m.actionId}>{m.label} {t.name}</option>)}
      </select>
      {followKey && <select aria-label={row.name + ' attack from'} className={select} value={at} onChange={(e) => setAt(e.target.value)}>
        <option value="">Attack from</option>
        {path.map((key, n) => <option key={key} value={n}>Square {key}</option>)}
      </select>}
    </>}
    <button type="button" disabled={!ready || (!!followKey && !strike && !maneuver && !held && !end)} className="min-h-[44px] px-2 rounded border border-white/20 text-xs disabled:opacity-40" onClick={run}>{row.name}</button>
  </div>;
}
export function MoveActivityControls({ context }: { context: TacticalBoardViewContext }) {
  const a = context.activeCombatant;
  if (!a || a.side !== 'pc') return null;
  return <>{MOVE_ACTIVITIES.filter((row) => ownsMoveActivity(a, row)).map((row) => <MoveActivityPanel key={row.id + a.id} row={row} context={context} />)}</>;
}
