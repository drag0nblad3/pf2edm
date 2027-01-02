// Headless execution of spells whose area its caster moves (slice 4.2). A real
// caster casts the spell and then, turn by turn, Sustains it: here and there,
// too far, out of range, twice in one round, or not at all. Where it may go, who
// saves again and with what result is worked out from the pinned text alone.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {compiledAreaSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {SUSTAIN_TERRAIN} from '../src/lib/rules/integration/terrainSustain';
import {temporaryDifficultTerrainCells} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {degreeOf,published,type PublishedRank,spanForCaster,spanOf} from './fuzz-spell-saves';

type Point={x:number;y:number};
const words=(html:string)=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
/** The sentences of a spell about Sustaining it to move its area. */
const moving=(doc:SourceDoc)=>words(doc.system.description.value).split(/(?<=[.!?]) /).filter(s=>/\bSustain\b/.test(s)&&/\bmove\b/.test(s)).join(' ');
/** "you can levitate the flame up to 10 feet": it flies, burning whoever it passes. */
const flight=(doc:SourceDoc)=>/you can levitate the \w+ up to (\d+) feet\. It then deals damage to each creature whose space it shared at any point during its flight/.exec(words(doc.system.description.value));
export const movesArea=(doc:SourceDoc):boolean=>!!moving(doc)||!!flight(doc);
/** Its results in four paragraphs, where the text says them another way. */
function results(doc:SourceDoc,rank:number,level:number):PublishedRank{
 const text=String(doc.system.description.value),four=(critical:string)=>'<p>Meets it.</p><p><strong>Critical Success</strong> Nothing.</p><p><strong>Success</strong> Takes half damage.</p><p><strong>Failure</strong> Takes full damage.</p><p><strong>Critical Failure</strong> Takes double damage'+critical+'.</p>';
 const also=/creatures that critically fail the save are (@UUID\[[^\]]*\]\{[^}]*\}) and are (@UUID\[[^\]]*\]) for 1 round/.exec(text);
 const value=also?four(' and is '+also[1]+' and '+also[2]+' for 1 round'):/<strong>Failure/.test(text)?text.replace(/As failure, but the creature takes double damage and is/,()=>'Takes double damage, is '+/<strong>Failure<\/strong> The creature takes full damage and is ([^<]*?)\.</.exec(text)![1]+' and is'):four('');
 return published({...doc,system:{...doc.system,description:{...doc.system.description,value}}},rank,level);
}
const show=(v:unknown)=>JSON.stringify(v),labels=['criticalFailure','failure','success','criticalSuccess'],health=5000,meId='comb-pc-caster';
/** Feet between two squares, every second diagonal counted twice. */
const feet=(a:Point,b:Point)=>{const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);return 5*(Math.max(dx,dy)+Math.floor(Math.min(dx,dy)/2));};
/** Whether a square is in a burst around the corner at the top left of `at`. */
const within=(at:Point,c:Point,size:number)=>{const dx=c.x>=at.x?c.x-at.x+1:at.x-c.x,dy=c.y>=at.y?c.y-at.y+1:at.y-c.y;return 5*(Math.max(dx,dy)+Math.floor(Math.min(dx,dy)/2))<=size;};

/** Whether the cast reaches the flier, one square up: ten feet of height from a point on
 * the ground, and five feet more of slant once it is two squares out. Lifted when aimed at. */
const reachesFlier=(at:Point,c:Point,size:number)=>c.x===at.x&&c.y===at.y||(within(at,c,5)?10<=size:within(at,c,size-5));

/** The harness's own tests change the document, never the entry. */
export function checkMovedAreaEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48):ReactionResult{
 const flies=flight(doc);
 if(flies)return checkFlight(entry,doc,random,Number(flies[1]),trials);
 const {system}=doc,text=words(system.description.value),told=moving(doc),base=Number(system.level.value),traits:string[]=system.traits.value,tradition=(system.traits.traditions?.[0]??'occult') as 'occult',cost=Number(system.time.value) as 1|2|3,save=system.defense.save.statistic as 'fortitude'|'reflex'|'will';
 const range=parseInt(system.range.value,10),size=Number(system.area.value),far=/up to (\d+) feet/.exec(told)?.[1],limit=far?Number(far):Infinity,leash=/within (?:the )?range/.test(told)?range:Infinity,minutes=/^(\d+) minute/.exec(system.duration.value)!;
 const wish=/\bIf you freeze\b/.test(text),again=/\bin the new area\b|another explosion/.test(told+text),free=!system.duration.sustained,atOnce=!/^On subsequent rounds/.test(told),calm=/doesn['’]t make them flee/.test(text),movedGrounded=/\bon the ground in the new area\b/.test(told+text),living=/\b[Ll]iving creatures?\b/.test(text),grounded=/to creatures on the ground/.test(text),hits=!wish&&!free;
 const difficult=/area(?: they fill)? is difficult terrain|make the area difficult terrain/.test(text),dc=30;
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:90,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),span=10-base,rank=base+trial%span,level=rank*2-1,wanted=trial%4,face=(trial*7)%20,natural=face+1,bonus=dc-10+[-15,-5,5,15][wanted]-roll(3);
  const fixed:RandomSource={next:()=>(face+.5)/20},rolled=(sides:number)=>Math.floor((face+.5)/20*sides)+1,label=entry.sourceId+' moved #'+trial+' rank '+rank+', '+natural+'+'+bonus;
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,rank,tradition,level,false);
   if(!spell||spell.manualOnly)throw Error('the game has no live spell');
   const saves={fortitude:-50,reflex:-50,will:-50,[save]:bonus} as Combatant['saves'],body=(id:string,at:Point,over:Partial<Combatant>)=>person({id,level:rank*2,currentHp:health,maxHp:health,saves,...at,actionsRemaining:3,speedFt:25,...over} as Partial<Combatant>);
   const home={x:30,y:20},aimed={x:home.x+roll(Math.min(range/5,22)-2),y:home.y+roll(5)-2},near=(at:Point)=>({x:at.x+roll(13)-6,y:at.y+roll(13)-6}),taken=new Set([home.x+','+home.y]);
   const spot=()=>{for(;;){const p=near(aimed),key=p.x+','+p.y;if(!taken.has(key)){taken.add(key);return p;}}};
   const me=body(meId,home,{sourceCharacterId:'caster',side:'pc',level,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]});
   const people=[me,body('foe',spot(),{side:'enemy'}),body('second',spot(),{side:'enemy'}),body('ally',spot(),{side:'pc'}),body('flier',spot(),{side:'enemy',zFt:5,conditions:[{name:'Flying'}] as never}),body('bones',spot(),{side:'enemy',traits:['undead']})],option=buildCastOptions(me).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const strike=(owner:string,round:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,defensiveWindows:true,outcomeWindows:true,nowSeconds:600+6*(round-1)});
   const start=initialCombatantSnapshot(people),request=compiledAreaSpellRequest('cast-'+trial,{actorId:meId,optionKey:option.key,rank,actionCost:cost},aimed,people,option.spell,strike(meId,1) as never);
   const cast=request&&executeCompiledEffectSpell(start,request,start.revision,strike(meId,1) as never,fixed,option.spell);
   if(cast?.status!=='completed')throw Error('a legal cast was refused: '+show(!cast?'no area':'issues' in cast?cast.issues:cast.status));
   accepted++;
   const table=results(doc,rank,level),degree=degreeOf(natural,natural+bonus,dc),outcome=table.degrees[degree];
   const total=table.damage.reduce((n,[formula])=>n+formula.split('+').reduce((m,t)=>{const [a,b]=t.split('d').map(Number);return m+(b?a*rolled(b):a);},0),0),dealt=outcome.half===1?Math.max(1,Math.floor(total/2)):total*outcome.half/2;
   let state=cast.snapshot.state as Combatant[],round=1,at:Point=aimed,used=!atOnce;
   const who=(id:string)=>state.find(c=>c.id===id)!,cleaned=()=>{state=state.map(c=>({...c,currentHp:health,actionsRemaining:3,conditions:c.conditions.filter(x=>x.name==='Flying'),compiledEffects:undefined}));};
   /** Everyone the area costs what the save says, and nobody else anything. */
   const verify=(now:readonly Combatant[],asks:boolean,later:boolean,when:string)=>{
    for(const c of now){
     const inside=c.id==='flier'&&!later?reachesFlier(at,c,size):within(at,c,size),met=asks&&inside&&!(living&&c.id==='bones')&&!((later?movedGrounded:grounded)&&c.id==='flier');
     if(health-c.currentHp!==(met?dealt:0))throw Error(when+': '+labels[degree]+' cost '+c.id+' '+(health-c.currentHp)+' HP, published '+(met?dealt:0));
     const has=Object.fromEntries(c.conditions.filter(x=>x.name!=='Flying').map(x=>[x.name,(x.value??'')+'/'+(spanOf(c,x,meId)??'')])),want=met?Object.fromEntries(Object.entries(outcome.conditions).map(([n,v])=>[n,c.id===meId?spanForCaster(v):v])):{};
     // Stunned in their own turn, the caster loses the action there and then.
     if(c.id===meId&&want.Stunned)delete want.Stunned;
     if(met&&later&&calm&&'Fleeing' in want){delete want.Fleeing;seen.add('no longer flees');}
     if(show(Object.entries(has).sort())!==show(Object.entries(want).sort()))throw Error(when+': '+labels[degree]+' gave '+c.id+' '+show(has)+', published '+show(want));
     if(met){seen.add(labels[degree]);if(c.id==='ally')seen.add('an ally');}
     if(!met&&asks&&within(at,c,size))seen.add('spared');
    }
    const cells=new Set((now.find(c=>c.id===meId)!.temporaryTerrain??[]).flatMap(z=>z.cells).map(c=>c.x+','+c.y));
    for(let x=0;x<90;x++)for(let y=0;y<41;y++)if(cells.has(x+','+y)!==within(at,{x,y},size))throw Error(when+': the area '+(cells.has(x+','+y)?'covers ':'leaves out ')+x+','+y);
    if((temporaryDifficultTerrainCells(now.flatMap(c=>c.temporaryTerrain??[]),encounter,tileMap).length>0)!==difficult)throw Error(when+': the ground is '+(difficult?'easy':'difficult'));
   };
   verify(state,hits,false,'the cast');
   for(;round<5;round++){
    for(let tries=0;tries<3;tries++){
     cleaned();
     const zone=who(meId).temporaryTerrain![0],step=()=>{const n=limit===Infinity?12:limit/5+1;return roll(2*n+1)-n;},kind=roll(6),to=kind===0?undefined:kind===1?at:{x:at.x+step(),y:at.y+step()},asks=kind===0?false:wish?!!roll(2):hits;
     const wrong=!roll(5)&&(kind===0||!wish)&&!(kind===0&&free),asked=wrong?!asks:asks;
     const legal=!used&&!wrong&&(to?to.x>=0&&to.y>=0&&to.x<90&&to.y<41&&feet(at,to)<=limit&&feet(who(meId),to)<=leash:!free),before=show(state);
     const r=dispatchCombatAction(initialCombatantSnapshot(state),{id:'sustain-'+trial+'-'+round+'-'+tries,actorId:meId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:{grantId:zone.id,...(to?{to:{...to}}:{}),...(asked?{asks:true}:{})}},0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'&&r.route.result.status==='completed';
     const what='round '+round+', to '+show(to??'nowhere')+' from '+show(at)+(asked?' asking':'')+(used?' again':'');
     if(done!==legal)throw Error(what+': '+(legal?'a legal Sustain was refused '+show(r.route.route==='resolver'&&'issues' in r.route.result?r.route.result.issues:''):'an illegal Sustain went through'));
     if(!done){
      if(show(r.snapshot.state)!==before)throw Error(what+': a refused Sustain changed something');
      seen.add(used?'once a round':wrong?'a save that is not its own':to&&feet(at,to)>limit?'too far to move':'out of range');continue;
     }
     state=r.snapshot.state as Combatant[];used=true;at=to??at;
     const dazed=asks&&within(at,who(meId),size)&&!!outcome.conditions.Stunned;
     if(who(meId).actionsRemaining!==2-Number(dazed))throw Error(what+': it did not cost one action');
     verify(state,asks,true,what);seen.add(to?'moved':'only Sustained');if(wish&&!asks&&to)seen.add('moved without freezing');
    }
    cleaned();
    // Not Sustained on its caster's turn, it is over as that turn ends.
    const kept=free||used&&!(round===1&&!atOnce)||round===1;
    for(const c of people){
     const ended=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+trial+'-'+round+'-'+c.id,c.id),{turnOwnerId:c.id,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,fixed);
     if(ended.status!=='completed')throw Error('round '+round+': the turn did not end '+show('issues' in ended?ended.issues.map(i=>i.message):ended.status));
     state=ended.snapshot.state as Combatant[];
     if(c.id===meId&&!!who(meId).temporaryTerrain?.length!==kept)throw Error('round '+round+': the area '+(kept?'ended early':'did not end'));
     cleaned();
    }
    used=false;
    if(!kept){seen.add('lapsed');break;}
   }
   if(who(meId).temporaryTerrain?.some(z=>z.duration.remaining>Number(minutes[1])*10))throw Error('it lasts too long');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=['moved','once a round',...(free?[]:['only Sustained',...(hits||wish?[...labels,'an ally']:[])]),...(wish?['moved without freezing']:['a save that is not its own']),...(limit<Infinity?['too far to move']:[]),...(limit===Infinity?['out of range']:[]),...(living||grounded?['spared']:[]),...(calm?['no longer flees']:[])];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures:failures.slice(0,4)};
}

/** A single square that is cast, then flown about: several times a round, past creatures and walls.
 * Each creature it meets saves against the printed damage, and is hurt only once in a round. */
function checkFlight(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,limit:number,trials:number):ReactionResult{
 const {system}=doc,base=Number(system.level.value),tradition=(system.traits.traditions?.[0]??'occult') as 'occult',cost=Number(system.time.value) as 1|2|3,save=system.defense.save.statistic as 'fortitude'|'reflex'|'will',range=parseInt(system.range.value,10),dc=30;
 if(system.area.type!=='square'||Number(system.area.value)!==5||!/can take damage from [^.]* only once per round/.test(words(system.description.value)))throw Error('unread flight');
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:40,gridHeight:24,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,failures:string[]=[],seen=new Set<string>(),key=(p:Point)=>p.x+','+p.y;
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),rank=base+trial%(10-base),level=rank*2-1,face=(trial*7)%20,natural=face+1,bonus=dc-10+[-15,-5,5,15][trial%4]-roll(3),label=entry.sourceId+' flown #'+trial+' rank '+rank+', '+natural+'+'+bonus;
  const fixed:RandomSource={next:()=>(face+.5)/20},rolled=(sides:number)=>Math.floor((face+.5)/20*sides)+1;
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,rank,tradition,level,false);
   if(!spell||spell.manualOnly)throw Error('the game has no live spell');
   const saves={fortitude:-50,reflex:-50,will:-50,[save]:bonus} as Combatant['saves'],body=(id:string,at:Point,over:Partial<Combatant>)=>person({id,level:rank*2,currentHp:health,maxHp:health,saves,...at,actionsRemaining:3,speedFt:25,...over} as Partial<Combatant>);
   const home={x:10,y:12},aimed={x:home.x+2+roll(range/5-2),y:home.y+roll(3)-1},taken=new Set([key(home)]);
   const spot=(near:number):Point=>{for(;;){const p={x:aimed.x+roll(2*near+1)-near,y:aimed.y+roll(2*near+1)-near};if(!taken.has(key(p))){taken.add(key(p));return p;}}};
   const me=body(meId,home,{sourceCharacterId:'caster',side:'pc',level,freeHands:2,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]});
   taken.add(key(aimed));
   const people=[me,body('foe',aimed,{side:'enemy'}),...['second','third','fourth'].map(id=>body(id,spot(2),{side:'enemy'})),body('ally',spot(2),{side:'pc'})],tileMap=new Map<string,never>();
   for(let i=roll(4);i>0;i--){const p=spot(2);tileMap.set(key(p),{...p,terrain:'wall'} as never);}
   const option=buildCastOptions(me).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const strike=(owner:string,round:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,defensiveWindows:true,outcomeWindows:true,nowSeconds:600+6*(round-1)});
   const start=initialCombatantSnapshot(people),request=compiledAreaSpellRequest('cast-'+trial,{actorId:meId,optionKey:option.key,rank,actionCost:cost},aimed,people,option.spell,strike(meId,1) as never);
   const cast=request&&executeCompiledEffectSpell(start,request,start.revision,strike(meId,1) as never,fixed,option.spell);
   // A wall between them can leave no line to the square.
   if(cast?.status!=='completed'){if(tileMap.size)continue;throw Error('a legal cast was refused: '+show(!cast?'no area':'issues' in cast?cast.issues:cast.status));}
   accepted++;
   const table=results(doc,rank,level),degree=degreeOf(natural,natural+bonus,dc),total=table.damage.reduce((n,[formula])=>n+formula.split('+').reduce((m,t)=>{const [a,b]=t.split('d').map(Number);return m+(b?a*rolled(b):a);},0),0),half=table.degrees[degree].half,dealt=half===1?Math.max(1,Math.floor(total/2)):total*half/2;
   let state=cast.snapshot.state as Combatant[],at:Point=aimed;
   const who=(id:string)=>state.find(c=>c.id===id)!,hurt=(now:readonly Combatant[])=>now.filter(c=>c.currentHp!==health).map(c=>c.id).sort();
   const heal=()=>{state=state.map(c=>({...c,currentHp:health,actionsRemaining:3}));},check=(when:string)=>{for(const c of state)if(c.currentHp!==health&&c.currentHp!==health-dealt)throw Error(when+': '+labels[degree]+' cost '+c.id+' '+(health-c.currentHp)+' HP, published '+dealt);seen.add(labels[degree]);};
   check('the cast');
   if(show(hurt(state))!==show(dealt?['foe']:[]))throw Error('the cast hurt '+show(hurt(state)));
   const burned=new Set(hurt(state));
   for(let round=1;round<4;round++){
    for(let tries=0;tries<4;tries++){
     heal();
     const zone=who(meId).temporaryTerrain![0],to={x:at.x+roll(7)-3,y:at.y+roll(7)-3},walled=(p:Point)=>tileMap.has(key(p));
     // Every way there in as few squares as can be, each step to a neighbor.
     const steps=Math.max(Math.abs(to.x-at.x),Math.abs(to.y-at.y));let ways:Point[][]=[[at]];
     for(let i=0;i<steps;i++)ways=ways.flatMap(w=>{const p=w[w.length-1];return [-1,0,1].flatMap(dx=>[-1,0,1].map(dy=>({x:p.x+dx,y:p.y+dy}))).filter(q=>!(q.x===p.x&&q.y===p.y)&&!walled(q)).map(q=>[...w,q]);}).filter(w=>{const p=w[w.length-1];return Math.max(Math.abs(to.x-p.x),Math.abs(to.y-p.y))<=steps-i-1;});
     const legal=feet(at,to)<=limit&&ways.length>0&&!walled(to),r=dispatchCombatAction(initialCombatantSnapshot(state),{id:'sustain-'+trial+'-'+round+'-'+tries,actorId:meId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:{grantId:zone.id,to,asks:true}},0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'&&r.route.result.status==='completed',what='round '+round+', '+show(at)+' to '+show(to);
     if(done!==legal)throw Error(what+': '+(legal?'a legal flight was refused '+show(r.route.route==='resolver'&&'issues' in r.route.result?r.route.result.issues:''):'an illegal flight went through'));
     if(!done){seen.add(feet(at,to)>limit?'too far':'walled off');continue;}
     state=r.snapshot.state as Combatant[];
     if(who(meId).actionsRemaining!==2)throw Error(what+': it did not cost one action');
     check(what);
     const met=ways.map(w=>people.filter(c=>w.some(p=>p.x===c.x&&p.y===c.y)).map(c=>c.id)),fresh=met.map(ids=>ids.filter(id=>dealt&&!burned.has(id)).sort()),foes=(ids:string[])=>ids.filter(id=>who(id).side==='enemy').length,now=hurt(state);
     if(!fresh.some(ids=>show(ids)===show(now)))throw Error(what+' hurt '+show(now)+', could have met '+show(fresh));
     if(foes(now)<Math.max(...fresh.map(foes)))throw Error(what+': it took a way past fewer foes');
     if(met.some(ids=>ids.some(id=>burned.has(id))))seen.add('once a round');
     if(now.some(id=>{const c=who(id);return c.x!==to.x||c.y!==to.y;}))seen.add('burned in passing');
     if(tries&&burned.size)seen.add('flown again');
     now.forEach(id=>burned.add(id));at=to;
     const cells=who(meId).temporaryTerrain![0].cells;
     if(cells.length!==1||key(cells[0])!==key(to))throw Error(what+': it is at '+show(cells));
    }
    heal();
    const kept=who(meId).temporaryTerrain![0].sustain?.spent===true||round===1;
    for(const c of people){
     const ended=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+trial+'-'+round+'-'+c.id,c.id),{turnOwnerId:c.id,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,fixed);
     if(ended.status!=='completed')throw Error('round '+round+': the turn did not end '+show('issues' in ended?ended.issues.map(i=>i.message):ended.status));
     state=ended.snapshot.state as Combatant[];
     if(hurt(state).length)throw Error('round '+round+': ending a turn in it hurt '+show(hurt(state)));
    }
    burned.clear();
    if(!who(meId).temporaryTerrain?.length!==!kept)throw Error('round '+round+': the area '+(kept?'ended early':'did not end'));
    if(!kept)break;
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...labels,'too far','walled off','once a round','burned in passing','flown again'];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures:failures.slice(0,4)};
}
