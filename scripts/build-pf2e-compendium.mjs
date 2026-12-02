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
import {sourceRecord,retainPrinting} from './compendium-source.mjs';
import path from 'node:path';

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
const outDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../src/data/compendium');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.name.endsWith('.json') && !entry.name.startsWith('_')) out.push(p);
  }
  return out;
}

const SAVE_NAMES = { fortitude: 'Fortitude', reflex: 'Reflex', will: 'Will' };

/** Converts Foundry enriched HTML into plain rules text. */
function cleanText(html) {
  if (!html) return '';
  let t = String(html);
  t = t.replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, '$1');
  t = t.replace(/@UUID\[[^\]]*?([^\].]+)\]/g, '$1');
  t = t.replace(/@(?:Damage|Template)\[[^\]]*\]\{([^}]*)\}/g, '$1');
  t = t.replace(/@Damage\[\(?([^\[\]]+?)\)?\[([^\]]+)\][^\]]*\]/g, (_m, f, ty) => `${f} ${ty.split(',').join(' ')}`);
  t = t.replace(/@Template\[([^\]]*)\]/g, (_m, inner) => {
    const type = /type:(\w+)/.exec(inner)?.[1] ?? '';
    const dist = /distance:(\d+)/.exec(inner)?.[1] ?? '';
    return `${dist}-foot ${type}`;
  });
  t = t.replace(/@Check\[([^\]]*)\]\{([^}]*)\}/g, '$2');
  t = t.replace(/@Check\[([^\]]*)\]/g, (_m, inner) => {
    const type = (/^(?:type:)?(\w+)/.exec(inner)?.[1] ?? 'check').toLowerCase();
    const dc = /dc:(\d+)/.exec(inner)?.[1];
    const basic = /basic/.test(inner) ? 'basic ' : '';
    const name = SAVE_NAMES[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
    return `${dc ? `DC ${dc} ` : ''}${basic}${name}`;
  });
  t = t.replace(/@Localize\[([^\]]*)\]/g, (_m,key) => '[Reference: '+key+']');
  t = t.replace(/\[\[\/(?:r|br)\s+([^\]#]+?)(?:#[^\]]*)?\]\](?:\{([^}]*)\})?/g, (_m, f, label) => label || f);
  t = t.replace(/<\/(p|li|h\d|tr)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<hr\s*\/?>/gi, '\n');
  t = t.replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  t = t.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return t;
}

function actionCode(actionType, actionsValue) {
  if (actionType === 'reaction') return 'r';
  if (actionType === 'free') return 'f';
  if (actionType === 'action') return String(actionsValue ?? 1);
  return 'p';
}

/** Keep the remastered printing when a legacy item shares its name. */
function preferEntry(existing, incoming) {
  return retainPrinting(existing,incoming);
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
  // Retain these rules but do not advertise them as ordinary character choices.
  const referenceOnly = category === 'bonus' || category === 'mythic' || file.includes(`${path.sep}mythic${path.sep}`);
  const traits = s.traits?.value ?? [];
  const entry = {
    n: d.name,
    l: level,
    c: category,
    ...(referenceOnly ? { referenceOnly: true } : {}),
    rawRules: sourceRecord(d),
    a: actionCode(s.actionType?.value, s.actions?.value),
    t: traits,
    ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
    ...(s.prerequisites?.value?.length ? { pre: s.prerequisites.value.map((p) => p.value).join('; ') } : {}),
    ...(s.frequency?.max ? { fr: `${s.frequency.max}/${s.frequency.per}` } : {}),
    ...(s.trigger ? { tr: cleanText(s.trigger) } : {}),
    ...(s.requirements ? { rq: cleanText(s.requirements) } : {}),
    d: cleanText(s.description?.value),
    src: s.publication?.title ?? '',
    rm: s.publication?.remaster ? 1 : 0,
  };
  const key = referenceOnly ? 'reference:'+d._id : d.name.trim().toLowerCase();
  feats[key] = preferEntry(feats[key], entry);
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
  // Rituals are reference entries, not ordinary spell-slot choices.
  if (!isCantrip && rank > MAX_SPELL_RANK) continue;
  const damage = Object.entries(s.damage ?? {})
    .filter(([,dm]) => dm && dm.formula)
    .map(([id,dm]) => ({
      id,
      ...(dm.category ? { category: dm.category } : {}),
      f: dm.formula,
      t: dm.type || 'untyped',
      ...(dm.kinds?.includes('healing') && !dm.kinds?.includes('damage') ? { h: 1 } : {}),
      ...(dm.category === 'persistent' ? { p: 1 } : {}),
      ...(dm.applyMod ? { m: 1 } : {}),
    }));
  const hi = s.heightening;
  let heighten;
  if (hi?.type === 'interval') {
    heighten = { i: hi.interval ?? 1, dmg: hi.damage ?? {} };
    if (hi.area) heighten.area = hi.area;
  } else if (hi?.type === 'fixed') {
    const levels = {};
    for (const [lvl, v] of Object.entries(hi.levels ?? {})) {
      const dmg = {};
      for (const [k, dv] of Object.entries(v?.damage ?? {})) if (dv?.formula) dmg[k] = dv.formula;
      if (Object.keys(dmg).length) levels[lvl] = dmg;
    }
    if (Object.keys(levels).length) heighten = { fixed: levels };
  }
  const save = s.defense?.save?.statistic;
  const entry = {
    n: d.name,
    r: isCantrip ? 0 : rank,
    ...(isRitual ? { referenceOnly:true, ritual:true } : {}),
    rawRules: sourceRecord(d),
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
  const spellKey = isRitual ? 'reference:'+d._id : key;
  spells[spellKey] = preferEntry(spells[spellKey], entry);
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
    if (d.type !== 'action') continue;
    const s = d.system;
    const key = d.folder ? 'reference:'+d._id : d.name.trim().toLowerCase();
    fam[key] = preferEntry(fam[key], {
      n: d.name,
      rawRules: sourceRecord(d),
      ...(d.folder ? { referenceOnly:true } : {}),
      ...(MASTER_ABILITIES.has(key) ? { m: 1 } : {}),
      ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
      d: cleanText(s.description?.value),
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    });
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
    const key = !spells.length ? 'reference:'+d._id : d.name.trim().toLowerCase();
    staves[key] = preferEntry(staves[key], {
      n: d.name,
      l: s.level?.value ?? 0,
      ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
      sp: spells,
      rawRules: sourceRecord(d),
      ...(spells.length ? {} : { referenceOnly:true }),
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    });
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
      a: actionCode(s.actionType?.value, s.actions?.value),
      t: traits,
      rawRules: sourceRecord(d),
      d: cleanText(s.description?.value),
      src: s.publication?.title ?? '',
      rm: s.publication?.remaster ? 1 : 0,
    });
  }
  fs.writeFileSync(path.join(outDir, 'tactics.json'), JSON.stringify(tactics));
  console.log(`tactics: ${Object.keys(tactics).length}`);
}

const size = (f) => (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0);
console.log(`feats: ${Object.keys(feats).length} (level <= ${MAX_FEAT_LEVEL}), ${size('feats.json')} KB`);
console.log(`spells: ${Object.keys(spells).length} (rank <= ${MAX_SPELL_RANK} + cantrips/focus), ${size('spells.json')} KB`);
