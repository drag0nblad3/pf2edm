import React from 'react';
import type { CharacterSheet, CompanionProfile } from '../types/pf2e';
import type { ActorSheetDetails } from '../types/pf2e/characters';
import { formatMod, profRankLabel } from '../lib/pf2eRules';
import { SHEET_ATTRIBUTES, recordedInventory, sheetRankText, sheetListText, sheetQuantityText } from '../lib/characterSheetPresentation';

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
    <ActorSheetFields details={pc.sheetDetails} landSpeed={pc.speedFt} vision={pc.vision} character={pc}/>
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
    <h3 className="font-semibold text-[#E5B85C]">Personal currency</h3>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      {(['pp','gp','sp','cp'] as const).map(coin => <Fact key={coin} label={coin.toUpperCase()} value={sheetQuantityText(pc.sheetDetails?.currency?.[coin])}/>)}
    </div>
    <h3 className="font-semibold text-[#E5B85C]">Bulk & carrying capacity</h3>
    <div className="grid grid-cols-3 gap-1.5">
      <Fact label="Carried Bulk" value={sheetQuantityText(pc.sheetDetails?.bulk?.carried)}/>
      <Fact label="Encumbered threshold" value={sheetQuantityText(pc.sheetDetails?.bulk?.encumberedAt)}/>
      <Fact label="Maximum Bulk" value={sheetQuantityText(pc.sheetDetails?.bulk?.maximum)}/>
    </div>
    <h3 className="font-semibold text-[#E5B85C]">Equipped item state</h3>
    {pc.sheetDetails?.equippedItems === undefined ? <Fact label="Held / worn / stowed / invested" value="Not recorded"/> :
      pc.sheetDetails.equippedItems.length === 0 ? <p>None recorded in the explicit item-state list.</p> :
      <div className="space-y-1">{pc.sheetDetails.equippedItems.map(item => <Fact key={item.itemId} label={item.name} value={item.state + (item.hands === undefined ? '' : ' · ' + item.hands + ' hands') + ' · Investment: ' + (item.invested === undefined ? 'Not recorded' : item.invested ? 'Yes' : 'No')}/>)}</div>}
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

/** The same read-only sections can be reused by PC and companion inspectors. */
export function ActorSheetFields({details, landSpeed, vision, character}: {
  details?: ActorSheetDetails; landSpeed: number; vision: string; character?: CharacterSheet;
}) {
  const prof = details?.proficiencies;
  const defense = (row: {type:string;value:number;exceptions?:string}) => row.type + ' ' + row.value + (row.exceptions ? ' (' + row.exceptions + ')' : '');
  const statSelectors = ['ac','perception','fortitude','reflex','will', ...(character ? ['class-dc', ...Object.keys(character.skills ?? {})] : [])];
  const otherStats = (details?.statistics ?? []).map(s => s.selector).filter(s => !statSelectors.includes(s));
  return <div className="space-y-3 text-xs">
    <p className="text-[#9CA3AF]">Not recorded means the value has not been populated. These sections are informational and do not grant rules or alter combat.</p>
    <details open className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Proficiencies</summary>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <Fact label="Perception" value={sheetRankText(prof?.perception)}/>
        {character && <Fact label="Class DC" value={sheetRankText(prof?.classDC)}/>}
        {(['fortitude','reflex','will'] as const).map(save => <Fact key={save} label={save} value={sheetRankText(prof?.saves?.[save])}/>)}
      </div>
      <h4 className="text-[#9CA3AF]">Armor</h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(['unarmored','light','medium','heavy'] as const).map(armor => <Fact key={armor} label={armor} value={sheetRankText(prof?.armor?.[armor])}/>)}
      </div>
      <h4 className="text-[#9CA3AF]">Weapons</h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(['unarmed','simple','martial','advanced'] as const).map(weapon => <Fact key={weapon} label={weapon} value={sheetRankText(prof?.weapons?.[weapon])}/>)}
      </div>
      <Fact label="Specialized weapon proficiencies" value={sheetListText(prof?.specializedWeapons, w => w.name + ': ' + sheetRankText(w.rank))}/>
    </details>
    <details open className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Defenses & senses</summary>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <Fact label="Resistances" value={sheetListText(details?.resistances, defense)}/>
        <Fact label="Weaknesses" value={sheetListText(details?.weaknesses, defense)}/>
        <Fact label="Immunities" value={sheetListText(details?.immunities, s => s)}/>
        <Fact label="Vision" value={vision}/>
        {(['precise','imprecise','vague'] as const).map(acuity => <Fact key={acuity} label={acuity + ' additional senses'} value={details?.senses === undefined ? 'Not recorded' : sheetListText(details.senses.filter(s => s.acuity === acuity), s => s.type + (s.rangeFt === undefined ? '' : ' (' + s.rangeFt + ' ft)'))}/>)}
        <Fact label="Senses with unspecified acuity" value={details?.senses === undefined ? 'Not recorded' : sheetListText(details.senses.filter(s => s.acuity === undefined), s => s.type + (s.rangeFt === undefined ? '' : ' (' + s.rangeFt + ' ft)'))}/>
      </div>
    </details>
    <details open className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Movement speeds</summary>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <Fact label="Land" value={sheetQuantityText(landSpeed,' ft')}/>
        {(['climb','swim','fly','burrow'] as const).map(mode => <Fact key={mode} label={mode} value={sheetQuantityText(details?.alternateSpeeds?.[mode],' ft')}/>)}
      </div>
    </details>
    <details className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Live statistics & modifier breakdown</summary>
      <p className="text-[#9CA3AF]">Awaiting authoritative rule-engine projection; stored totals are shown elsewhere on the sheet.</p>
      {[...statSelectors,...new Set(otherStats)].map(selector => {
        const row = details?.statistics?.find(s => s.selector === selector);
        return <div key={selector} className="grid grid-cols-2 gap-1.5 border-b border-white/5 pb-1">
          <Fact label={selector + ' live total'} value={row?.total === undefined ? undefined : selector === 'ac' || selector === 'class-dc' ? row.total : formatMod(row.total)}/>
          <Fact label="Modifier sources" value={sheetListText(row?.modifiers, m => m.label + ' ' + formatMod(m.value) + (m.type ? ' ' + m.type : '') + (m.applied === false ? ' (not applied)' : m.applied === undefined ? ' (application not recorded)' : ''))}/>
        </div>;
      })}
    </details>
  </div>;
}

export function CompanionSheetFields({companion: comp}: {companion: CompanionProfile}) {
  return <details className="rounded border border-white/10 p-2 space-y-2">
    <summary className="cursor-pointer font-semibold text-[#E5B85C]">Companion statistics</summary>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      <Fact label="Perception" value={formatMod(comp.perception)}/>
      {(['fortitude','reflex','will'] as const).map(save => <Fact key={save} label={save} value={formatMod(comp.saves[save])}/>)}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
      {Object.entries(comp.skills ?? {}).map(([skill, modifier]) => <Fact key={skill} label={skill} value={modifier === undefined ? undefined : formatMod(modifier)}/>)}
    </div>
    <ActorSheetFields details={comp.sheetDetails} landSpeed={comp.speedFt} vision={comp.vision}/>
  </details>;
}

export function RosterVitalStrip({character: selected}: {character: CharacterSheet}) {
  return <>
    {/* Stored statistics, not context-sensitive encounter totals. */}
    <p className="text-[11px] text-[#9CA3AF]">Stored statistics · situational modifiers and active encounter effects may change these values.</p>
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
      {[
        { label: 'HP', value: `${selected.currentHp}/${selected.maxHp}` },
        { label: 'AC', value: `${selected.ac}` },
        { label: 'Perception', value: formatMod(selected.perception) },
        { label: 'Fort', value: formatMod(selected.saves.fortitude) },
        { label: 'Ref', value: formatMod(selected.saves.reflex) },
        { label: 'Will', value: formatMod(selected.saves.will) },
      ].map((stat) => (
        <div key={stat.label} className="rounded-lg bg-[#11141B] border border-white/10 py-2 px-1">
          <div className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">{stat.label}</div>
          <div className="text-sm md:text-base font-bold text-[#F3F4F6] tabular-nums mt-0.5">
            {stat.value}
          </div>
        </div>
      ))}
    </div>

  </>;
}
