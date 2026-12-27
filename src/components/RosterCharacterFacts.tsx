import {companionHp} from '../lib/campaigns/companionVitality';
import { familiarOwnerStatistics } from '../lib/characterCompanionStats';
import React, { useState } from 'react';
import { lookupEquipment } from '../lib/equipmentCompendium';
import type { CharacterSheet, CompanionProfile } from '../types/pf2e';
import type { ActorSheetDetails } from '../types/pf2e/characters';
import { characterAncestryResistances } from '../lib/ancestryHeritageRules';
import { getReviewedClassWeaponTraining } from '../lib/pf2eClassProgression';
import { formatMod, profRankLabel } from '../lib/pf2eRules';
import { SHEET_ATTRIBUTES, sheetRankText, sheetListText, sheetQuantityText, publishedHeritageSheetFacts, equipmentSaveProjection } from '../lib/characterSheetPresentation';

/** One recorded value. Values the sheet never recorded take no space, and never pass for a zero. */
function Fact({label, value}: {label: string; value: React.ReactNode}) {
  if (value === undefined || value === null || value === 'Not recorded') return null;
  return <div className="rounded bg-[#11141B] border border-white/5 px-2 py-1.5 min-w-0">
    <div className="text-[10px] leading-tight text-[#9CA3AF] first-letter:uppercase">{label}</div>
    <div className="text-xs font-semibold text-[#F3F4F6] break-words">{value}</div>
  </div>;
}

export function RosterCharacterFacts({character: pc}: {character: CharacterSheet}) {
  return <section className="space-y-2">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">Attributes & character details</h3>
    <div className="grid grid-cols-6 gap-1 text-center">
      {SHEET_ATTRIBUTES.map(([key,label]) => <Fact key={key} label={label.slice(0,3)} value={typeof pc.attributes?.[key] === 'number' ? formatMod(pc.attributes[key]) : undefined} />)}
    </div>
    <div className="grid grid-cols-3 gap-1">
      <Fact label="Key attribute" value={SHEET_ATTRIBUTES.find(([key]) => key === pc.keyAbility)?.[1]}/>
      <Fact label="Class DC" value={pc.classDC}/>
      <Fact label="Size" value={pc.size}/>
      <Fact label="Temporary HP" value={pc.tempHp}/>
      <Fact label="Hero points" value={pc.heroPoints}/>
      <Fact label="Sanctification" value={pc.sanctification}/>
      <Fact label="Exploration" value={pc.explorationActivity}/>
      <Fact label="Ancestry traits" value={sheetListText(pc.ancestryTraits, s => s)}/>
    </div>
    <Fact label="Languages" value={sheetListText(pc.languages, s => s)}/>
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
    <Fact label="Persistent conditions" value={sheetListText(pc.persistentConditions, c => c.name + (c.value === undefined ? '' : ' ' + c.value))}/>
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
    </div> : <p className="text-[#9CA3AF]">{pc.lores === undefined ? 'Not recorded' : 'None'}</p>}
  </div>;
}

export function RosterInventoryFacts({character: pc}: {character: CharacterSheet}) {
  return <section className="space-y-2 text-xs">
    <h3 className="font-semibold text-[#E5B85C]">Personal currency{(['pp','gp','sp','cp'] as const).every(coin => pc.sheetDetails?.currency?.[coin] === undefined) && <span className="font-sans font-normal text-[#9CA3AF]"> · not recorded</span>}</h3>
    <div className="grid grid-cols-4 gap-1.5">
      {(['pp','gp','sp','cp'] as const).map(coin => <Fact key={coin} label={coin.toUpperCase()} value={sheetQuantityText(pc.sheetDetails?.currency?.[coin])}/>)}
    </div>
    {pc.shield && <Fact label="Shield durability" value={pc.shield.name + ' · HP ' + pc.shield.currentHp + '/' + pc.shield.maxHp + ' · Hardness ' + pc.shield.hardness}/>}
    {(pc.armorPotency !== undefined || pc.armorResilient !== undefined) && <div className="grid grid-cols-2 gap-1.5"><Fact label="Armor potency tier" value={pc.armorPotency}/><Fact label="Armor resilient tier" value={pc.armorResilient}/></div>}
    <Fact label="Known formulas" value={[...new Set([...(pc.formulaBook ?? []), ...[...Object.values(pc.grantedFormulas ?? {}).flat(), ...(pc.knownFormulas ?? [])].map(id => lookupEquipment(id)?.n ?? id)])].join(', ') || 'None yet'}/>
  </section>;
}

/** The same read-only sections can be reused by PC and companion inspectors. */
export function ActorSheetFields({details, landSpeed, vision, character}: {
  details?: ActorSheetDetails; landSpeed: number; vision: string; character?: CharacterSheet;
}) {
  // Phones start with these closed; the summary says what is inside.
  const [roomy] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const prof = details?.proficiencies;
  const publishedHeritage = character ? publishedHeritageSheetFacts(character) : undefined;
  const classTraining = character?.source === 'builder' ? getReviewedClassWeaponTraining(character.className, character.level, character.fighterWeaponGroup, character.subclass) : undefined;
  const defense = (row: {type:string;value:number;exceptions?:string}) => row.type + ' ' + row.value + (row.exceptions ? ' (' + row.exceptions + ')' : '');
  const statSelectors = ['ac','perception','fortitude','reflex','will', ...(character ? ['class-dc', ...Object.keys(character.skills ?? {})] : [])];
  const otherStats = (details?.statistics ?? []).map(s => s.selector).filter(s => !statSelectors.includes(s));
  return <div className="sheet-facts space-y-2 text-xs">
    <p className="text-[#9CA3AF]">For reference only: these don't grant rules or alter combat. Values this sheet never recorded are left out.</p>
    <details open={roomy} className="rounded border border-white/10 p-2 space-y-2">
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
      {classTraining && <>
        <h4 className="text-[#9CA3AF]">Class weapon training (baseline)</h4>
        <p className="text-[#9CA3AF]">Reviewed class progression only; does not include weapon familiarity, deity, archetype or item grants.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {classTraining.baseline.map(row => <Fact key={row.category} label={row.category} value={sheetRankText(row.rank)}/>)}
        </div>
        {classTraining.group && <Fact label={classTraining.group + ' group mastery'} value={sheetListText(classTraining.mastery, row => row.category + ': ' + sheetRankText(row.rank))}/>}
      </>}
    </details>
    <details open={roomy} className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Defenses & senses</summary>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <Fact label="Resistances" value={sheetListText(details?.resistances, defense)}/>
        {character && <Fact label="Ancestry / heritage resistances" value={sheetListText(characterAncestryResistances(character), defense)}/>}
        <Fact label="Weaknesses" value={sheetListText(details?.weaknesses, defense)}/>
        <Fact label="Immunities" value={sheetListText(details?.immunities, s => s)}/>
        <Fact label="Vision" value={vision}/>
        {(['precise','imprecise','vague'] as const).map(acuity => <Fact key={acuity} label={acuity + ' additional senses'} value={details?.senses === undefined ? 'Not recorded' : sheetListText(details.senses.filter(s => s.acuity === acuity), s => s.type + (s.rangeFt === undefined ? '' : ' (' + s.rangeFt + ' ft)'))}/>)}
        <Fact label="Senses with unspecified acuity" value={details?.senses === undefined ? 'Not recorded' : sheetListText(details.senses.filter(s => s.acuity === undefined), s => s.type + (s.rangeFt === undefined ? '' : ' (' + s.rangeFt + ' ft)'))}/>
      </div>
    </details>
    {publishedHeritage && <details open={roomy} className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Published heritage grants (reference only)</summary>
      <p className="text-[#9CA3AF]">Unconditional source facts, not proof of active rules. Conditional grants and other sources may add or change these values.</p>
      {publishedHeritage.senses.length > 0 && <Fact label="Additional senses" value={sheetListText(publishedHeritage.senses, s => s.acuity + ' ' + s.type + ' (' + s.rangeFt + ' ft)')}/>}
      {publishedHeritage.speeds.length > 0 && <Fact label="Base alternate speeds" value={sheetListText(publishedHeritage.speeds, s => s.mode + ' ' + s.feet + ' ft')}/>}
      {publishedHeritage.weaknesses.length > 0 && <Fact label="Base weaknesses" value={sheetListText(publishedHeritage.weaknesses, defense)}/>}
    </details>}
    <details open={roomy} className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Movement speeds</summary>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <Fact label="Land" value={sheetQuantityText(landSpeed,' ft')}/>
        {(['climb','swim','fly','burrow'] as const).map(mode => <Fact key={mode} label={mode} value={sheetQuantityText(details?.alternateSpeeds?.[mode],' ft')}/>)}
      </div>
    </details>
    <details className="rounded border border-white/10 p-2 space-y-2">
      <summary className="font-semibold text-[#E5B85C] cursor-pointer">Recorded statistics & modifier breakdown</summary>
      <p className="text-[#9CA3AF]">Recorded snapshots are informational and may be stale. Current encounter defenses and checks are available in the combat inspector.</p>
      {[...statSelectors,...new Set(otherStats)].map(selector => {
        const row = details?.statistics?.find(s => s.selector === selector);
        return <div key={selector} className="grid grid-cols-2 gap-1.5 border-b border-white/5 pb-1">
          <Fact label={selector + ' recorded total'} value={row?.total === undefined ? undefined : ['ac', 'class-dc', 'perception-dc', 'spell-dc'].includes(selector.toLowerCase()) ? row.total : formatMod(row.total)}/>
          <Fact label="Modifier sources" value={sheetListText(row?.modifiers, m => m.label + ' ' + formatMod(m.value) + (m.type ? ' ' + m.type : '') + (m.applied === false ? ' (not applied)' : m.applied === undefined ? ' (application not recorded)' : ''))}/>
        </div>;
      })}
    </details>
  </div>;
}

export function CompanionSheetFields({companion: comp, owner}: {companion: CompanionProfile; owner?: CharacterSheet}) {
  const familiar=comp.kind==='familiar'&&owner?familiarOwnerStatistics(comp,owner):undefined;
  const stats=familiar??comp;
  return <details className="rounded border border-white/10 p-2 space-y-2">
    <summary className="cursor-pointer font-semibold text-[#E5B85C]">Companion statistics</summary>
    {familiar && <p className="text-[#9CA3AF]">Owner-linked base checks and defenses, as used at encounter initialization.</p>}
    {comp.kind==='eidolon'&&owner && <p className="text-[#9CA3AF]">Shared HP: {owner.currentHp}/{owner.maxHp} (owner roster). Other statistics are stored values.</p>}
    {comp.kind!=='eidolon' && <p className="text-[#9CA3AF]">Recorded HP: {companionHp(comp)}/{comp.maxHp} (roster; active expedition may differ).</p>}
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      <Fact label="Maximum HP" value={sheetQuantityText(comp.kind==='eidolon'&&owner?owner.maxHp:comp.maxHp)}/>
      <Fact label={familiar?"AC (owner-linked)":"AC (stored)"} value={sheetQuantityText(stats.ac)}/>
      <Fact label="Size" value={comp.size}/>
      <Fact label="Perception" value={formatMod(stats.perception)}/>
      {(['fortitude','reflex','will'] as const).map(save => <Fact key={save} label={save} value={formatMod(stats.saves[save])}/>)}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
      {Object.entries(stats.skills ?? {}).map(([skill, modifier]) => <Fact key={skill} label={skill} value={modifier === undefined ? undefined : formatMod(modifier)}/>)}
    </div>
    {familiar && <Fact label="Traits" value={familiar.traits.join(', ')}/>}
    {familiar?.immunities && <Fact label="Immunities" value={familiar.immunities.join(', ')}/>}
    {familiar?.voidHealing && <Fact label="Healing" value="Void"/>}
    {familiar?.damageAvoidance && <Fact label="Damage Avoidance" value={familiar.damageAvoidance}/>}
    {familiar && Object.entries(familiar.senseRanges).map(([sense,ft]) =>
      ft !== undefined && <Fact key={sense} label={sense} value={`${ft} ft`}/>
    )}
    {familiar?.familiarFireLight && <Fact label="Fire light" value="20 ft bright, 40 ft dim"/>}
    {familiar?.familiarEarthResistance && <Fact label="Physical resistance except adamantine" value={familiar.familiarEarthResistance}/>}
    {familiar?.familiarMetalResistance && <Fact label="Physical resistance to metal weapons" value={familiar.familiarMetalResistance}/>}
    {familiar?.resistances?.map(r => <Fact key={r.type} label={`Resistance to ${r.type}`} value={r.value}/>)}
    {familiar && Object.entries(familiar.alternateSpeeds).map(([mode,ft]) =>
      ft !== undefined && <Fact key={mode} label={mode === 'climb' ? 'Climb' : mode === 'fly' ? 'Fly' : 'Swim'} value={`${ft} ft`}/>
    )}
    <ActorSheetFields details={comp.sheetDetails} landSpeed={comp.speedFt} vision={comp.vision}/>
  </details>;
}

export function RosterVitalStrip({character: selected}: {character: CharacterSheet}) {
  const projected=equipmentSaveProjection(selected);
  return <>
    {/* Stored statistics, not context-sensitive encounter totals. */}
    <div className="grid grid-cols-6 gap-1 md:gap-2 text-center" title="Stored statistics: situational modifiers and encounter effects may change these.">
      {[
        { label: 'HP', value: `${selected.currentHp}/${selected.maxHp}` },
        { label: 'AC', value: `${selected.ac}` },
        { label: 'Perc', value: formatMod(selected.perception) },
        { label: 'Fort', value: formatMod(selected.saves.fortitude) },
        { label: 'Ref', value: formatMod(selected.saves.reflex) },
        { label: 'Will', value: formatMod(selected.saves.will) },
      ].map((stat) => (
        <div key={stat.label} className="rounded-lg bg-[#11141B] border border-white/10 py-1.5 px-0.5">
          <div className="text-[10px] text-[#9CA3AF]">{stat.label}</div>
          <div className="text-sm md:text-base font-bold text-[#F3F4F6] tabular-nums">
            {stat.value}
          </div>
        </div>
      ))}
    </div>
    {projected?.some(row=>row.trace.length||row.issues.length) && <details className="rounded border border-white/10 p-2 text-xs space-y-2">
      <summary className="cursor-pointer font-semibold text-[#E5B85C]">Equipment-adjusted saves</summary>
      <p className="text-[#9CA3AF]">Reviewed unconditional equipment effects only. Conditional effects and encounter modifiers are resolved during play.</p>
      {projected.map(row=><div key={row.save} className="space-y-1">
        <div className="font-semibold capitalize">{row.save}: {formatMod(row.total)} <span className="font-normal text-[#9CA3AF]">(stored {formatMod(row.stored)})</span></div>
        <div className="text-[#9CA3AF]">Stored total less included resilient: {formatMod(row.stored-row.includedResilient)}</div>
        {row.trace.map((entry,index)=><div key={index} className="text-[#9CA3AF]">{entry.modifier.source==='armor:resilient'?'Resilient rune':entry.modifier.source} · {formatMod(entry.modifier.value)} {entry.modifier.type} · {entry.applied?'applied':'not stacked'}</div>)}
        {row.issues.map((issue,index)=><p key={index} className="text-amber-300">{issue.message}</p>)}
      </div>)}
    </details>}

  </>;
}
