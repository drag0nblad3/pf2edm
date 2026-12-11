// Independent weapon training + initial spell resource audit. This is a
// diagnostic, not an alternative builder or an automatic rule registration.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
type Category='simple'|'martial'|'advanced'|'unarmed';
type RecordSource={id:string;name:string;type:string;publication:{remaster:boolean};system:{description:{value:string};items?:Record<string,{level:number;uuid:string}>;attacks:Record<Category,number>;category?:string;group?:string;level?:{value:number}}};
type Pack={pack:string;source:{files:{file:string}[]}};
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root);
function pack(name:string):RecordSource[]{
 const p=(archive.manifest.packs as Pack[]).find(x=>x.pack===name);assert.ok(p,name);
 return p.source.files.flatMap(f=>readFileSync(root+f.file,'utf8').trim().split('\n').map(line=>JSON.parse(line) as RecordSource));
}
const classes=pack('classes'),features=new Map(pack('class-features').map(r=>[r.id,r])),equipment=pack('equipment');
const weapons=[['dagger','Dagger','simple','knife'],['longsword','Longsword','martial','sword'],['battleaxe','Battle Axe','martial','axe']] as const;
const sourceWeapons=weapons.map(([key,name,category,group])=>{
 const candidates=equipment.filter(r=>r.type==='weapon'&&r.name===name&&r.system.category===category&&r.system.group===group&&r.system.level?.value===0);
 assert.equal(candidates.length,1,name+' unique exact base weapon');
 return {key,name,category,group,id:candidates[0].id};
});
const weaponExpertise={
 'class-features:0NyPgi6UACMTmAGE':{classes:['Inventor'],clause:/simple and martial weapons and unarmed attacks increase to expert/i},
 'class-features:VCJVuqByBxnUxQoH':{classes:['Commander'],clause:/martial weapons, simple weapons, and unarmed attacks increases to expert/i},
 'class-features:9nRT8aq05Fy2D3i3':{classes:['Gunslinger'],clause:/simple weapons, martial weapons, and unarmed attacks increases to expert/i},
 'class-features:9XLUh9iMepZesdmc':{classes:['Champion','Magus','Investigator','Swashbuckler','Thaumaturge','Guardian','Exemplar','Runesmith'],clause:/simple weapons.*martial weapons|martial weapons.*simple weapons/i},
 'class-features:EEUTd0jAyfwTLzjk':{classes:['Barbarian'],clause:/simple weapons, martial weapons, and unarmed attacks increase to expert/i},
 'class-features:QhoW8ivPvYmWzyEZ':{classes:['Ranger'],clause:/martial weapons, simple weapons, and unarmed attacks increases to expert/i},
 'class-features:v8UNEJR5IDKi8yqa':{classes:['Rogue'],clause:/expert proficiency in simple weapons, martial weapons, and unarmed attacks/i},
 'class-features:VgZIutWjFl8oZQFi':{classes:['Monk'],clause:/unarmed attacks and simple weapons increase to expert/i},
};
for(const [id,review] of Object.entries(weaponExpertise))assert.ok(review.clause.test(features.get(id)!.system.description.value),id);
assert.match(features.get('class-features:9XLUh9iMepZesdmc')!.system.description.value,/<strong>Guardian<\/strong>[^<]*simple weapons, martial weapons, and unarmed attacks increase to expert/i);
const fighterMastery='class-features:gApJtAdNb9ST4Ms9';
assert.match(features.get(fighterMastery)!.system.description.value,/Choose one weapon group/);
const initialSlots:Record<string,{id:string;count:number;clause:RegExp}>={
 Cleric:{id:'class-features:AvNbdGSOTWNRgcxs',count:2,clause:/At 1st level, you can prepare two 1st-rank spells/},
 Druid:{id:'class-features:b8pnRxGuNzG0buuh',count:2,clause:/At 1st level, you can prepare two 1st-rank spells/},
 Bard:{id:'class-features:fEOj0eOBe34qYdAa',count:2,clause:/Each day, you can cast up to two 1st-rank spells/},
 Sorcerer:{id:'class-features:gmnx7e1g08bppbqt',count:3,clause:/Each day, you can cast up to three 1st-rank spells/},
 Witch:{id:'class-features:zT6QiTMxxj8JYoN9',count:2,clause:/At 1st level, you can prepare up to two 1st-rank spells/},
 Wizard:{id:'class-features:S6WW4Yyg4XonXGHD',count:2,clause:/At 1st level, you can prepare up to two 1st-rank spells/},
 Magus:{id:'class-features:wXaz41gwqNtTn6tf',count:1,clause:/At 1st level, you can prepare one 1st-rank spell/},
 Summoner:{id:'class-features:gWcN75VNpSZ4FqNb',count:1,clause:/Each day, you can cast one 1st-rank spell/},
};
for(const row of Object.values(initialSlots))assert.ok(row.clause.test(features.get(row.id)!.system.description.value),row.id);
const wizardSource=features.get(initialSlots.Wizard.id)!;
assert.match(wizardSource.system.description.value,/one extra curriculum spell of each rank/);
const divineFont=features.get('class-features:gblTFUOgolqFS9v4')!;
assert.match(divineFont.system.description.value,/4 additional spell slots each day at your highest rank/);
assert.match(divineFont.system.description.value,/At 5th level, the number of additional slots increases to 5/);
const encounter:CombatEncounterData={id:'weapon-slot-review',title:'Weapon and spell resource review',subtitle:'Fixture',description:'Independent diagnostic',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const details:{className:string;level:number;scope:string;sourceIds:string[];expected:unknown;actual:unknown;note:string}[]=[];
const probes:{id:string;kind:string;sourceIds:string[];expected:unknown;actual:unknown;status:'match'|'review'|'skipped';reason?:string}[]=[];
let weaponChecks=0,weaponProjectionChecks=0,slotChecks=0,slotProjectionChecks=0,skipped=0;
for(const cls of BUILDER_CLASSES){
 const candidates=classes.filter(x=>x.name===cls.name&&x.publication.remaster);assert.equal(candidates.length,1,cls.name);
 const source=candidates[0];
 const grants=Object.values(source.system.items??{}).map(item=>({level:item.level,id:resolveReference(item.uuid,archive).targetId as string|undefined}));
 const baseDraft=createRecommendedDraft(cls.name,1);
 const clean={...baseDraft,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false};
 for(const level of [1,2,3,4,5]){
  const probeId=(...parts:string[])=>JSON.stringify([source.id,level,...parts]);
  // Use dagger and two different martial groups in two builds. For Fighter,
  // specifically require one simultaneous multi-group build at level five.
  for(const keys of [['dagger','longsword'],['longsword','battleaxe']] as const){
   const sheet=buildCharacterSheetFromDraft({...clean,level,primaryWeaponId:keys[0],secondaryWeaponId:keys[1]});
   const actor=initializeCombatants([sheet],encounter,[]).find(a=>a.side==='pc')!;assert.ok(actor);
   const actualRanks:number[]=[];
   for(const key of keys){
    const w=sourceWeapons.find(x=>x.key===key)!;
    const built=sheet.weapons.find(x=>x.id==='wpn-b-'+key)!;assert.ok(built,key);
    const combat=actor.weapons.find(x=>x.id===built.id)!;assert.ok(combat);
    assert.equal(combat.attackBonus,built.attackBonus);weaponProjectionChecks++;
    const weaponProbe=(kind:string)=>probeId(kind,keys.join('+'),key);
    probes.push({id:weaponProbe('projection'),kind:'weapon-projection',sourceIds:[source.id,w.id],expected:built.attackBonus,actual:combat.attackBonus,status:'match'});
    // Cleric favored weapon and doctrine choices need separate review.
    // Skip martial probes, and higher-level spellcaster weapon upgrade
    // inference unless the exact relevant source clause was reviewed.
    if(cls.name==='Cleric'&&w.category==='martial'){skipped++;probes.push({id:weaponProbe('rank'),kind:'weapon-skipped',sourceIds:[source.id,w.id],expected:null,actual:null,status:'skipped',reason:'Cleric favored weapon and doctrine not independently reviewed'});continue;}
    const start=source.system.attacks[w.category];assert.ok(Number.isInteger(start));
    let min=start*2;
    const ids=[source.id,w.id];
    for(const g of grants){
     if(!g.id||g.level>level)continue;
     const reviewed=weaponExpertise[g.id as keyof typeof weaponExpertise];
     if(reviewed&&reviewed.classes.includes(cls.name)&&(cls.name!=='Monk'||w.category==='simple')){min=Math.max(min,4);ids.push(g.id);}
    }
    const attr=sheet.attributes[built.attackAttribute??'str'],potency=built.potency??0;
    const actual=built.attackBonus-attr-potency;
    const expected=min?level+min:0;
    actualRanks.push(actual-level);
    weaponChecks++;
    probes.push({id:weaponProbe('rank'),kind:'weapon-rank',sourceIds:ids,expected,actual,status:actual===expected?'match':'review',...(cls.name==='Fighter'&&level===5&&actual===level+6?{reason:'Master rank requires separate selected-group verification'}:{})});
    if(actual!==expected&&!(cls.name==='Fighter'&&level===5&&actual===level+6)){
     details.push({className:cls.name,level,scope:'weapon:'+key,sourceIds:ids,expected,actual,note:actual<expected?'below reviewed source minimum':'above reviewed baseline; verify other grants and eligibility'});
    }
   }
   if(cls.name==='Fighter'&&level===5&&keys[0]==='longsword'){
    assert.ok(grants.some(g=>g.id===fighterMastery&&g.level===5));
    probes.push({id:probeId('fighter-group-boundary'),kind:'fighter-group',sourceIds:[source.id,fighterMastery],expected:'at most one different group at master',actual:actualRanks,status:actualRanks.filter(r=>r>=6).length<=1?'match':'review'});
    if(actualRanks.filter(r=>r>=6).length>1)details.push({className:cls.name,level,scope:'fighter-single-weapon-group',sourceIds:[source.id,fighterMastery],expected:'at most one of two different weapon groups at master',actual:actualRanks,note:'simultaneous different-group master ranks without reviewed weapon group selection'});
   }
  }
  const initial=initialSlots[cls.name];if(!initial)continue;
  const sheet=buildCharacterSheetFromDraft({...clean,level});
  const caster=sheet.spellcasters[0];assert.ok(caster,cls.name);
  const actor=initializeCombatants([sheet],encounter,[]).find(a=>a.side==='pc')!;
  assert.deepEqual(actor.spellcasters?.[0].slotsMax,caster.slotsMax);slotProjectionChecks++;
  probes.push({id:probeId('slot-projection'),kind:'slot-projection',sourceIds:[source.id,initial.id],expected:caster.slotsMax,actual:actor.spellcasters?.[0].slotsMax,status:'match'});
  if(level===1){
   assert.ok(grants.some(g=>g.id===initial.id&&g.level===1),cls.name);
   const actual=caster.slotsMax[1]??0;slotChecks++;
   probes.push({id:probeId('initial-slots'),kind:'initial-slots',sourceIds:[source.id,initial.id],expected:initial.count,actual,status:actual===initial.count?'match':'review'});
   if(actual!==initial.count)details.push({className:cls.name,level,scope:'initial-base-spell-slots',sourceIds:[source.id,initial.id],expected:initial.count,actual,note:'review base slots separately from restricted bonus slots'});
  }
  // The archive includes these explicit additional-slot rules, but not the
  // journal spell tables. Observe sheet representation, don't infer the
  // full higher-rank daily allocation or claim prepared cast execution.
  if(cls.name==='Wizard'&&!sheet.subclass?.toLowerCase().includes('unified')){
   const highest=Math.ceil(level/2);
   if(Object.values(caster.slotsMax).reduce((n,v)=>n+v,0)===0)throw Error('Missing base slots');
   if(level===1&&caster.slotsMax[1]===2)details.push({className:cls.name,level,scope:'school-curriculum-slot',sourceIds:[source.id,initial.id,'class-features:7nbKDBGvwSx9T27G'],expected:'2 base plus 1 restricted curriculum slot',actual:caster.slotsMax,note:'base slot total contains no room for extra slot; check separate resource representation and actual prepared selection'});
   probes.push({id:probeId('curriculum-observation'),kind:'restricted-observation',sourceIds:[source.id,initial.id,'class-features:7nbKDBGvwSx9T27G'],expected:'separate restricted curriculum slot per eligible rank',actual:{subclass:sheet.subclass??null,slotsMax:caster.slotsMax},status:'review',reason:'Representation only; preparation and expenditure not asserted'});
   assert.ok(highest<=3);
  }
  if(cls.name==='Cleric'&&(level===1||level===5)){
   assert.ok(grants.some(g=>g.id===divineFont.id&&g.level===1));
   probes.push({id:probeId('font-observation'),kind:'restricted-observation',sourceIds:[source.id,divineFont.id],expected:{rank:Math.ceil(level/2),additionalRestrictedSlots:level===5?5:4},actual:{slotsMax:caster.slotsMax,daily:sheet.daily??null},status:'review',reason:'Representation only; deity and heal/harm choice not asserted'});
   details.push({className:cls.name,level,scope:'divine-font-resource-review',sourceIds:[source.id,divineFont.id],expected:{rank:Math.ceil(level/2),additionalRestrictedSlots:level===5?5:4},actual:{slotsMax:caster.slotsMax,daily:sheet.daily??null},note:'diagnostic representation only; deity and heal/harm choice not asserted'});
  }
 }
}
const uniqueDetails=[...new Map(details.map(d=>[JSON.stringify([d.className,d.level,d.scope]),d])).values()];
const report={schemaVersion:1,revision:archive.manifest.revision,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Controlled builder and native initialization; exact archived base weapon categories and reviewed expert upgrades, initial base spell slots and limited explicit restricted-slot diagnostics. Not full RAW or legal build validation.',summary:{weaponChecks,weaponProjectionChecks,slotChecks,slotProjectionChecks,skipped,diagnostics:uniqueDetails.length},diagnostics:uniqueDetails,probeSchemaVersion:1,probes};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
