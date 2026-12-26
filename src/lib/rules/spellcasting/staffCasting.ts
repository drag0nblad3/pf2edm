import {dragonArcanaAccess} from './dragonArcana';
import {lookupCompendiumSpell,lookupStaff,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {findOrResolveSpell,heightenSpell,slotRanks} from './preparation';
import type {CastOption,CasterLike} from './castOptions';
import {MAKESHIFT_STAFF} from './dailySlotUses';
import {staffEquipmentSource} from './staffEquipment';

/** The same prepared item must be physically wielded. A single name-based
 * daily pool cannot distinguish two copies, so ambiguous copies fail closed. */
export function preparedStaffPossession(pc:CasterLike,name:string){
 const matches=[
  ...(pc.carriedItems??[]).flatMap(i=>{
   const e=staffEquipmentSource(i.staffSourceId);
   return e&&e.n===name&&i.name===e.n?[{id:i.id,held:!!pc.heldWeaponHands&&pc.heldItemHands?.[i.id]===i.hands&&(!i.initialContainerId||pc.unpackedItemIds?.includes(i.id)===true)}]:[];
  }),
  ...(pc.weapons??[]).flatMap(w=>{
   const e=staffEquipmentSource(w.equipmentSourceId),hands=pc.heldWeaponHands?.[w.id];
   return e?e.n===name?[{id:w.id,held:hands===1||hands===2}]:[]:name===MAKESHIFT_STAFF&&w.name===MAKESHIFT_STAFF?[{id:w.id,held:hands===1||hands===2}]:[];
  })
 ];
 return matches.length===1?matches[0]:undefined;
}
export function staffCastOptions(pc:CasterLike):CastOption[]{
 const out:CastOption[]=[];
  // Spells from today's prepared staff: spend charges equal to the spell's rank.
  const staffState = pc.daily?.staff;
  const staff = staffState ? lookupStaff(staffState.name) : undefined;
  const makeshift=staffState&&(staffState.makeshift||staffState.name===MAKESHIFT_STAFF)?pc.daily?.makeshiftStaff:undefined;
  const possession=staffState&&(staff||makeshift)&&preparedStaffPossession(pc,staff?.n??staffState.name);
  if (staffState && possession) {
    const casters = pc.spellcasters ?? [];
    const own=makeshift?[{n:makeshift.cantrip,r:0},{n:makeshift.spell,r:1}]:[],published=staff?.sp??[];
    for (const entry of [...published,...own.filter(o=>!published.some(s=>s.r===o.r&&normalizeRulesName(s.n)===normalizeRulesName(o.n)))]) {
      const published = lookupCompendiumSpell(entry.n);
      if (!published?.sourceId || isDniCompendiumSpell(published) || published.fo ||
          !Number.isSafeInteger(entry.r) || entry.r < published.r ||
          (entry.r === 0) !== published.t.includes('cantrip')) continue;
      // A prepared staff does not grant spellcasting or expand the user's
      // spell list. Pick the best eligible caster for each inscription, not
      // the globally highest DC (which may belong to another tradition).
      let best = -1;
      casters.forEach((sc, i) => {
        if (sc.castingType === 'innate' || sc.tradition === 'innate' || sc.castingSource === 'focus' ||
            (!published.tr.includes(sc.tradition)&&!dragonArcanaAccess(pc,sc,published)) ||
            (entry.r > 0 && !slotRanks(sc).some(r => r >= entry.r))) return;
        if (best < 0 || sc.spellDC > casters[best].spellDC) best = i;
      });
      if (best < 0) continue;
      const sc = casters[best];
      const base = findOrResolveSpell({ ...sc, spells: [] }, entry.n, pc.level);
      if (base.publishedSpellSourceId !== published.sourceId) continue;
      const isCantrip = entry.r === 0;
      const spell = isCantrip ? base : heightenSpell(base, entry.r);
      const cost = isCantrip ? 0 : entry.r;
      out.push({
        key: `st-${normalizeRulesName(entry.n)}-${entry.r}`,
        kind: 'staff',
        casterIndex: best,
        spell: { ...spell, id: `${spell.id}-staff-${entry.r}` },
        ranks: [],
        defaultRank: isCantrip ? null : entry.r,
        remaining: isCantrip ? Infinity : Math.floor(staffState.charges / cost),
        staffCost: cost,
        usable: possession.held && Number.isSafeInteger(staffState.charges) && staffState.charges >= cost,
      });
    }
  }

 return out;
}
