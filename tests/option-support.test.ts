/** The marks beside options (docs: README "Option status"): evidence rules, known answers, and where the legend shows. */
import assert from 'node:assert/strict';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {BUILDER_CLASSES} from '../src/lib/pf2eBuilderData';
import {liveCode} from '../scripts/option-support/live-code';
import {SupportDot, SupportLegend} from '../src/components/SupportMark';
import {detailForRef, detailForText, inspectRef} from '../src/components/inspectLookup';
import {installRulesGlossary, type GlossaryData} from '../src/lib/rulesGlossary';
import {rulesGlossary} from '../scripts/rules-glossary.mjs';
import {installOptionSupport, optionSupport, supportMark, type SupportData, type SupportKind, type SupportStatus} from '../src/lib/optionSupport';

// Only code that acts on an option counts.
const live = liveCode([`
// src/lib/someRule.ts
var TABLE = {
  used: { id: "feats:aaaaaaaaaaaaaaaa", name: "Used Row" },
  unread: { id: "feats:bbbbbbbbbbbbbbbb", name: "Unread Row" }
};
run(TABLE.used, "heritages:cccccccccccccccc/rule:1", heritage.includes("pearl"));
var styles = { braggart: { skill: "intimidation" } };
// src/data/characterBuilder/heritagePassives.json
var rows = [{ sourceId: "heritages:dddddddddddddddd" }];
// src/data/compendium/feats.json
var feats = [{ sourceId: "feats:eeeeeeeeeeeeeeee", name: "Listed Only" }];
`]);
assert.ok(live.has('feats:aaaaaaaaaaaaaaaa', 'Used Row'));
assert.ok(!live.has('feats:bbbbbbbbbbbbbbbb', 'Unread Row'), 'a table row nothing reads is not evidence');
assert.ok(live.has('heritages:cccccccccccccccc'), 'a rule binding names its source');
assert.ok(live.has('heritages:dddddddddddddddd'), 'an effect table is evidence');
assert.ok(!live.has('feats:eeeeeeeeeeeeeeee', 'Listed Only'), 'a catalog is not evidence');
assert.ok(live.keyed('Braggart') && live.heritageWord('Pearl') && !live.keyed('Fencer'));

// Nothing is marked until the data is installed.
assert.equal(supportMark('feat', 'Toughness'), '');
const marks = execFileSync('node', ['scripts/option-support/generate.mjs', '--all'], {encoding: 'utf8', maxBuffer: 2 ** 24});
installOptionSupport(JSON.parse(marks).support as SupportData);
// The queries below read these marks instead of working them out again each time.
process.env.OPTION_SUPPORT_FILE = join(mkdtempSync(join(tmpdir(), 'option-support-')), 'marks.json');
writeFileSync(process.env.OPTION_SUPPORT_FILE, marks);
const expected: [SupportKind, string, SupportStatus][] = [
  ['feat', 'Toughness', 'complete'],
  ['feat', 'Fleet', 'complete'],
  ['feat', 'Double Slice', 'partial'],
  ['feat', 'Split Shot', 'partial'], // native spellshape is reachable, remaining clauses are not fully certified
  ['feat', 'Siege Ritualist', 'none'], // only adds a line to the sheet
  ['spell', 'Heal', 'complete'],
  ['spell', 'Water Breathing', 'none'],
  ['item', 'Longsword', 'complete'],
  ['item', 'Elven Curve Blade', 'complete'], // built into a Strike when bought, though the builder does not offer it
  ['heritage', 'Anvil Dwarf', 'partial'], // plays from heritagePassives.json
  ['heritage', 'Ancient Elf', 'none'],
  ['subclass', 'Braggart', 'partial'],
  ['subclass', 'The Distant Grasp', 'partial'],
  ['feature', 'Staff Nexus', 'partial'],
];
for (const [kind, name, status] of expected) assert.equal(optionSupport(kind, name), status, `${kind} ${name}`);
assert.ok(optionSupport('item', 'Healing Potion (Minor)'));
assert.equal(optionSupport('item', 'Minor Healing Potion'), optionSupport('item', 'Healing Potion (Minor)'));
assert.equal(optionSupport('feat', 'A Feat Someone Made Up'), undefined);

const dot = renderToStaticMarkup(createElement(SupportDot, {kind: 'spell', name: 'Water Breathing'}));
assert.match(dot, /role="img" aria-label="Not yet functional"/);
assert.equal(renderToStaticMarkup(createElement(SupportLegend)).match(/<li/g)?.length, 3);
// The user asked for one legend, in character creation only.
const shown = execFileSync('git', ['grep', '-c', '--untracked', '<SupportLegend', '--', 'src'], {encoding: 'utf8'}).trim();
assert.equal(shown, 'src/components/CharacterBuilder.tsx:1');
console.log('option support checks passed');

// Holding a name opens its rules, so what the screens print has to find the right entry.
installRulesGlossary(rulesGlossary() as GlossaryData);
for(const [shown,title,kind] of [
  ['Frightened 2','Frightened','Condition'],['+1 Striking Longsword','Longsword','weapon'],['Minor Healing Potion','Healing Potion (Minor)','consumable'],
  ['🔶 Dwarf (10 HP · 20 ft)','Dwarf','Ancestry'],['Deadly d10','Deadly','Trait'],['versatile P','Versatile','Trait'],['Adds: Shield Block','Shield Block','feat'],
  ['Fighter','Fighter','Class'],['Stride','Stride','Action'],['AC 18','Armor Class','Basics'],['Fireball','Fireball','spell'],
] as const){
  const found=detailForText(shown);
  assert.equal(found?.title,title,shown);
  assert.ok(found?.subtitle?.includes(kind),`${shown}: ${found?.subtitle}`);
  assert.ok(found.sections.some(s=>s.body.length>20),shown+' has rules text');
}
for(const plain of ['Hide','Medium','Horizon Hunters','Save draft','Kyra: Scout · Ezren: Avoid Notice','You find a fireball scorch on the wall.'])assert.equal(detailForText(plain),undefined,plain);
assert.equal(detailForRef(inspectRef('subclass','Thief'))?.title,'Thief');

// The ancestry tracker shares that code. It checks for itself that the list names every ancestry once and that batches name real entries.
const ancestries=(...args:string[])=>execFileSync('node',['scripts/query-ancestries.mjs',...args],{encoding:'utf8'}).trim().split('\n');
assert.equal(ancestries().filter(line=>/^\d+\. /.test(line)).length,72);
const ardande=ancestries('--name','Ardande').map(line=>JSON.parse(line));
assert.ok(ardande.some(row=>row.feat==='Caustic Nectar'),'a feat printed without an ancestry trait goes by its prerequisite');
assert.ok(ardande.some(row=>row.feat==='Elemental Lore')&&ardande[0].heritage==='Ardande','a feat several heritages share');
assert.equal(ancestries('--name','Fetchling').map(line=>JSON.parse(line)).find(row=>row.heritage==='Resolute Fetchling')?.status,'done','a recorded finding outranks the mark');
assert.match(ancestries('--batch','all')[0],/^Batch 1: /);
assert.throws(()=>execFileSync('node',['scripts/query-ancestries.mjs','--set','No Such Feat','--status','done'],{stdio:'pipe'}));

// The archetype tracker reads these marks, the priority list and the recorded findings.
const archetypes=(...args:string[])=>execFileSync('node',['scripts/query-archetypes.mjs',...args],{encoding:'utf8'}).trim().split('\n');
assert.match(archetypes('--limit','1')[0],/^1\. Marshal: \d+ /);
const feat=(archetype:string,name:string)=>archetypes('--name',archetype).map(line=>JSON.parse(line)).find(row=>row.feat===name);
assert.equal(feat('Jalmeri Heavenseeker','Skyseeker')?.level,8,'a prerequisite with "and" in its name');
assert.equal(feat('Beastmaster','Pack Takedown')?.level,20,'a chain of prerequisites');
assert.equal(feat('Wizard','Basic Wizard Spellcasting')?.status,'partial','a recorded finding outranks the mark');
assert.throws(()=>execFileSync('node',['scripts/query-archetypes.mjs','--set','No Such Feat','--status','done'],{stdio:'pipe'}));

// The class tracker does the same for a class's features, subclasses and feats.
const classes=(...args:string[])=>execFileSync('node',['scripts/query-classes.mjs',...args],{encoding:'utf8'}).trim().split('\n');
assert.equal(classes('--max-level','8').length,BUILDER_CLASSES.length,'one line per class');
const rogue=classes('--name','Rogue').map(line=>JSON.parse(line)),option=(name:string)=>rogue.find(row=>row.option===name);
assert.deepEqual([option('Rogue: Sneak Attack')?.status,option('Rogue: Thief Racket')?.level,option('Tactical Entry')?.status],['done',1,'done']);
assert.match(option('Mug')?.note,/Steal/,'a missing feat says what it needs');
assert.ok(classes('--name','Rogue','--only','missing').every(line=>JSON.parse(line).status==='missing'));
assert.throws(()=>execFileSync('node',['scripts/query-classes.mjs','--set','Sneak Attack','--status','done'],{stdio:'pipe'}),'a feature needs its class');

// Everything else a player can pick.
const others=(...args:string[])=>execFileSync('node',['scripts/query-player-options.mjs',...args],{encoding:'utf8'}).trim().split('\n');
const summary=others();
assert.ok(['General feats','Skill feats','Backgrounds','Weapons','Familiar abilities'].every(name=>summary.some(line=>line.startsWith(name+': '))));
assert.equal(others('--name','Weapons','--only','done','--limit','1').length,2,'one row, and how many more');
assert.deepEqual(others('--name','Backgrounds','--only','unchecked').map(line=>JSON.parse(line).option.split(': ')[0]).filter(kind=>kind!=='Background'),[]);

// Creatures and NPCs: each one asked about is put in a fight and its Strikes, abilities and spells are played.
const creature=(name:string)=>execFileSync('node',['scripts/query-creatures.mjs','--name',name],{encoding:'utf8'}).trim().split('\n').map(line=>JSON.parse(line));
const guard=creature('Skeleton Guard');
assert.deepEqual([guard[0].status,guard[0].turns,guard.find(row=>row.strike==='Scimitar')?.status],['done','plays its turns','done']);
const serpentfolk=creature('Aapoph Serpentfolk'),part=(name:string)=>serpentfolk.find(row=>row.ability===name)?.status;
assert.deepEqual([part('+2 Status to Will Saves vs. Mental'),part('Serpentfolk Venom'),part('Telepathy 100 feet')],['done','done','partial'],'a bonus that is only its name, a probed ability and one with a clause left');
assert.equal(creature('Lodge Training Automaton')[0].source,'Chronicles of the Starstone Echoes','a foe a campaign writes for itself');
assert.throws(()=>execFileSync('node',['scripts/query-creatures.mjs','--set','Pixie: No Such Ability','--status','done'],{stdio:'pipe'}));
