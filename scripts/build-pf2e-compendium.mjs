#!/usr/bin/env node
/**
 * Builds the app's bundled PF2e feat & spell compendium from the Foundry VTT PF2e
 * system's open-licensed (ORC / OGL) pack data.
 *
 * Usage:
 *   git clone --depth 1 --filter=blob:none --sparse https://github.com/foundryvtt/pf2e foundry-pf2e
 *   (cd foundry-pf2e && git sparse-checkout set packs/pf2e/feats packs/pf2e/spells packs/pf2e/familiar-abilities packs/pf2e/equipment packs/pf2e/actions)
 *   node scripts/build-pf2e-compendium.mjs foundry-pf2e/packs/pf2e [--max-feat-level 6] [--max-spell-rank 3]
 *
 * Output: src/data/compendium/feats.json, spells.json, familiar-abilities.json, staves.json and tactics.json
 */
import fs from 'node:fs';
import path from 'node:path';
import {cleanText,actionCode,projectCompactFeat} from './foundry-compact-feat-projection.mjs';

const args = process.argv.slice(2);
const packsDir = args.find((a) => !a.startsWith('--'));
if (!packsDir) {
  console.error('Usage: node scripts/build-pf2e-compendium.mjs <foundry-pf2e>/packs/pf2e [--max-feat-level N] [--max-spell-rank N]');
  process.exit(1);
}
const flag = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const MAX_FEAT_LEVEL = flag('--max-feat-level', 20);
const MAX_SPELL_RANK = flag('--max-spell-rank', 10);
const outputArg=args.indexOf('--output-dir');
const outDir=outputArg>=0?path.resolve(args[outputArg+1]):path.resolve(path.dirname(new URL(import.meta.url).pathname),'../src/data/compendium');
const collisions=[];
const sourceIdentity=(pack,d)=>{
  if(typeof d._id!=='string'||!d._id)throw Error('Missing source identity: '+pack+'/'+d.name);
  return pack+':'+d._id;
};

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.name.endsWith('.json') && !entry.name.startsWith('_')) out.push(p);
  }
  return out;
}

/** Keep the remastered printing when a legacy item shares its name. */
function preferEntry(existing, incoming, dataset) {
  if (!existing) return incoming;
  const winner=incoming.rm&&!existing.rm?incoming:existing;
  const omitted=winner===incoming?existing:incoming;
  collisions.push({dataset,name:incoming.n,selected:winner.sourceId,omitted:omitted.sourceId,reason:winner.rm&&!omitted.rm?'remaster-preferred':'same-name-display-collision'});
  return winner;
}

// ---------- Feats ----------
const feats = {};
for (const file of walk(path.join(packsDir, 'feats'))) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (d.type !== 'feat') continue;
  const s = d.system;
  const level = s.level?.value ?? 0;
  const category = s.category ?? 'class';
  if (level > MAX_FEAT_LEVEL) continue;
  if (category === 'mythic' || file.includes(`${path.sep}mythic${path.sep}`)) continue;
  // Bonus feats are deity boons and adventure rewards, not character choices.
  if (category === 'bonus') continue;
  const entry = {...projectCompactFeat(d),sourceId:sourceIdentity('feats',d)};
  const key = d.name.trim().toLowerCase();
  feats[key] = preferEntry(feats[key], entry,'feats');
}

// ---------- Spells ----------
const spells = {};
for (const file of walk(path.join(packsDir, 'spells'))) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (d.type !== 'spell') continue;
  const s = d.system;
  const traits = s.traits?.value ?? [];
  const rank = s.level?.value ?? 1;
  const isCantrip = traits.includes('cantrip');
  const isFocus = traits.includes('focus');
  const isRitual = Boolean(s.ritual) || file.includes(`${path.sep}rituals${path.sep}`);
  if (isRitual) continue;
  if (!isCantrip && rank > MAX_SPELL_RANK) continue;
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
  const entry = {
    n: d.name,
    sourceId:sourceIdentity('spells',d),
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
  const key = d.name.trim().toLowerCase();
  spells[key] = preferEntry(spells[key], entry,'spells');
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'feats.json'), JSON.stringify(feats));
fs.writeFileSync(path.join(outDir, 'spells.json'), JSON.stringify(spells));
// ---------- Familiar abilities (general ones; familiar-specific folders are skipped) ----------
const MASTER_ABILITIES = new Set(['cantrip connection', 'extra reagents', 'familiar focus', 'innate surge', 'lifelink', 'spell battery', 'spell delivery']);
const famDir = path.join(packsDir, 'familiar-abilities');
if (fs.existsSync(famDir)) {
  const fam = {};
  for (const file of walk(famDir)) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (d.type !== 'action' || d.folder) continue;
    const s = d.system;
    const key = d.name.trim().toLowerCase();
    fam[key] = preferEntry(fam[key], {
      n: d.name,
      sourceId:sourceIdentity('familiar-abilities',d),
      ...(MASTER_ABILITIES.has(key) ? { m: 1 } : {}),
      ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
      d: cleanText(s.description?.value),
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    },'fam');
  }
  fs.writeFileSync(path.join(outDir, 'familiar-abilities.json'), JSON.stringify(fam));
  console.log(`familiar abilities: ${Object.keys(fam).length}`);
}

// ---------- Staves (magic staves with a spell list) ----------
const equipDir = path.join(packsDir, 'equipment');
if (fs.existsSync(equipDir)) {
  const RANKS = { cantrip: 0, '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, '6th': 6, '7th': 7, '8th': 8, '9th': 9, '10th': 10 };
  const staves = {};
  for (const file of walk(equipDir)) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const s = d.system;
    if (!(s.traits?.value ?? []).includes('staff')) continue;
    const html = String(s.description?.value ?? '');
    const spells = [];
    for (const li of html.matchAll(/<li>\s*<strong>([^<]+)<\/strong>([\s\S]*?)<\/li>/g)) {
      const rank = RANKS[li[1].trim().toLowerCase()];
      if (rank === undefined) continue;
      for (const m of li[2].matchAll(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\](?:\{([^}]*)\})?/g)) {
        spells.push({ n: m[1], r: rank });
      }
    }
    if (!spells.length) continue;
    const key = d.name.trim().toLowerCase();
    staves[key] = preferEntry(staves[key], {
      n: d.name,
      sourceId:sourceIdentity('equipment',d),
      l: s.level?.value ?? 0,
      ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
      sp: spells,
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    },'staves');
  }
  fs.writeFileSync(path.join(outDir, 'staves.json'), JSON.stringify(staves));
  console.log(`staves: ${Object.keys(staves).length}`);
}

// ---------- Commander tactics ----------
const actionsDir = path.join(packsDir, 'actions');
if (fs.existsSync(actionsDir)) {
  const tactics = {};
  for (const file of walk(actionsDir)) {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const s = d.system;
    const traits = s.traits?.value ?? [];
    if (!traits.includes('tactic')) continue;
    const key = d.name.trim().toLowerCase();
    tactics[key] = preferEntry(tactics[key], {
      n: d.name,
      sourceId:sourceIdentity('actions',d),
      a: actionCode(s.actionType?.value, s.actions?.value),
      t: traits.filter((t) => t !== 'tactic' && t !== 'commander'),
      d: cleanText(s.description?.value),
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    },'tactics');
  }
  fs.writeFileSync(path.join(outDir, 'tactics.json'), JSON.stringify(tactics));
  console.log(`tactics: ${Object.keys(tactics).length}`);
}

const size = (f) => (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0);
console.log(`feats: ${Object.keys(feats).length} (level <= ${MAX_FEAT_LEVEL}), ${size('feats.json')} KB`);
console.log(`spells: ${Object.keys(spells).length} (rank <= ${MAX_SPELL_RANK} + cantrips/focus), ${size('spells.json')} KB`);

// A name-keyed display view still selects a printing. The mechanical archive
// retains the omitted identities; never mistake this view for a complete catalog.
const collisionArg=args.indexOf('--collision-report');
if(collisionArg>=0)fs.writeFileSync(path.resolve(args[collisionArg+1]),JSON.stringify(collisions,null,2)+'\n');
console.log('Same-name display collisions: '+collisions.length);
