import {ARMOR_HOST,temporaryTalismanChoices,temporaryTalismanCount,temporaryTalismanHosts,temporaryTalismans} from '../lib/rules/integration/talismanAffix';
import {lookupEquipment} from '../lib/equipmentCompendium';
import {esotericaScrollChoices,esotericaScrollRanks} from '../lib/rules/spellcasting/scrollCasting';
import {supportMark} from '../lib/optionSupport';
import {AncestryPreparationChoices} from './AncestryPreparationChoices';
import {emblazonArmamentOptions} from '../lib/rules/integration/emblazonArmament';
import {championArmamentDailyOptions} from '../lib/campaigns/championBlessingAdvancement';
import {commanderSquadLimit,commanderSquadmates as legacyCommanderSquadmates} from '../lib/commanderTactics';
import {offensiveBoostDailyWeapons} from '../lib/rules/integration/inventorOffensiveBoost';
import {ownsSkinIkon,skinAttunements} from '../lib/rules/imports/scopedClassRules';
import {bondedApparition,attuneArchetypeApparition} from '../lib/rules/spellcasting/archetypeAnimist';
import {ApparitionAttunement} from './ApparitionAttunement';
import {commanderDrillAvailable,commanderSquadmateLimit,validCommanderDrill,commanderSquadmates} from '../lib/commanderDrill';
import type {CharacterSheet,DailyResources} from '../types/pf2e';
import type {DailyPrepPatch} from './DailyPreparationsPanel';
import {witchPatron} from '../lib/rules/integration/witchPatrons';
import {dailyPrepOptionsFor} from '../lib/restTracking';
import {SupportDot} from './SupportMark';
import {useStatePerKey} from './useStatePerKey';
import {MakeshiftStaffFields} from './MakeshiftStaffFields';
import {MAKESHIFT_STAFF} from '../lib/rules/spellcasting/dailySlotUses';
import {canPrepareStaff} from '../lib/rules/spellcasting/staffEquipment';
import {ownsMakeshiftStaff,validMakeshiftSpells,type MakeshiftSpells} from '../lib/rules/spellcasting/makeshiftStaff';
import {listFamiliarAbilities,listStaves,listTactics,lookupStaff} from '../lib/pf2eRulesCompendium';
import {highestSlotRank,ownedStaves,folioSize,preparedTacticLimit,setPreparedInWilderness} from '../lib/dailyResources';
import {advancedAlchemyOptions,bestItemForFormula} from '../lib/alchemistClass';
import {hasQuickAlchemy} from '../lib/rules/integration/alchemistActions';
import { specializedFamiliarGrant, canPrepareMaskFreeze, speedChoices, elementalChoices, avoidanceChoices, canAddFamiliarDailyChoice, leshySecretChoices, LESHY_SECRET_ABILITIES, familiarSkillChoices, resistanceChoices } from '../lib/characterCompanionStats';

const FAMILIAR_ABILITIES = listFamiliarAbilities().flatMap(a =>
  a.n === 'Fast Movement' ? speedChoices.map(n=>({...a,n})) :
  a.n === 'Elemental' ? [a, ...elementalChoices.map(({name})=>({...a,n:name}))] :
  a.n === 'Skilled' ? [a, ...familiarSkillChoices.map(({name}) => ({...a,n:name}))] :
  a.n === 'Damage Avoidance' ? [a, ...avoidanceChoices.map(({name}) => ({...a,n:name}))] :
  a.n === 'Resistance' ? [a, ...resistanceChoices.map(({name}) => ({...a,n:name}))] : [a]
);
const ALL_STAVES=listStaves();
interface DailyResourcePorts {
 opts:ReturnType<typeof dailyPrepOptionsFor>;draft:DailyPrepPatch;pc:CharacterSheet;characters:readonly CharacterSheet[];
 toggleSquadmate:(id:string)=>void;
 famSearch:string;setFamSearch:(s:string)=>void;toggleFamiliarAbility:(famIndex:number,name:string,limit:number)=>void;
 staffCharges:number;owned:ReturnType<typeof ownedStaves>;daily:DailyResources;staffSearch:string;setStaffSearch:(s:string)=>void;chooseStaff:(name:string|null)=>void;
 mode:'daily'|'manage';alchemyUsed:number;alchemyLimit:number;alchemyPc:CharacterSheet;alchemyBatch:NonNullable<DailyResources['advancedAlchemy']>;
 setAlchemyCount:(formula:string,count:number)=>void;hasOracularWarning:boolean;updateDaily:(fn:(d:DailyResources)=>DailyResources)=>void;
 onAnimist:(change:Pick<DailyPrepPatch,'animistAttuned'|'animistPrimaryId'|'boundApparitionId'>)=>void;
 onChampionArmament:(value:string)=>void;
 commander:boolean;tacticSearch:string;setTacticSearch:(s:string)=>void;togglePrepared:(name:string,max:number)=>void;toggleFolio:(name:string,max:number)=>void;
}
export function DailyPreparationResources({opts,draft,pc,characters,famSearch,setFamSearch,toggleFamiliarAbility,staffCharges,owned,daily,staffSearch,setStaffSearch,chooseStaff,mode,alchemyUsed,alchemyLimit,alchemyPc,alchemyBatch,setAlchemyCount,hasOracularWarning,updateDaily,commander,tacticSearch,setTacticSearch,togglePrepared,toggleFolio,toggleSquadmate,onAnimist,onChampionArmament}:DailyResourcePorts) {
 const [staffPicks,setStaffPicks]=useStatePerKey<Partial<MakeshiftSpells>>(pc.id,{});
 const boostWeapons=offensiveBoostDailyWeapons(pc);
 const emblazon=emblazonArmamentOptions(pc);
 const bonded=bondedApparition(pc);
 const armament=mode==='daily'?championArmamentDailyOptions(pc):[];
 return <>
      {armament.length>0&&pc.championBlessing?.kind==='armament'&&<label className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Blessed Armament · daily choice<select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" value={draft.championArmamentChoice??JSON.stringify([pc.championBlessing.weaponId,pc.championBlessing.rune])} onChange={e=>onChampionArmament(e.target.value)}>{armament.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
      <AncestryPreparationChoices pc={pc} daily={daily} mode={mode} updateDaily={updateDaily}/>
      {emblazon.length>0&&<label className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Emblazon Armament · 10 minutes, lasts a year
        <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'} value={daily.emblazonedItemId??''} onChange={e=>updateDaily(d=>({...d,emblazonedItemId:emblazon.find(o=>o.value===e.target.value)?.value}))}>
          <option value="">No emblazoned item</option>{emblazon.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
        </select><span className="block mt-1 text-[#9CA3AF]">A new emblazon replaces the previous one.</span>
      </label>}
      {temporaryTalismanCount(pc)>0&&(()=>{
        const picks=temporaryTalismans({...pc,daily}),choices=temporaryTalismanChoices(pc).flatMap(r=>temporaryTalismanHosts(pc,r.id,picks).map(h=>({key:r.id+'@'+h.id,label:r.n+' on '+h.name,sourceId:r.id,host:h.id}))),count=temporaryTalismanCount(pc);
        const save=(next:typeof picks)=>updateDaily(d=>({...d,talismanEsoterica:next}));
        return <div className="rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C] space-y-1.5">Talisman Esoterica · {picks.length}/{count} temporary talismans
          {picks.map(p=><div key={p.host} className="flex items-center justify-between gap-2 text-[#F3F4F6]"><span>{lookupEquipment(p.sourceId)?.n} on {p.host===ARMOR_HOST?'your armor':pc.weapons.find(w=>w.id===p.host)?.name}{p.used?' (used today)':''}</span>{mode==='daily'&&<button type="button" className="min-h-[36px] px-2 rounded bg-white/5 text-[#B4BAC6]" onClick={()=>save(picks.filter(x=>x!==p))}>Remove</button>}</div>)}
          {mode==='daily'&&picks.length<count&&choices.length>0&&<select className="block w-full rounded bg-[#11141B] text-[#F3F4F6] p-2" value="" onChange={e=>{const c=choices.find(x=>x.key===e.target.value);if(c)save([...picks,{sourceId:c.sourceId,host:c.host}]);}}>
            <option value="">Add a talisman</option>{choices.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}
          </select>}
          <span className="block text-[#9CA3AF]">Made and affixed to your own gear, one on each item. They are gone at your next daily preparations.</span>
        </div>;
      })()}
      {esotericaScrollRanks(pc).map(rank=>{
        const pick=daily.scrollEsoterica?.find(s=>s.rank===rank);
        return <label key={'esoterica:'+rank} className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Scroll Esoterica · temporary rank {rank} scroll{pick?.used?' (used today)':''}
          <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'&&!!pick} value={pick?.name??''} onChange={e=>updateDaily(d=>({...d,scrollEsoterica:[...(d.scrollEsoterica??[]).filter(s=>s.rank!==rank),...(e.target.value?[{name:e.target.value,rank}]:[])]}))}>
            <option value="">No scroll</option>{esotericaScrollChoices(rank).map(n=><option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
          </select><span className="block mt-1 text-[#9CA3AF]">Common spells of any tradition. Draw it and cast it like any scroll; it is gone at your next daily preparations.</span>
        </label>;
      })}
      {boostWeapons.length>0&&<label className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Offensive Boost · armor innovation melee weapon
        <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'} value={daily.inventorBoostWeaponId??''} onChange={e=>updateDaily(d=>({...d,inventorBoostWeaponId:boostWeapons.find(w=>w.id===e.target.value)?.id}))}>
          <option value="">Choose daily weapon</option>{boostWeapons.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
        </select><span className="block mt-1 text-[#9CA3AF]">Your melee unarmed Strikes are also boosted while wearing the innovation.</span>
      </label>}
      {ownsSkinIkon({...pc,side:'pc'})&&<label className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Skin Hard as Horn · attuned damage type
        <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" value={daily.exemplarSkinDamageType??''} onChange={e=>{const selected=skinAttunements.find(t=>t===e.target.value);updateDaily(d=>({...d,exemplarSkinDamageType:selected}));}}>
          <option value="">Choose attunement</option>{skinAttunements.map(type=><option key={type} value={type}>{type}</option>)}
        </select><span className="block mt-1 text-[#9CA3AF]">Resistance while this ikon is empowered, except against critical hits.</span>
      </label>}
      {mode==='daily'&&<ApparitionAttunement pc={pc} draft={draft} onChange={onAnimist}/>}
      {/* Familiar abilities */}
      {opts.familiarIndex >= 0 && draft.companions?.[opts.familiarIndex] && (() => {
        const fam = draft.companions![opts.familiarIndex];
        const chosen = fam.dailyAbilities ?? [];
        const owner={...pc,feats:draft.feats,spellcasters:draft.spellcasters};
        const secrets=leshySecretChoices(owner);
        const ordinaryCount=chosen.filter(n=>!LESHY_SECRET_ABILITIES.includes(n)).length;
        const permanent = specializedFamiliarGrant({...pc,feats:draft.feats})?.permanent ?? [];
        const fixedPatron=pc.className.toLowerCase()==='witch'?witchPatron(pc.subclass):undefined;
        const q = famSearch.toLowerCase();
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C]">
                {fam.name}’s abilities today ({ordinaryCount}/{opts.familiarAbilityCount}{secrets.length>0?' + '+(chosen.some(n=>LESHY_SECRET_ABILITIES.includes(n))?1:0)+'/1 Leshy secret':''})
              </span>
              <input
                type="search"
                value={famSearch}
                onChange={(e) => setFamSearch(e.target.value)}
                placeholder="Search abilities"
                className="w-36 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
              />
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              {permanent.length>0&&<span className="block mb-1">Always granted: {permanent.join(', ')} (not a daily pick).</span>}
              {fixedPatron&&<span className="block mb-1">Always granted: {fixedPatron.familiarAbility} (not a daily pick).</span>}
              Pick familiar or master abilities (master abilities marked M). The count includes Enhanced Familiar and a
              witch’s extra abilities. Spell Battery adds a slot above, Cantrip Connection an extra cantrip, Familiar Focus a
              once-a-day Focus Point in combat or during recovery, and Tough, Fast Movement and Darkvision change the familiar’s stats.
              During exploration, your familiar automatically joins eligible checks. Ambassador helps you Make an Impression and Snoop helps you Gather Information with Diplomacy.
              Flier grants a fly Speed, Climber grants a climb Speed and Amphibious grants a swim Speed. Fast Movement defaults to land unless you choose Fly or Climb. Each Skilled choice costs one ability. Pick one Resistance pair before upgrading it. Major Resistance requires level 8. Choose one creature type. Construct requires Tough and Elemental requires a Resistance pair.
            </p>
            <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto">
              {FAMILIAR_ABILITIES.filter((a) => (!['Elemental','Skilled','Resistance','Damage Avoidance'].includes(a.n) || chosen.includes(a.n)) &&
                (a.n!=='Mask Freeze'||canPrepareMaskFreeze({...pc,feats:draft.feats})||chosen.includes(a.n))&&
                (!LESHY_SECRET_ABILITIES.includes(a.n)||secrets.includes(a.n)||chosen.includes(a.n))&&
                (!q || a.n.toLowerCase().includes(q) || chosen.includes(a.n))).map((a) => {
                const on = chosen.includes(a.n);
                return (
                  <button
                    key={a.n}
                    type="button"
                    title={a.d}
                    disabled={!on && ((a.n==='Mask Freeze'&&!canPrepareMaskFreeze({...pc,feats:draft.feats}))||(a.n==='Medic'&&highestSlotRank(pc)<3)||(a.n==='Lab Assistant'&&!hasQuickAlchemy({...pc,feats:draft.feats}))||(a.n==='Extra Alchemy'&&pc.className.toLowerCase()!=='alchemist')||
                      (a.n==='Extra Vial'&&!daily.vials)||(a.n==='Familiar Focus' && !(pc.focusPointsMax>0)) || !canAddFamiliarDailyChoice(owner,chosen,a.n,opts.familiarAbilityCount))}
                    onClick={() => toggleFamiliarAbility(opts.familiarIndex, a.n, opts.familiarAbilityCount)}
                    className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] disabled:opacity-40 ${
                      on ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                    }`}
                  >
                    <SupportDot kind="familiar" name={a.n}/> {a.n}
                    {a.m ? <span className="ml-1 text-[9px] opacity-70">M</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Staff */}
      {(staffCharges > 0 || owned.length > 0) && (() => {
        const current = daily.staff;
        const nexus = ownsMakeshiftStaff(pc), chosen = nexus ? daily.makeshiftStaff : undefined;
        const settled = !!pc.daily?.makeshiftStaff || pc.weapons.some((w) => w.name === MAKESHIFT_STAFF);
        const currentStaff = current ? lookupStaff(current.name) : undefined;
        const q = staffSearch.trim().toLowerCase();
        const matches = q
          ? ALL_STAVES.filter((s) => s.n.toLowerCase().includes(q) && canPrepareStaff(pc, s)).slice(0, 24)
          : [];
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C]">
                Staff{current ? ` · ${current.name} (${current.charges}/${current.maxCharges} charges)` : ''}
              </span>
              {current && (
                <button type="button" onClick={() => chooseStaff(null)} className="text-[11px] text-[#9CA3AF] hover:text-white">
                  Don’t prepare a staff
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              Prepare one staff a day. It gets charges equal to your highest spell slot rank ({staffCharges || 'none: no spell slots'}).
              {nexus && ' A makeshift staff only has the charges you put in it from your spell slots.'}
              Casting a spell from it costs charges equal to the spell’s rank; cantrips are free.
            </p>
            {nexus && !settled && <MakeshiftStaffFields pc={{...pc,spellcasters:draft.spellcasters}} value={staffPicks} onChange={(picks) => {
              setStaffPicks(picks);
              const makeshiftStaff = validMakeshiftSpells({...pc,spellcasters:draft.spellcasters}, picks);
              updateDaily((d) => ({...d, makeshiftStaff}));
            }}/>}
            <div className="flex flex-wrap gap-1">
              {chosen && (
                <button type="button" onClick={() => chooseStaff(MAKESHIFT_STAFF)} className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                  current?.name === MAKESHIFT_STAFF ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                }`}>{MAKESHIFT_STAFF}</button>
              )}
              {owned.map((s) => (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => chooseStaff(s.n)}
                  className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                    current?.name === s.n ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                  }`}
                >
                  <SupportDot kind="item" name={s.n}/> {s.n}
                </button>
              ))}
              <input
                type="search"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder={owned.length ? 'Another staff…' : 'Search staves'}
                className="w-40 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
              />
            </div>
            {matches.length > 0 && (
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {matches.map((s) => (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => {
                      chooseStaff(s.n);
                      setStaffSearch('');
                    }}
                    className="px-2 py-1 min-h-[30px] rounded-full border border-white/15 text-[11px] text-[#B4BAC6] hover:bg-white/5"
                  >
                    <SupportDot kind="item" name={s.n}/> {s.n} <span className="opacity-60">L{s.l}</span>
                  </button>
                ))}
              </div>
            )}
            {chosen && current && current.name !== MAKESHIFT_STAFF && (
              <label className="flex items-center gap-2 min-h-[32px] text-[11px] text-[#F3F4F6]">
                <input type="checkbox" checked={!!current.makeshift} disabled={current.charges !== current.maxCharges} onChange={(e) => updateDaily((d) => {
                  const {makeshift: _, ...staff} = d.staff!;
                  return {...d, staff: e.target.checked ? {...staff, makeshift: true} : staff};
                })}/>
                Merge my makeshift staff into it
              </label>
            )}
            {chosen && current && (current.makeshift || current.name === MAKESHIFT_STAFF) && (
              <div className="text-[10px] text-[#9CA3AF]">Makeshift staff: {chosen.cantrip} <span className="text-[#E5B85C]">C</span>, {chosen.spell} <span className="text-[#E5B85C]">R1</span></div>
            )}
            {currentStaff && (
              <div className="text-[10px] text-[#9CA3AF]">
                Spells:{' '}
                {currentStaff.sp.map((sp, i) => (
                  <span key={`${sp.n}-${sp.r}`}>
                    {i > 0 && ', '}
                    {sp.n} <span className="text-[#E5B85C]">{sp.r === 0 ? 'C' : `R${sp.r}`}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Alchemist vials */}
      {daily.vials && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1">
          <div className="text-xs font-semibold text-[#E5B85C]">
            Versatile vials: {mode === 'daily' ? daily.vials.max : daily.vials.current}/{daily.vials.max}
          </div>
          <p className="text-[10px] text-[#9CA3AF]">
            2 + Intelligence modifier each day. Every 10-minute rest gathers 2 more, up to the maximum. Quick Alchemy in combat
            spends one. Unused vials are gone at your next daily preparations.
          </p>
        </div>
      )}

      {/* Alchemist: Advanced Alchemy batch */}
      {daily.advancedAlchemy && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1.5" data-testid="advanced-alchemy">
          <div className="text-xs font-semibold text-[#E5B85C]">
            Advanced Alchemy: {alchemyUsed}/{alchemyLimit} infused items
          </div>
          <p className="text-[10px] text-[#9CA3AF]">
            Made during daily preparations from your formula book (4 + Intelligence, 6 + Intelligence with Efficient Alchemy). They
            appear in combat as items and lose potency at your next preparations.
          </p>
          {advancedAlchemyOptions(alchemyPc).map((formula) => {
            const count = alchemyBatch.find((p) => p.formula === formula)?.count ?? 0;
            const item = bestItemForFormula(formula, pc.level);
            return (
              <div key={formula} className="flex items-center gap-2 text-xs">
                <span className="flex-1 min-w-0 truncate text-[#F3F4F6]">{item?.name ?? formula}</span>
                <button type="button" aria-label={`Fewer ${formula}`} disabled={count <= 0} onClick={() => setAlchemyCount(formula, count - 1)} className="w-7 h-7 rounded bg-white/5 disabled:opacity-30 cursor-pointer">−</button>
                <span className="font-mono w-5 text-center">{count}</span>
                <button type="button" aria-label={`More ${formula}`} disabled={alchemyUsed >= alchemyLimit} onClick={() => setAlchemyCount(formula, count + 1)} className="w-7 h-7 rounded bg-white/5 disabled:opacity-30 cursor-pointer">+</button>
              </div>
            );
          })}
          {mode === 'manage' && <p className="text-[10px] text-[#9CA3AF]">Changes apply from the next daily preparations.</p>}
        </div>
      )}

      {/* Oracle: Oracular Warning at initiative */}
      {hasOracularWarning && (
        <label className="flex items-start gap-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 text-xs cursor-pointer">
          <input type="checkbox" checked={Boolean(daily.oracularWarning)} onChange={(e) => updateDaily((d) => ({ ...d, oracularWarning: e.target.checked }))} />
          <span>
            <span className="font-semibold text-[#E5B85C]">Use Oracular Warning when rolling initiative</span>
            <span className="block text-[10px] text-[#9CA3AF]">Allies within 20 feet gain a status bonus to initiative and temporary HP; your cursebound rises by 1.</span>
          </span>
        </label>
      )}
      {(pc.feats ?? []).some(f => f.name.trim().toLowerCase() === 'nudge the scales') && (
        <label className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 text-xs">
          <span>
            <span className="font-semibold text-[#E5B85C]">Nudge the Scales — daily alignment</span>
            <span className="block text-[10px] text-[#9CA3AF]">Align with life (vitality healing) or death (void healing) during daily preparations.</span>
          </span>
          <select aria-label="Nudge the Scales alignment" value={daily.nudgeScalesAlignment ?? 'life'} onChange={(e) => updateDaily((d) => ({ ...d, nudgeScalesAlignment: e.target.value === 'death' ? 'death' : 'life' }))} className="rounded border border-white/15 bg-[#0B0D12] px-2 py-1 text-xs text-[#F3F4F6]">
            <option value="life">Life (vitality)</option>
            <option value="death">Death (void healing)</option>
          </select>
        </label>
      )}

      {/* Archetype daily items */}
      {!!daily.archetypeItems?.length && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1.5">
          <div className="text-xs font-semibold text-[#E5B85C]">Archetype items made today</div>
          {daily.archetypeItems.map((i) => (
            <div key={i.key} className="text-[11px] text-[#D1D5DB]">
              {i.label}: {mode === 'daily' ? i.max : i.current}/{i.max}{' '}
              <span className="text-[10px] text-[#9CA3AF]">({i.source}: {i.note})</span>
            </div>
          ))}
          {daily.archetypeItems.some((i) => i.key === 'herbal-items') && (
            <label className="flex items-center gap-2 text-[11px] text-[#D1D5DB]">
              <input
                type="checkbox"
                checked={daily.preparedInWilderness ?? true}
                onChange={(e) => updateDaily((d) => setPreparedInWilderness(pc, d, e.target.checked))}
              />
              Preparing in the wilderness (Herbalist: 4 herbal items, else 2)
            </label>
          )}
        </div>
      )}

      {/* Commander tactics */}
      {commander && (() => {
        const folio = daily.folio ?? [];
        const prepared = daily.preparedTactics ?? [];
        const nativeFolio = pc.source === 'builder';
        const maxFolio = folioSize(pc.level);
        const squad=legacyCommanderSquadmates(pc,characters,daily),squadLimit=commanderSquadLimit(pc);
        const maxPrepared = preparedTacticLimit(pc.level);
        const q = tacticSearch.trim().toLowerCase();
        const addable = listTactics().filter((t) => !folio.includes(t.n) && (!q || t.n.toLowerCase().includes(q)));
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="text-xs font-semibold text-[#E5B85C]">
              Tactics prepared today ({prepared.length}/{maxPrepared})
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              Prepare {maxPrepared} tactics from your folio ({folio.length}/{maxFolio}) and drill your squadmates in them. Prepared
              tactics are selected from the acquired folio. The commander also counts as a squadmate. Native tactic execution is not yet complete.
            </p>
            {!commanderDrillAvailable(pc)&&<>
            <div className="text-xs font-semibold">Squadmates ({squad.length}/{squadLimit})</div>
            <div className="flex flex-wrap gap-2">{characters.filter(c=>c.id!==pc.id).map(c=><label key={c.id} className="text-xs"><input type="checkbox" checked={squad.includes(c.id)} disabled={!squad.includes(c.id)&&squad.length>=squadLimit} onChange={()=>toggleSquadmate(c.id)}/> {c.name}</label>)}</div>
            </>}
            {nativeFolio&&mode==='daily'&&commanderDrillAvailable(pc)&&<div className="space-y-1">
              <p className="text-[11px] text-[#B4BAC6]">Drilled squadmates ({commanderSquadmates(pc,characters,daily).length}/{commanderSquadmateLimit(pc)}; you count automatically)</p>
              {characters.filter(a=>a.id!==pc.id).map(a=>{
                const ids=commanderSquadmates(pc,characters,daily),on=ids.includes(a.id);
                return <button key={a.id} type="button" disabled={!on&&ids.length>=commanderSquadmateLimit(pc)} onClick={()=>updateDaily(d=>({...d,commanderSquadmateIds:on?ids.filter(id=>id!==a.id):[...ids,a.id],squadmateIds:on?ids.filter(id=>id!==a.id):[...ids,a.id]}))} className={`px-2 py-1 min-h-[30px] rounded border text-xs disabled:opacity-40 ${on?'bg-[#D4A24C] text-[#11141B]':'border-white/15 text-[#B4BAC6]'}`}>{a.name}{on?' ✓':''}</button>;
              })}
              {!validCommanderDrill(pc,characters,prepared,commanderSquadmates(pc,characters,daily))&&<p className="text-[10px] text-[#E5B85C]">Select the required number of owned tactics before drilling.</p>}
            </div>}
            {folio.length === 0 ? (
              <p className="text-[11px] text-[#9CA3AF] italic">{nativeFolio ? 'No source-owned tactics. Select tactics during character construction or advancement.' : 'Your folio is empty. Add the tactics you know below.'}</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {folio.map((n) => {
                  const on = prepared.includes(n);
                  return (
                    <span key={n} className="inline-flex items-center">
                      <button
                        type="button"
                        title={listTactics().find((t) => t.n === n)?.d}
                        disabled={!on && prepared.length >= maxPrepared}
                        onClick={() => togglePrepared(n, maxPrepared)}
                        className={`px-2 py-1 min-h-[30px] rounded-l-full border text-[11px] disabled:opacity-40 ${
                          on ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                        }`}
                      >
                        <SupportDot kind="tactic" name={n}/> {n}
                      </button>
                      {!nativeFolio && <button
                        type="button"
                        title="Remove from folio"
                        onClick={() => toggleFolio(n, maxFolio)}
                        className="px-1.5 py-1 min-h-[30px] rounded-r-full border border-l-0 border-white/15 text-[11px] text-[#6B7280] hover:text-white"
                      >
                        ×
                      </button>}
                    </span>
                  );
                })}
              </div>
            )}
            {!nativeFolio && folio.length < maxFolio && (
              <details className="text-[11px]">
                <summary className="cursor-pointer text-[#B4BAC6]">Add tactics to the folio</summary>
                <input
                  type="search"
                  value={tacticSearch}
                  onChange={(e) => setTacticSearch(e.target.value)}
                  placeholder="Search tactics"
                  className="mt-1.5 w-44 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1 max-h-40 overflow-y-auto">
                  {addable.map((t) => (
                    <button
                      key={t.n}
                      type="button"
                      title={t.d}
                      onClick={() => toggleFolio(t.n, maxFolio)}
                      className="px-2 py-1 min-h-[30px] rounded-full border border-white/15 text-[11px] text-[#B4BAC6] hover:bg-white/5"
                    >
                      <SupportDot kind="tactic" name={t.n}/> {t.n} <span className="opacity-60">{t.a === 'f' ? 'free' : `${t.a}◆`}</span>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })()}

 </>;
}
