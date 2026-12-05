import {cleanText} from './foundry-compact-feat-projection.mjs';
// Exact compact projection; mechanical source data is retained separately.
export function projectCompactSpell(d){
  const s=d.system, traits=s.traits?.value??[],rank=s.level?.value??1;
  const isCantrip=traits.includes('cantrip'),isFocus=traits.includes('focus');
  const damageEntries=Object.entries(s.damage??{}).filter(([,dm])=>dm&&dm.formula);
  const damage = damageEntries.map(([,dm]) => ({
      f: dm.formula,
      t: dm.type || 'untyped',
      ...(dm.kinds?.includes('healing') && !dm.kinds?.includes('damage') ? { h: 1 } : {}),
      ...(dm.category === 'persistent' ? { p: 1 } : {}),
      ...(dm.applyMod ? { m: 1 } : {}),
    }));
  const hi = s.heightening;
  let heighten;
  if (hi?.type === 'interval') {
    const dmg={};
    damageEntries.forEach(([id],i)=>{if(hi.damage?.[id])dmg[i]=hi.damage[id];});
    heighten = { i: hi.interval ?? 1, dmg };
    if (hi.area) heighten.area = hi.area;
  } else if (hi?.type === 'fixed') {
    const levels = {};
    for (const [lvl, v] of Object.entries(hi.levels ?? {})) {
      const dmg = {};
      damageEntries.forEach(([id],i)=>{const dv=v?.damage?.[id];if(dv?.formula)dmg[i]=dv.formula;});
      if (Object.keys(dmg).length) levels[lvl] = dmg;
    }
    if (Object.keys(levels).length) heighten = { fixed: levels };
  }
  const save = s.defense?.save?.statistic;
  return {
    n: d.name,
    r: isCantrip ? 0 : rank,
    a: s.time?.value || '2',
    tr: s.traits?.traditions ?? [],
    t: traits,
    ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
    ...(isFocus ? { fo: 1 } : {}),
    ...(s.range?.value ? { rng: s.range.value } : {}),
    ...(s.area?.type ? { ar: { t: s.area.type, v: s.area.value } } : {}),
    ...(s.target?.value ? { tg: s.target.value } : {}),
    ...(save ? { sv: save, ...(s.defense.save.basic ? { b: 1 } : {}) } : {}),
    ...(s.defense?.passive?.statistic ? { pd: s.defense.passive.statistic } : {}),
    ...(traits.includes('attack') ? { atk: 1 } : {}),
    ...(damage.length ? { dm: damage } : {}),
    ...(heighten ? { hi: heighten } : {}),
    ...(s.duration?.value ? { du: s.duration.value } : {}),
    ...(s.duration?.sustained ? { su: 1 } : {}),
    d: cleanText(s.description?.value),
    src: s.publication?.title ?? '',
    rm: s.publication?.remaster ? 1 : 0,
  };
}

/** Previous snapshot used raw Foundry IDs in a positional damage map. */
export function legacySpellHeightening(d){
 const hi=d.system.heightening;
 if(hi?.type==='interval'){const r={i:hi.interval??1,dmg:hi.damage??{}};if(hi.area)r.area=hi.area;return r;}
 if(hi?.type==='fixed'){
   const levels={};
   for(const [level,v] of Object.entries(hi.levels??{})){
     const damage=Object.fromEntries(Object.entries(v?.damage??{}).filter(([,x])=>x?.formula).map(([k,x])=>[k,x.formula]));
     if(Object.keys(damage).length)levels[level]=damage;
   }
   if(Object.keys(levels).length)return {fixed:levels};
 }
 return undefined;
}
