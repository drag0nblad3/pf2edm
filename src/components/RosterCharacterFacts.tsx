import React from 'react';
import type { CharacterSheet } from '../types/pf2e';
import { formatMod, profRankLabel } from '../lib/pf2eRules';
import { SHEET_ATTRIBUTES, recordedInventory } from '../lib/characterSheetPresentation';

function Fact({label, value}: {label: string; value: React.ReactNode}) {
  return <div className="rounded bg-[#11141B] border border-white/5 p-2 min-w-0">
    <div className="text-[10px] uppercase text-[#9CA3AF]">{label}</div>
    <div className="text-xs font-semibold text-[#F3F4F6] break-words">{value ?? 'Not recorded'}</div>
  </div>;
}

export function RosterCharacterFacts({character: pc}: {character: CharacterSheet}) {
  return <section className="space-y-2">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">Attributes & character details</h3>
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
      {SHEET_ATTRIBUTES.map(([key,label]) => <Fact key={key} label={label} value={typeof pc.attributes?.[key] === 'number' ? formatMod(pc.attributes[key]) : undefined} />)}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
      <Fact label="Key attribute" value={SHEET_ATTRIBUTES.find(([key]) => key === pc.keyAbility)?.[1]}/>
      <Fact label="Class DC (stored)" value={pc.classDC}/>
      <Fact label="Size" value={pc.size}/>
      <Fact label="Temporary HP" value={pc.tempHp}/>
      <Fact label="Hero points" value={pc.heroPoints}/>
      <Fact label="Sanctification" value={pc.sanctification}/>
      <Fact label="Exploration activity" value={pc.explorationActivity}/>
      <Fact label="Languages" value={pc.languages?.join(', ') || 'None recorded'}/>
      <Fact label="Ancestry traits" value={pc.ancestryTraits?.join(', ') || 'None recorded'}/>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
      {pc.fighterWeaponGroup && <Fact label="Weapon mastery group" value={pc.fighterWeaponGroup}/>}
      {pc.rangerEdge && <Fact label="Hunter’s edge" value={pc.rangerEdge}/>}
      {pc.rangerFavoredTerrain && <Fact label="Favored terrain" value={pc.rangerFavoredTerrain}/>}
      {pc.wizardThesis && <Fact label="Wizard thesis" value={pc.wizardThesis}/>}
      {pc.championBlessing && <Fact label="Champion blessing" value={pc.championBlessing.kind}/>}
      {pc.thaumaturgeImplementWeaponId && <Fact label="Weapon implement" value={pc.weapons.find(w => w.id === pc.thaumaturgeImplementWeaponId)?.name ?? "Recorded weapon not found"}/>}
      {pc.focusPointsMax > 0 && <Fact label="Focus points" value={`${pc.focusPointsCurrent}/${pc.focusPointsMax}`}/>}
      {pc.daily?.vials && <Fact label="Versatile vials" value={`${pc.daily.vials.current}/${pc.daily.vials.max}`}/>}
      {pc.daily?.staff && <Fact label="Prepared staff" value={`${pc.daily.staff.name} · ${pc.daily.staff.charges}/${pc.daily.staff.maxCharges} charges`}/>}
      {pc.daily?.folio && <Fact label="Tactics folio" value={pc.daily.folio.join(", ") || "None recorded"}/>}
      {pc.daily?.preparedTactics && <Fact label="Prepared tactics" value={pc.daily.preparedTactics.join(", ") || "None prepared"}/>}
    </div>
    <Fact label="Persistent conditions" value={pc.persistentConditions?.map(c => c.name + (c.value === undefined ? '' : ' ' + c.value)).join(', ') || 'None recorded'}/>
    <p className="text-[11px] text-[#9CA3AF]">These are stored character facts. Temporary encounter conditions, contextual defenses and situational bonuses are shown in combat.</p>
  </section>;
}

export function RosterLores({character: pc}: {character: CharacterSheet}) {
  return <div className="col-span-full space-y-1">
    <h4 className="text-[11px] font-semibold uppercase text-[#9CA3AF]">Named Lore skills</h4>
    {pc.lores?.length ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      {pc.lores.map((lore, index) => <div key={index} className="flex items-center justify-between gap-2 rounded bg-[#11141B] border border-white/5 px-2.5 py-1.5">
        <span>{lore.name}</span><span className="font-mono text-[#E5B85C]">{formatMod(lore.modifier)} <span className="text-[#9CA3AF]">{profRankLabel(lore.profRank)}</span></span>
      </div>)}
    </div> : <p className="text-[#9CA3AF]">No Lore skills recorded.</p>}
  </div>;
}

export function RosterInventory({character: pc}: {character: CharacterSheet}) {
  const inventory = recordedInventory(pc);
  return <section className="space-y-3 text-xs">
    <p className="text-[#9CA3AF]">Recorded character equipment, not party loot. Inventory names do not establish that an item is held, worn or invested. Strike options are listed under Combat &amp; Skills.</p>
    <h3 className="font-semibold text-[#E5B85C]">Equipment records</h3>
    {inventory.equipment.length ? <ul className="space-y-1">{inventory.equipment.map((item, i) => <li key={i} className="rounded bg-[#11141B] border border-white/5 p-2">{item}</li>)}</ul> : <p className="text-[#9CA3AF]">No equipment records.</p>}
    {inventory.shield && <Fact label="Recorded shield" value={inventory.shield.name + ' · HP ' + inventory.shield.currentHp + '/' + inventory.shield.maxHp + ' · Hardness ' + inventory.shield.hardness}/>}
    {(pc.armorPotency !== undefined || pc.armorResilient !== undefined) && <div className="grid grid-cols-2 gap-1.5"><Fact label="Armor potency tier" value={pc.armorPotency}/><Fact label="Armor resilient tier" value={pc.armorResilient}/></div>}
    <h3 className="font-semibold text-[#E5B85C]">Consumable records</h3>
    {inventory.consumables.length ? <div className="space-y-1">{inventory.consumables.map(item => <div key={item.id} className="flex justify-between gap-2 rounded bg-[#11141B] border border-white/5 p-2">
      <span>{item.name} · {item.category}</span><span>Recorded quantity {item.quantity} · Used this session {item.usedThisSession}</span>
    </div>)}</div> : <p className="text-[#9CA3AF]">No consumables recorded.</p>}
    {inventory.formulaBook !== undefined && <Fact label="Formula book" value={inventory.formulaBook.join(', ') || 'No formulas recorded'}/>}
  </section>;
}
