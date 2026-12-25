// Spells that reach several creatures, and penalties a failed save leaves,
// cast through the native transaction from their compiled Foundry entries.
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAllyArea} from '../src/lib/compendium/compiledSpells';
import {compiledAllySpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {availableCastCosts,resolveCastVariant} from '../src/lib/rules/integration/spellCastVariants';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {probeCasterSpells} from '../src/lib/rules/integration/spellGreenlight';
import {compiledSustainChoices,refreshLiveCompiledSustain} from '../src/lib/rules/integration/combatSustain';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import type {Combatant,CombatEncounterData,SpellEntry} from '../src/types/pf2e';

const level=12,encounter:CombatEncounterData={id:'several',title:'Several',subtitle:'Fixture',description:'A caster and friends',severity:'Low',xpReward:0,gridWidth:30,gridHeight:30,terrainTiles:[],pcSpawns:[{x:6,y:6}],ambientLight:'bright',enemies:[]};
/** A caster who knows these spells, two allies beside them, a companion, one ally far away and a foe. */
function table(className:string,spells:readonly SpellEntry[]):Combatant[]{
 const party=[{...buildCharacterSheetFromDraft(createRecommendedDraft(className,level) as never),id:'caster'}],focus=spells.filter(s=>s.isFocus);
 const me=initializeCombatants(party as never,encounter,[]).find(c=>c.sourceCharacterId==='caster')!,caster={...me,actionsRemaining:3,focusPointsCurrent:2,focusPointsMax:2,focusSpells:focus,
  spellcasters:me.spellcasters!.map((s,i)=>i?s:{...s,castingType:'spontaneous' as const,slotsMax:{1:3,2:3,3:3,4:3,5:3,6:3},slotsUsed:{},spells:spells.filter(x=>!x.isFocus) as SpellEntry[]})} as Combatant;
 const body=(id:string,x:number,over:Partial<Combatant>={})=>({...caster,id,name:id,sourceCharacterId:undefined,x,y:7,spellcasters:[],focusSpells:[],weapons:[],heroPoints:0,...over}) as Combatant;
 return [caster,body('ally-1',6),body('ally-2',7),body('pet',8,{masterCombatantId:caster.id,companionKind:'animal_companion'}),body('far',28),body('foe',5,{side:'enemy',speedFt:60,saves:{fortitude:-40,reflex:-40,will:-40}})];
}
let casts=0;
function cast(state:readonly Combatant[],name:string,rank:number,targets?:readonly string[],actionCost?:1|2|3,random=0.5){
 const me=state[0],option=buildCastOptions(me).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:600} as unknown as StrikeGeometry;
 const cost=actionCost??option.spell.actions as 1|2|3,resolved=resolveCastVariant(option.spell,cost,level),spell=resolved.ok?resolved.spell:option.spell,selection={actorId:me.id,optionKey:option.key,rank:option.defaultRank??rank,actionCost:cost};
 const start=initialCombatantSnapshot([...state]),request=targets?compiledEffectSpellRequest('cast-'+(++casts),selection,targets):compiledAllySpellRequest('cast-'+(++casts),selection,state,spell,g)!;
 const result=executeCompiledEffectSpell(start,request,start.revision,g,{next:()=>random},spell),after=result.snapshot.state as Combatant[];
 return {status:result.status,after,has:(id:string)=>after.find(c=>c.id===id)!.compiledEffects?.groups.map(x=>x.sourceId)??[],find:(id:string)=>after.find(c=>c.id===id)!,why:JSON.stringify('issues' in result?result.issues:'')};
}
export function severalTargetSpellCases(){
 // One target for each action spent, no more and no fewer.
 const infuse=resolveSpellEntry('Infuse Vitality',1,'divine',level),cleric=table('Cleric',[infuse]);
 const two=cast(cleric,'Infuse Vitality',1,['ally-1','ally-2'],2);
 assert.equal(two.status,'completed',two.why);
 assert.deepEqual(['ally-1','ally-2','pet'].map(id=>two.has(id).length),[1,1,0]);
 assert.equal(two.find(cleric[0].id).actionsRemaining,1);
 for(const [ids,cost] of [[['ally-1','ally-2'],1],[['ally-1'],2],[['ally-1','ally-1'],2],[['ally-1','far'],2]] as const)assert.notEqual(cast(cleric,'Infuse Vitality',1,ids,cost).status,'completed',ids.join()+' for '+cost);
 // An anthem reaches everyone on the caster's side in its area, companions too.
 const anthems=[resolveSpellEntry('Rallying Anthem',0,'occult',level),resolveSpellEntry('Triple Time',0,'occult',level),resolveSpellEntry('Valiant Anthem',6,'focus',level,true)],bard=table('Bard',anthems);
 assert.deepEqual(anthems.map(a=>compiledAllyArea(a)?.withSelf),[true,true,false]);
 const reached=(run:ReturnType<typeof cast>)=>[bard[0].id,'ally-1','ally-2','pet','far','foe'].map(id=>run.has(id).length),refresh=(state:readonly Combatant[])=>state.map((c,i)=>i?c:{...c,actionsRemaining:3,compositionUsedThisTurn:false});
 const rallying=cast(bard,'Rallying Anthem',0),ac=(c:Combatant)=>stackModifiers(liveCompiledModifiers(c,'ac')).total;
 assert.equal(rallying.status,'completed',rallying.why);
 assert.deepEqual(reached(rallying),[1,1,1,1,0,0]);
 assert.equal(ac(rallying.find('pet')),1);
 assert.notEqual(cast(rallying.after,'Triple Time',0).status,'completed','one composition a turn');
 // A new composition ends the last one for all of them.
 const quick=cast(refresh(rallying.after),'Triple Time',0);
 assert.equal(quick.status,'completed',quick.why);
 assert.deepEqual(reached(quick),[1,1,1,1,0,0]);
 assert.equal(ac(quick.find('ally-1')),0);
 // This one is no composition and names only the caster's allies.
 const valiant=cast(refresh(quick.after),'Valiant Anthem',6);
 assert.equal(valiant.status,'completed',valiant.why);
 assert.deepEqual(reached(valiant),[1,2,2,2,0,0]);
 assert.equal(stackModifiers(liveCompiledModifiers(valiant.find('pet'),'attack')).total,1);
 // One Sustain keeps a spell up for everyone it was cast on, and ends it for all of them.
 const defense=resolveSpellEntry("Domora's Defense",5,'arcane',level),guard=table('Cleric',[defense]),guarded=cast(guard,"Domora's Defense",5,['ally-1','ally-2','pet']);
 assert.equal(guarded.status,'completed',guarded.why);
 assert.deepEqual(compiledSustainChoices(guarded.after,guard[0].id),[],'nothing to Sustain on the turn it was cast');
 const nextTurn=guarded.after.map(c=>tickLiveCompiledEffects(c,[guard[0].id],'end')),choices=compiledSustainChoices(nextTurn,guard[0].id);
 assert.deepEqual(choices.map(c=>c.recipientName),['3 targets']);
 assert.equal(compiledSustainChoices(refreshLiveCompiledSustain(nextTurn,guard[0].id,choices[0])!,guard[0].id).length,0);
 const dropped=refreshLiveCompiledSustain(nextTurn,guard[0].id,choices[0],'disrupted')!;
 assert.deepEqual(['ally-1','ally-2','pet'].map(id=>dropped.find(c=>c.id===id)!.compiledEffects?.groups.length??0),[0,0,0]);
 // The caster picks how many actions to spend, and only from the counts the spell has.
 const blast=resolveSpellEntry('Qi Blast',3,'focus',level,true),burst=resolveSpellEntry('Psychic Outburst',5,'occult',level),rip=resolveSpellEntry('Rip the Spirit',5,'occult',level);
 assert.deepEqual([blast,burst,rip].map(s=>availableCastCosts(s,level)),[[1,2,3],[2,3],[1,2,3]]);
 assert.equal(resolveCastVariant(burst,1,level).ok,false);
 assert.deepEqual(([1,2,3] as const).map(n=>{const at=resolveCastVariant(rip,n,level);return at.ok&&[at.spell.targetType,at.spell.traits!.includes('concentrate')];}),[['singleEnemy',false],['singleEnemy',true],['emanation',true]]);
 const reaper=table('Bard',[rip]),torn=cast(reaper,'Rip the Spirit',5,['foe'],2);
 assert.equal(torn.status,'completed',torn.why);
 assert.equal(torn.find(reaper[0].id).actionsRemaining,1);
 // Like any other spell, one that a class grants from another tradition's list plays: The Oscillating Wave
 // and the Flames mystery both grant Blazing Bolt. A rank below the spell's own has no program to cast.
 assert.deepEqual((['arcane','occult','divine'] as const).map(t=>{const bolt=resolveSpellEntry('Blazing Bolt',2,t,level);return [bolt.manualOnly,availableCastCosts(bolt,level)];}),Array(3).fill([false,[1,2,3]]));
 assert.equal(resolveSpellEntry('Psychic Outburst',4,'occult',level).manualOnly,true);
 assert.equal(resolveSpellEntry('Qi Blast',1,'focus',3,true).manualOnly,true);
 assert.deepEqual(probeCasterSpells(reaper[0],undefined,o=>o.spell.name===rip.name).map(p=>p.issues),[[]]);
 // The headless probe casts them the same way.
 assert.deepEqual(probeCasterSpells(bard[0],undefined,o=>anthems.some(a=>a.name===o.spell.name)).map(p=>p.issues.filter(i=>!i.startsWith('bind:'))),[[],[],[]]);
 assert.deepEqual(probeCasterSpells(cleric[0],undefined,o=>o.spell.name==='Infuse Vitality').map(p=>p.issues.filter(i=>!i.startsWith('bind:'))),[[]]);
}
export function savePenaltyCases(){
 const footing=resolveSpellEntry('Equal Footing',1,'occult',level),state=table('Bard',[footing]);
 const speed=(c:Combatant)=>stackModifiers(liveCompiledModifiers(c,'all-speeds')).total;
 const slowed=cast(state,'Equal Footing',1,['foe'],undefined,0.5);
 assert.equal(slowed.status,'completed',slowed.why);
 assert.equal(speed(slowed.find('foe')),-15);
 assert.equal(slowed.find('foe').conditions.find(c=>c.name==='Clumsy')?.value,2);
 // A second cast on the same creature keeps its own clock and does not add up.
 const twice=cast(slowed.after.map((c,i)=>i?c:{...c,actionsRemaining:3}),'Equal Footing',1,['foe'],undefined,0.5);
 assert.equal(twice.status,'completed',twice.why);
 assert.equal(speed(twice.find('foe')),-15);
 // Only a creature faster than the caster can be chosen.
 assert.notEqual(cast(state.map(c=>c.id==='foe'?{...c,speedFt:20}:c),'Equal Footing',1,['foe']).status,'completed');
}
