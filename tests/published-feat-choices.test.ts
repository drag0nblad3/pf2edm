import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant,ImportedFeat,WeaponAttack} from '../src/types/pf2e';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
import {advancementParameterNext} from '../src/lib/advancementFeatParameters';
import {cannyRankDelta,cannyRankFloor} from '../src/lib/generalProficiencyFeats';
import {compileFoundryFormula,resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import {ownedRuleSpeed} from '../src/lib/rules/imports/ownedSpeedRules';
import {ownedRuleSenseRange} from '../src/lib/rules/imports/ownedSenseRules';
import {ownedStrikeFacts} from '../src/lib/rules/imports/ownedStrikeRules';

const fighter=createStarterRoster().find(c=>c.className==='Fighter')!;
const feat=(name:string)=>lookupCompendiumFeat(name)!;
const skills=(ranks:Record<string,0|2|4|6|8>)=>Object.fromEntries(Object.entries(fighter.skills).map(([k,v])=>[k,{...v,profRank:ranks[k]??0,modifier:0}])) as CharacterSheet['skills'];
const owned=(name:string,category:ImportedFeat['category'],level:number,extra?:string,slot='Test '+name+(extra??'')):ImportedFeat=>
 ({...classifyImportedFeat(name,category,level,extra),id:'test:'+name+':'+(extra??''),slot});
const sheet=(patch:Partial<CharacterSheet>):CharacterSheet=>({...fighter,source:'builder',level:5,feats:[],specials:[],spellcasters:[],lores:[],skills:skills({}),
 sheetDetails:{...fighter.sheetDetails,proficiencies:{...fighter.sheetDetails?.proficiencies,perception:4,saves:{fortitude:6,reflex:4,will:4}}} as CharacterSheet['sheetDetails'],...patch});
const slotOf=(pc:CharacterSheet,kind:string)=>advancementFeatSlots(pc.className,pc.level,true)!.findIndex(s=>s.kind===kind);
const candidate=(pc:CharacterSheet,name:string,kind:string)=>advancementFeatCandidates(pc,slotOf(pc,kind),[feat(name)],true)[0];
const take=(pc:CharacterSheet,name:string,kind:string,extra?:string)=>acquireAdvancementFeat(pc,{slotIndex:slotOf(pc,kind),sourceId:feat(name).sourceId!,...(extra===undefined?{}:{extra})},true);
const taken=(pc:CharacterSheet,name:string,kind:string,extra?:string)=>{const r=take(pc,name,kind,extra);assert.ok(r.ok,name+': '+(r.ok?'':r.reason));return r.character;};
const next=(pc:CharacterSheet,name:string,...answers:string[])=>advancementParameterNext(pc,feat(name),answers);

// Ancestry feats picked at level-up give what they give at creation.
{
 const elf=sheet({ancestry:'Elf',heritage:'Ancient Elf'});
 assert.equal(taken(elf,'Nimble Elf','ancestry').speedFt,elf.speedFt+5);
 const lore=taken(elf,'Elven Lore','ancestry');
 assert.deepEqual([lore.skills.arcana.profRank,lore.skills.nature.profRank],[2,2]);
 assert.equal(lore.lores.filter(l=>/^elf lore$/i.test(l.name)).length,1);
 // A skill that is already trained is replaced by one the player names.
 const known=sheet({ancestry:'Elf',heritage:'Ancient Elf',skills:skills({arcana:2})});
 assert.equal(candidate(known,'Elven Lore','ancestry').status,'choice-required');
 assert.equal(take(known,'Elven Lore','ancestry').ok,false,'nothing is picked for the player');
 assert.ok(!next(known,'Elven Lore')!.includes('nature'),'a skill the feat already trains is not a replacement');
 assert.equal(taken(known,'Elven Lore','ancestry','stealth').skills.stealth.profRank,2);
 const tail=taken(sheet({ancestry:'Human',heritage:'Nephilim'}),'Smashing Tail','ancestry');
 assert.equal(tail.weapons.length,fighter.weapons.length+1);
}
// Fleet from a general slot, once.
{
 const pc=sheet({level:3}),fleet=taken(pc,'Fleet','general');
 assert.equal(fleet.speedFt,pc.speedFt+5);
}
// Two free skills, in turn, never the same one twice.
{
 const pc=sheet({ancestry:'Human',heritage:'Versatile Human',skills:skills({athletics:2})});
 const first=next(pc,'Natural Skill')!;
 assert.ok(first.includes('arcana')&&!first.includes('athletics'));
 assert.ok(!next(pc,'Natural Skill','arcana')!.includes('arcana'));
 assert.equal(next(pc,'Natural Skill','arcana','stealth'),undefined,'complete');
 for(const wrong of [undefined,'arcana','arcana | arcana','athletics | arcana','arcana | stealth | nature'])assert.equal(take(pc,'Natural Skill','ancestry',wrong).ok,false,String(wrong));
 const done=taken(pc,'Natural Skill','ancestry','arcana | stealth');
 assert.deepEqual([done.skills.arcana.profRank,done.skills.stealth.profRank,done.skills.nature.profRank],[2,2,0]);
}
// A feat that grants a feat asks that feat's own question too.
{
 const pc=sheet({ancestry:'Human',heritage:'Versatile Human',skills:skills({arcana:2})});
 const list=next(pc,'General Training')!;
 assert.ok(list.includes('Toughness')&&list.includes('Assurance')&&!list.includes('Ancestral Paragon'));
 assert.ok(list.every(n=>feat(n).l<=1),'only 1st-level general feats');
 assert.deepEqual(next(pc,'General Training','Assurance'),['arcana']);
 const tough=taken(pc,'General Training','ancestry','Toughness');
 assert.equal(tough.maxHp,pc.maxHp+pc.level);
 assert.equal(tough.feats.length,2);
 const again=next({...tough,level:9},'General Training')!;
 assert.ok(again.length&&!again.includes('Toughness'),'a second time offers another feat');
 const assured=taken(pc,'General Training','ancestry','Assurance | arcana');
 assert.equal(assured.feats.find(f=>/^assurance/i.test(f.name))?.extra,'arcana');
 const ambition=next(pc,'Natural Ambition')!;
 assert.ok(ambition.every(n=>feat(n).l===1&&feat(n).t.includes('fighter')));
}
// Skill Mastery: a rank each for two skills and a feat for one of them.
{
 const pc=sheet({level:8,skills:skills({arcana:4,athletics:2,stealth:4,nature:0}),feats:[owned('Rogue Dedication','Archetype',2)]});
 assert.deepEqual(next(pc,'Skill Mastery'),['arcana','stealth']);
 assert.deepEqual(next(pc,'Skill Mastery','arcana'),['athletics']);
 const offered=next(pc,'Skill Mastery','arcana','athletics')!;
 assert.ok(offered.length&&offered.every(n=>/arcana|athletics/i.test(feat(n).pre??'')),offered.join());
 const done=taken(pc,'Skill Mastery','class',['arcana','athletics',offered[0],...(next(pc,'Skill Mastery','arcana','athletics',offered[0])?.slice(0,1)??[])].join(' | '));
 assert.deepEqual([done.skills.arcana.profRank,done.skills.athletics.profRank,done.skills.stealth.profRank],[6,4,4]);
 assert.equal(candidate({...pc,feats:[]},'Skill Mastery','class'),undefined,'a dedication is still required');
}
// Perfection's Path: the save goes up once, and a later class increase to the same rank adds nothing.
{
 const pc=sheet({level:12,feats:[owned('Monk Dedication','Archetype',2)]});
 assert.deepEqual(next(pc,"Perfection's Path"),['reflex','will']);
 const done=taken(pc,"Perfection's Path",'class','will');
 assert.equal(done.saves.will,pc.saves.will+2);
 assert.equal(done.saves.reflex,pc.saves.reflex);
 assert.equal(done.sheetDetails!.proficiencies!.saves!.will,6);
 assert.equal(cannyRankFloor(done.feats,12,'will'),6);
 assert.equal(cannyRankFloor(done.feats,12,'reflex'),0);
 assert.equal(cannyRankFloor(done.feats,12,'perception'),0);
 assert.equal(cannyRankDelta(done.feats,12,13,'will',4,6,2),0,'the class increase to master is already there');
}
// Orders and muses come with their feat; the character's own is not offered.
{
 const druid=sheet({className:'Druid',subclass:'Leaf Order',level:6}),orders=next(druid,'Order Explorer')!;
 assert.ok(orders.includes('Storm Order')&&!orders.includes('Leaf Order'));
 const done=taken(druid,'Order Explorer','class','Storm Order');
 assert.ok(done.specials.includes('Storm Order')&&done.feats.length===2);
 assert.ok(!next(done,'Order Explorer')!.includes('Storm Order'));
}
// A saved choice plays, one copy at a time; an unsaved one plays nothing.
{
 const body=(ancestry:string,heritage:string,level:number,...feats:[string,string?][])=>({id:'x',sourceCharacterId:'x',side:'pc',level,className:'Fighter',playerAncestry:ancestry,playerHeritage:heritage,speedFt:25,
  feats:feats.map(([n,extra])=>owned(n,'Ancestry',level,extra))}) as unknown as Combatant;
 const fist={id:'fist',name:'Fist',traits:['Unarmed','Agile'],weaponCategory:'unarmed',damageType:'bludgeoning',isRanged:false} as unknown as WeaponAttack;
 assert.deepEqual(ownedStrikeFacts(body('Human','Talos',5,['Precious Alloys','cold-iron'],['Precious Alloys','silver']),fist).materials,['cold-iron','silver']);
 assert.deepEqual(ownedStrikeFacts(body('Human','Talos',5,['Precious Alloys']),fist).materials,[]);
 assert.deepEqual(ownedStrikeFacts(body('Human','Talos',5,['Precious Alloys','gold']),fist).materials,[],'not an offered metal');
 const hob=body('Hobgoblin','Warmarch Hobgoblin',13,['War Conditioning','swim']);
 assert.deepEqual([ownedRuleSpeed(hob,'swim'),ownedRuleSpeed(hob,'climb')],[20,undefined]);
 const auto=body('Automaton','Hunter Automaton',13,['Arcane Locomotion','climb']);
 assert.deepEqual([ownedRuleSpeed(auto,'swim'),ownedRuleSpeed(auto,'climb')],[undefined,20]);
 const beast=body('Human','Beastkin',5,['Greater Animal Senses','echo-imprecise']);
 assert.deepEqual([ownedRuleSenseRange(beast,'echolocation'),ownedRuleSenseRange(beast,'tremorsense')],[30,undefined]);
}
// Taking a repeatable choice again leaves out what is already chosen.
{
 const pc=sheet({ancestry:'Human',heritage:'Talos',level:5}),one=taken(pc,'Precious Alloys','ancestry','silver');
 assert.deepEqual(next(pc,'Precious Alloys'),['cold-iron','silver']);
 assert.deepEqual(next({...one,level:9},'Precious Alloys'),['cold-iron']);
 assert.equal(settleAdvancementFeatChoices({...one,level:9},[{slotIndex:slotOf({...one,level:9},'ancestry'),sourceId:feat('Precious Alloys').sourceId!,extra:'silver'}]).ok,false);
}
// Foundry's match() and btwn().
{
 const deadly='match(when(btwn(@actor.level, 8, 10), 4), when(btwn(@actor.level, 11, 14), 6), when(gte(@actor.level, 15), 8))';
 assert.deepEqual([7,8,10,11,14,15].map(l=>{const r=resolveFoundryFormula(deadly,{'self:level':l});return r.ok?r.value:r.reason;}),[0,4,4,6,6,8]);
 const r=resolveFoundryFormula('match(when(gte(@actor.level, 15), 4), when(gte(@actor.level, 7), 3), 1)',{'self:level':3});
 assert.ok(r.ok&&r.value===1);
 for(const bad of ['match()','match(1)','match(when(1,2))','btwn(1,2,3)'])assert.throws(()=>compileFoundryFormula(bad),bad);
}
console.log('Published feat choices: options in turn, nested grants, no automatic picks, no double ranks and live effects passed');

// Every fixed master floor uses the same candidate, settlement and replay paths.
import rankFacts from '../src/data/compendium/class-static-ranks.json';
assert.equal(rankFacts.archetypeRanks.length,8);
for(const row of rankFacts.archetypeRanks){
 const key=row.selector as 'will'|'fortitude'|'reflex'|'perception';
 for(const parent of row.parents){
  const root=owned(parent.name,'Archetype',parent.level);
  const base=sheet({level:row.level,feats:[root]});
  const withRank=(rank:2|4|6)=>({...base,sheetDetails:{...base.sheetDetails!,proficiencies:{
   ...base.sheetDetails!.proficiencies!,perception:rank,saves:{fortitude:rank,reflex:rank,will:rank}}}});
  const before=withRank(4),stat=(pc:CharacterSheet)=>key==='perception'?pc.perception:pc.saves[key];
  assert.equal(candidate(before,row.name,'class')?.status,'eligible',row.name);
  assert.equal(candidate(withRank(2),row.name,'class'),undefined);
  assert.equal(candidate({...before,feats:[{...root,publishedFeatSourceId:row.id}]},row.name,'class'),undefined);
  const done=taken(before,row.name,'class');
  assert.equal(stat(done),stat(before)+2);
  assert.equal(cannyRankFloor(done.feats,row.level,key),6);
  assert.equal(cannyRankFloor(done.feats.filter(f=>f.name!==parent.name),row.level,key),0);
  const missingSlot=done.feats.map(f=>f.publishedFeatSourceId===row.id?{...f,slot:undefined}:f);
  assert.equal(cannyRankFloor(missingSlot,row.level,key),0);
  assert.equal(cannyRankFloor(done.feats,row.level-1,key),0);
  assert.equal(candidate(done,row.name,'free-archetype'),undefined);
  assert.equal(cannyRankDelta(done.feats,row.level,row.level+1,key,4,6,2),0);
  assert.equal(stat(taken(withRank(6),row.name,'free-archetype')),stat(before));
 }
}
