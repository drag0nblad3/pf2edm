// Headless execution of spells whose area stays (slice 4.2). A real caster
// casts the spell; then a foe walks in and out, an ally stands inside and the
// caster lives with it, through the live turn boundary, movement and Sustain,
// until the area is gone. Who must save, when, and with what result is worked
// out from the pinned text and numbers, never from the entry or its reader.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {compiledAreaSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {dismissTerrainRequest,sustainTerrainRequest} from '../src/lib/rules/integration/terrainSustain';
import {terrainConcealmentZones} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveCastVariant} from '../src/lib/rules/integration/spellCastVariants';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {checkHoldingAreaEntry,holdsInArea} from './fuzz-holding-areas';
import {checkMovedAreaEntry,movesArea} from './fuzz-moved-areas';
import {checkRepeatedAreaEntry,repeatsArea} from './fuzz-repeated-areas';
import {countedDocs,degreeOf,penaltiesOf,published,type PublishedRank,spanForCaster,spanOf} from './fuzz-spell-saves';

type Moment='enter'|'start'|'end';
interface Timing {on:Moment[];initial:boolean;once?:'turn'|'round'|'entry';enemies:boolean;apart:boolean;difficult:boolean;hides:boolean;dismissible:boolean;/** Who shrugs it off, by a damage type. */spares?:string;rounds:number;sustained:boolean;brief:boolean}
const words=(html:string)=>html.replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
function timing(doc:SourceDoc):Timing{
 const text=words(doc.system.description.value),meeting=text.split(/(?<=[.!?]) /).filter(s=>/\b(?:start|begin|end)(?:s|n?ing)? (?:its|their) turn/.test(s)).join(' '),length=/^(\d+) (round|minute)/.exec(doc.system.duration.value);
 const briefTerrain=!length&&/until the start of your next turn, making the area difficult terrain\./i.test(text);
 const once=/only once per (turn|round)/.exec(text)?.[1] as 'turn'|'round'|undefined;
 return {on:[...(/\benter(?:s|ing)?\b/.test(meeting)?['enter' as const]:[]),...(/\b(?:start|begin)(?:s|ing)? (?:its|their) turn/.test(meeting)?['start' as const]:[]),...(/\bend(?:s|ing)? (?:its|their) turn/.test(meeting)?['end' as const]:[])],
  initial:briefTerrain||/when (?:it['’]s created|you cast the spell)/i.test(meeting)||/When you Cast the Spell, a burst/.test(text),...(/isn['’]t immune to (\w+) damage/.test(meeting)?{spares:/isn['’]t immune to (\w+) damage/.exec(meeting)![1]}:{}),...(once?{once}:/first time an? \w+ enters [\w ]+ each round/.test(meeting)?{once:'entry' as const}:{}),
  enemies:/\ban enemy\b/.test(meeting),apart:/other than you/.test(meeting)||JINXES.test(text),difficult:/(?:The (?:area|mud) (?:is|becomes)|making the area|All surfaces in the area are) difficult terrain\b/.test(text),hides:/become Concealed, and all creatures outside|with the effect of Mist\.|has the effects of Mist\b/.test(text),dismissible:/You can Dismiss (?:the|this) \w+\./.test(text),
  rounds:length?Number(length[1])*(length[2]==='minute'?10:1):1,sustained:doc.system.duration.sustained===true,brief:/ this turn\./.test(text)};
}
const CONTINUES=/ Any creature that ends its turn in the storm takes @Damage\[\(floor\(@item\.level\/(\d+)\)\)\[\w+\]\] damage\./;
/** "On a failure, it takes a –10-foot circumstance penalty to its Speeds …, and on a critical failure, it's also Immobilized for 1 round." */
const ENTANGLES=/ On a failure, it takes a –(\d+)-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it's also (@UUID\[[^\]]*\.Immobilized\]) for 1 round\./;
/** "On a failure, it takes a –10-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it is also knocked Prone." */
const SLOWS_IN_AREA=/ On a failure, it takes a –(\d+)-foot circumstance penalty to its Speeds until it leaves the area, and on a critical failure, it is also knocked (@UUID\[[^\]]*\.Prone\])\./;
/** "Must succeed at a Will save or roll twice on their first attack roll that round and take the lower result. … a failure … takes 1d6 void damage." */
const JINXES=/ or roll twice on their first attack roll that round and take the lower result\. If an attack roll modified in this way results in a failure, the creature that rolled the failed attack takes (\d+)(d\d+) (\w+) damage\./;
function jinxAt(doc:SourceDoc,rank:number):{formula:string;type:string}|undefined{
 const said=JINXES.exec(words(doc.system.description.value)),up=/Heightened \(\+(\d+)\) The \w+ damage dealt on a failure increases by (\d+)d/.exec(words(doc.system.description.value));
 return said?{formula:Number(said[1])+(up?Math.floor((rank-doc.system.level.value)/Number(up[1]))*Number(up[2]):0)+said[2],type:said[3]}:undefined;
}
/** "Must succeed at a save or become dazzled for 1 round (or blinded for 1 round on a critical failure)", as two results. */
function result(doc:SourceDoc,rank:number,level:number):PublishedRank{
 // Without a save everyone takes it whole.
 if(!doc.system.defense){
  const parts=Object.values(doc.system.damage??{}) as {formula:string;type:string}[],up=doc.system.heightening,[count,sides]=(parts[0]?.formula??'0d0').split('d').map(Number),whole={half:2,conditions:{},persistent:[],pushed:0};
  const more=up?Math.floor((rank-doc.system.level.value)/up.interval)*parseInt(Object.values(up.damage as Record<string,string>)[0],10):0;
  return {damage:parts.length?[[(count+more)+'d'+sides,parts[0].type]]:[],degrees:[whole,whole,whole,whole]} as unknown as PublishedRank;
 }
 if(jinxAt(doc,rank)){
  const none={half:0,conditions:{},persistent:[],pushed:0},jinxed={...none,conditions:{'Jinxed Attack':'/its start'}};
  return {damage:[],degrees:[jinxed,jinxed,none,none]} as unknown as PublishedRank;
 }
 const held=ENTANGLES.exec(doc.system.description.value);
 if(held){
  const read=published({...doc,system:{...doc.system,description:{...doc.system.description,value:'<p>Meets it.</p><p><strong>Success</strong> Nothing.</p><p><strong>Failure</strong> Nothing.</p><p><strong>Critical Failure</strong> Becomes '+held[2]+' for 1 round.</p>'}}},rank,level);
  return {...read,degrees:read.degrees.map((d,i)=>i<2?{...d,conditions:{...d.conditions,'Escape-bound Speed Penalty':'/'}}:d)} as PublishedRank;
 }
 const slowedArea=SLOWS_IN_AREA.exec(doc.system.description.value);
 if(slowedArea){
  const read=published({...doc,system:{...doc.system,description:{...doc.system.description,value:'<p>Meets it.</p><p><strong>Success</strong> Nothing.</p><p><strong>Failure</strong> Nothing.</p><p><strong>Critical Failure</strong> Becomes '+slowedArea[2]+'.</p>'}}},rank,level);
  return {...read,degrees:read.degrees.map((d,i)=>i<2?{...d,conditions:{...d.conditions,'Speed Penalty':'/'}}:d)} as PublishedRank;
 }
 const short=/must succeed at an? \w+ (?:save|saving throw) or become ((?:@UUID\[[^\]]*\]|[^.(@])+)(?: ?\(or ((?:@UUID\[[^\]]*\]|[^.()@])+) on a critical failure\))?\./.exec(doc.system.description.value);
 // The save of a cloud that says "with a Fortitude save" has its own results below; anything unpublished here is manual.
 const text=String(doc.system.description.value),also=/ damage with a basic \w+ save\. A creature that fails its save is also ((?:@UUID\[[^\]]*\](?:\{[^}]*\})?))( for \d+ \w+) \(((?:@UUID\[[^\]]*\](?:\{[^}]*\})?)) on a critical failure\)( and [^.]*)\./.exec(text);
 const value=also?'<p>Meets it.</p><p><strong>Critical Success</strong> Nothing.</p><p><strong>Success</strong> Takes half damage.</p><p><strong>Failure</strong> Takes full damage, is '+also[1]+also[2]+also[4]+'.</p><p><strong>Critical Failure</strong> Takes double damage, is '+also[3]+also[2]+also[4]+'.</p>'
  :short?'<p>Meets it.</p><p><strong>Success</strong> Nothing.</p><p><strong>Failure</strong> Becomes '+short[1]+'.</p><p><strong>Critical Failure</strong> Becomes '+(short[2]??short[1])+'.</p>'
  :text.replace(CONTINUES,'').replace(/ When a metal creature takes damage[^@]*@Template\[[^\]]*\]\), and the creature starts to rust, taking @Damage\[(?:[^[\]]|\[[^\]]*\])*\] damage\./,'');
 return published({...doc,system:{...doc.system,description:{...doc.system.description,value}}},rank,level);
}
const show=(v:unknown)=>JSON.stringify(v),labels=['criticalFailure','failure','success','criticalSuccess'],health=5000,row=20,meId='comb-pc-caster';

/** Everything a lasting area does: those who meet it, and where its caster moves it.
 * The harness's own tests change the document, never the entry. */
export function checkSpellAreaEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48):ReactionResult{
 const docs=countedDocs(doc);
 if(docs.length>1){
  if(entry.actions.map(a=>a.costs[0].amount).join()!==docs.map(d=>d.system.time.value).join())return {trials:0,accepted:0,disrupted:0,gaps:[],failures:[entry.sourceId+': it can be cast with other counts of actions']};
  const each=docs.map(d=>checkMetArea(entry,d,random,trials));
  return {trials:each.reduce((n,r)=>n+r.trials,0),accepted:each.reduce((n,r)=>n+r.accepted,0),disrupted:0,gaps:[...new Set(each.flatMap(r=>r.gaps))],failures:each.flatMap(r=>r.failures).slice(0,4)};
 }
 if(holdsInArea(doc))return checkHoldingAreaEntry(entry,doc,random,trials);
 if(repeatsArea(doc))return checkRepeatedAreaEntry(entry,doc,random,trials);
 const met=timing(doc).on.length||!movesArea(doc)?checkMetArea(entry,doc,random,trials):undefined,moved=movesArea(doc)?checkMovedAreaEntry(entry,doc,random,Math.max(32,trials)):undefined;
 return met&&moved?{trials:met.trials+moved.trials,accepted:met.accepted+moved.accepted,disrupted:0,gaps:[...met.gaps,...moved.gaps],failures:[...met.failures,...moved.failures].slice(0,4)}:(met??moved)!;
}
function checkMetArea(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials:number):ReactionResult{
 const {system}=doc,when=timing(doc),base=Number(system.level.value),traits:string[]=system.traits.value,focus=traits.includes('focus'),tradition=(system.traits.traditions?.[0]??'divine') as 'occult',cost=Number(system.time.value) as 1|2|3;
 const shape=system.area.type as 'burst'|'cone'|'line'|'emanation',reach=shape==='burst'?parseInt(system.range.value,10):0,save=system.defense?.save.statistic as 'fortitude'|'reflex'|'will'|undefined,dc=30,continues=CONTINUES.exec(system.description.value);
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:140,gridHeight:41,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),span=11-base,rank=base+trial%span,level=rank*2-1,wanted=trial%4,face=(trial*7)%20,natural=face+1,bonus=dc-10+[-15,-5,5,15][wanted]-roll(3);
  const squares=(system.area.value+(system.heightening?.type==='interval'&&system.heightening.area?Math.floor((rank-base)/system.heightening.interval)*system.heightening.area:0))/5;
  const fixed:RandomSource={next:()=>(face+.5)/20},rolled=(sides:number)=>Math.floor((face+.5)/20*sides)+1,actions=roll(6)?3:roll(cost),far=shape==='burst'&&!roll(8),spent=!roll(8),lazy=when.sustained&&!roll(3),higher=!roll(4),spared=!!when.spares&&!roll(3),airborne=shape==='burst'&&!!save&&!roll(3);
  const label=entry.sourceId+' #'+trial+' rank '+rank+', '+natural+'+'+bonus+(lazy?', not Sustained':'')+(actions<3?', '+actions+' actions':'')+(far?', far':'')+(spent?', nothing left':'');
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,focus?base:rank,focus?'focus':tradition,level,focus);
   if(!spell||spell.manualOnly)throw Error('the game has no live spell');
   const saves={fortitude:-50,reflex:-50,will:-50,...(save?{[save]:bonus}:{})} as Combatant['saves'],body=(id:string,over:Partial<Combatant>)=>person({id,level:higher?rank*2+1:rank*2,currentHp:health,maxHp:health,saves,y:row,actionsRemaining:3,speedFt:25,...over} as Partial<Combatant>);
   // The caster stands at 5. A burst lies over them now and then.
   const near=shape==='burst'&&!roll(2),aim=far?5+reach/5+squares+2:near?Math.max(squares,7+roll(Math.max(1,squares-2))):Math.min(5+reach/5,Math.max(squares,5+squares+3)),low=shape==='burst'?aim-squares:shape==='line'||shape==='cone'?6:5-squares,high=shape==='burst'?aim+squares-1:shape==='line'||shape==='cone'?5+squares:5+squares;
   const inside=(c:{x:number;y:number})=>c.x>=low&&c.x<=high,me=body(meId,{sourceCharacterId:'caster',side:'pc',level,x:5,actionsRemaining:actions,freeHands:2,
    spellcasters:[{name:'Fuzz',tradition:focus?'arcane':tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:dc,slotsMax:{[rank]:2},slotsUsed:spent&&!focus?{[rank]:2}:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile],focusPointsCurrent:focus&&!spent?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[]});
   const people=[me,body('foe',{side:'enemy',x:high+roll(2)}),body('ally',{side:'pc',...(spared?{immunities:[when.spares!]}:{}),...(airborne?{zFt:5}:{}),...(shape==='line'||shape==='cone'?{x:high-6}:{x:high-2,y:row-1})}),body('outside',{side:'enemy',x:high+10})],option=buildCastOptions({...me,focusPointsCurrent:focus?2:0}).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const chosen=resolveCastVariant(option.spell,cost,level),castSpell=chosen.ok?chosen.spell:option.spell;
   const strike=(owner:string,round:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner,defensiveWindows:true,outcomeWindows:true,nowSeconds:600+6*(round-1)});
   const start=initialCombatantSnapshot(people),request=compiledAreaSpellRequest('cast-'+trial,{actorId:meId,optionKey:option.key,rank:focus?option.defaultRank??option.spell.rank:rank,actionCost:cost},shape==='emanation'?undefined:shape==='line'||shape==='cone'?{x:6,y:row}:{x:aim,y:row},people,castSpell,strike(meId,1) as never);
   const cast=request&&executeCompiledEffectSpell(start,request,start.revision,strike(meId,1) as never,fixed,castSpell),top=rank===10&&!focus,legal=actions>=cost&&!far&&!spent&&!top;
   if((cast?.status==='completed')!==legal)throw Error(legal?'a legal cast was refused: '+show(!cast?'no area':'issues' in cast?cast.issues:cast.status):'an illegal cast went through');
   for(const [is,name] of [[actions<cost,'too few actions'],[far,'too far'],[spent,'nothing left']] as const)if(is)seen.add(name);
   if(cast?.status!=='completed'){if(cast&&show(cast.snapshot.state)!==show(start.state))throw Error('a refused cast changed something');continue;}
   accepted++;
   const table=result(doc,rank,level),degree=Math.min(3,degreeOf(natural,natural+bonus,dc)+(traits.includes('incapacitation')&&higher?1:0)),outcome=table.degrees[degree];
   const total=table.damage.reduce((n,[formula])=>n+formula.split('+').reduce((m,t)=>{const [a,b]=t.split('d').map(Number);return m+(b?a*rolled(b):a);},0),0),dealt=!total||!outcome.half?0:outcome.half===1?Math.max(1,Math.floor(total/2)):total*outcome.half/2;
   const lingers=!continues?undefined:Math.floor(rank/Number(continues[1]));
   // Bookkeeping by the text alone.
   const asked=new Map<string,string>();
   let state=cast.snapshot.state as Combatant[],round=1,owner=meId,up=true,starts=0,endsSince=0;
   const who=(id:string)=>state.find(c=>c.id===id)!;
   const must=(id:string,moment:Moment)=>{
    const c=who(id);
    if(!up||!when.on.includes(moment)||id===meId&&(when.apart||shape==='emanation'&&moment==='enter')||when.enemies&&c.side==='pc'||spared&&id==='ally')return false;
    const key=!when.once||when.once==='entry'&&moment!=='enter'?undefined:when.once==='turn'?round+owner:String(round);
    if(key&&asked.get(id)===key){seen.add('asked only once');return false;}
    if(key)asked.set(id,key);
    return true;
   };
   const cleaned=()=>{state=state.map(c=>({...c,currentHp:health,actionsRemaining:3,conditions:[],compiledEffects:undefined}));};
   const verify=(now:Combatant[],events:readonly {type:string;targetIds:readonly string[];data:Record<string,unknown>}[],expected:readonly string[],text:string)=>{
    const got=events.filter(e=>e.type==='check.degree'&&e.data.aura===entry.sourceId).map(e=>e.targetIds[0]);
    if(save&&show([...got].sort())!==show(lingers?[]:[...expected].sort()))throw Error(text+': '+show(got)+' had to save, by the text '+show(expected));
    for(const e of events)if(e.type==='check.degree'&&e.data.aura===entry.sourceId&&(e.data.degree!==labels[degree]||e.data.dc!==dc))throw Error(text+': '+e.data.degree+' against '+e.data.dc);
    for(const c of now){
     const met=expected.filter(id=>id===c.id).length;
     if(health-c.currentHp!==met*(lingers??dealt))throw Error(text+': '+labels[degree]+' cost '+c.id+' '+(health-c.currentHp)+' HP, published '+met*(lingers??dealt));
     const has=Object.fromEntries(c.conditions.map(x=>[x.name,(x.value??'')+(when.brief?'':'/'+(spanOf(c,x,meId)??''))])),want=met&&!lingers?Object.fromEntries(Object.entries(outcome.conditions).map(([n,v])=>[n,when.brief?v.split('/')[0]:c.id===meId?spanForCaster(v):v])):{};
     if(show(has)!==show(want))throw Error(text+': '+labels[degree]+' gave '+c.id+' '+show(has)+', published '+show(want));
     const slowed=ENTANGLES.exec(doc.system.description.value);
     for(const x of slowed?c.conditions:[])if(x.spellDC!==dc||!x.escapeBound||(x.name==='Immobilized'?undefined:-Number(slowed![1]))!==x.conditionSpeedPenaltyFt)throw Error(text+': '+x.name+' is not what an Escape against '+dc+' ends');else if((x.name!=='Immobilized')!==!!x.endsOutsideArea)throw Error(text+': '+x.name+' does not end as published');
     const areaSlowed=SLOWS_IN_AREA.exec(doc.system.description.value);
     for(const x of areaSlowed?c.conditions.filter(k=>k.name==='Speed Penalty'):[])if(x.escapeBound||!x.endsOutsideArea||!x.penalizesAllSpeeds||x.conditionSpeedPenaltyFt!==-Number(areaSlowed![1]))throw Error(text+': Speed Penalty did not match published area slow');
     for(const x of c.conditions)if(x.attackMisfortune&&show(x.attackMisfortune)!==show(jinxAt(doc,rank)))throw Error(text+': a failed attack costs '+show(x.attackMisfortune)+', published '+show(jinxAt(doc,rank)));
     if(/confused actions never include harming you/.test(doc.system.description.value)){
      const conf=c.conditions.find(x=>x.name==='Confused');
      if(conf&&(!conf.sparesOrigin||conf.sourceId!==meId))throw Error(text+': Confused did not spare its caster');
     }
     if(/spiritsense can['’]t use that imprecise sense while it['’]s dazzled in this way/.test(doc.system.description.value)){
      const dazz=c.conditions.find(x=>x.name==='Dazzled');
      if(dazz&&!!dazz.suppressesSpiritsense!==(degree<2))throw Error(text+': Dazzled spiritsense suppression mismatch for '+labels[degree]);
     }
     const held=penaltiesOf(c,meId),due=met&&!lingers?(outcome.penalties??[]).map(p=>c.id===meId?p.replace('its own turn','1'):p):[];
     if(show(held)!==show(due))throw Error(text+': '+labels[degree]+' left '+c.id+' with '+show(held)+', published '+show(due));
     if(met&&lingers)seen.add('went on');
     if(met&&!lingers){seen.add(labels[degree]);if(when.brief&&want.Slowed&&c.actionsRemaining!==3-Number(want.Slowed))throw Error(text+': Slowed left '+c.actionsRemaining+' actions');}
    }
   };
   // What the cast itself does.
   for(const c of state.filter(c=>c.id!=='outside')){
    const met=when.initial&&inside(c)&&!(when.apart&&c.id===meId)&&!(when.enemies&&c.side==='pc');
    if(health-c.currentHp!==(met?dealt:0))throw Error('the cast cost '+c.id+' '+(health-c.currentHp)+' HP');
    if(met)seen.add(labels[degree]);
   }
   if((terrainConcealmentZones(state).length>0)!==when.hides)throw Error(when.hides?'it hides nobody':'it hides creatures');
   const reached=(who(meId).temporaryTerrain??[]).flatMap(z=>z.cells).filter(c=>c.y===row).map(c=>c.x);
   if(shape!=='emanation'&&(Math.min(...reached)!==low||Math.max(...reached)!==high))throw Error('the area runs from '+Math.min(...reached)+' to '+Math.max(...reached)+', published '+low+' to '+high);
   const step=(id:string,to:number)=>{
    const a=who(id),geometry={encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(id,round),movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:id}} as unknown as GroundGeometry,path:string[]=[];
    for(let x=a.x;x!==to;x+=Math.sign(to-x))path.push(x+','+row);
    const r=dispatchCombatAction(initialCombatantSnapshot(state),moveRequest('walk-'+trial+'-'+round,id,'stride',to,row,[...path,to+','+row]),0,geometry,fixed);
    return r.route.route==='resolver'&&(r.route.result.status==='completed'||r.route.result.status==='disrupted')?{state:r.snapshot.state as Combatant[],events:r.route.result.receipt!.events}:undefined;
   };
   for(let turn=0;turn<48&&(up||turn%4);turn++){
    cleaned();
    const c=who(owner),text='round '+round+', '+owner;
    if(owner===meId&&up&&round===2){
     const zone=c.temporaryTerrain?.[0];
     if(zone){
      const wantDismiss=when.dismissible&&trial%3===1,probeNonDismiss=!when.dismissible&&trial===0;
      if(wantDismiss||probeNonDismiss){
       const r=dispatchCombatAction(initialCombatantSnapshot(state),dismissTerrainRequest('dismiss-'+trial+'-'+round,meId,zone.id),0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'?r.route.result:undefined;
       if(wantDismiss){
        if(done?.status!=='completed'||(r.snapshot.state as Combatant[]).find(x=>x.id===meId)!.actionsRemaining!==2||((r.snapshot.state as Combatant[]).find(x=>x.id===meId)!.temporaryTerrain?.length??0)!==0)throw Error(text+': Dismiss failed '+show(done&&'issues' in done?done.issues:''));
        state=r.snapshot.state as Combatant[];up=false;seen.add('Dismissed');cleaned();
       }else if(done?.status==='completed')throw Error(text+': a non-dismissible area was Dismissed');
      }
     }
    }
    if(owner===meId&&when.sustained&&up&&round>1){
     const zone=c.temporaryTerrain?.[0],lapse=lazy&&round>3;
     if(!zone)throw Error(text+': the area is gone');
     if(!lapse){
      const r=dispatchCombatAction(initialCombatantSnapshot(state),sustainTerrainRequest('sustain-'+trial+'-'+round,meId,zone.id),0,{encounter,tileMap,nowSeconds:600+6*(round-1),strike:strike(meId,round)} as unknown as GroundGeometry,fixed),done=r.route.route==='resolver'?r.route.result:undefined;
      if(done?.status!=='completed'||who(meId).actionsRemaining!==3||(r.snapshot.state as Combatant[]).find(x=>x.id===meId)!.actionsRemaining!==2)throw Error(text+': a Sustain was refused '+show(done&&'issues' in done?done.issues:''));
      state=r.snapshot.state as Combatant[];endsSince=0;verify(state,done.receipt!.events as never,[],text+' Sustains');seen.add('Sustained');cleaned();
     }
    }
    if(owner==='foe'||owner===meId&&shape==='emanation'&&!roll(3)){
     for(let n=roll(5);n>0;n--){
      const from=who(owner).x,to=owner===meId?from:from+(from>high+1?-1:from<high-1?1:roll(2)?1:-1);
      if(to===from||owner!==meId&&to===who(meId).x)break;
      const was=inside({x:from,y:row}),now=inside({x:to,y:row}),r=step(owner,to);
      if(!r)throw Error(text+': a step was refused '+from+'>'+to);
      state=r.state;verify(state,r.events as never,now&&!was&&must(owner,'enter')?[owner]:[],text+' steps '+(now?was?'inside':'in':was?'out':'outside'));
      if(now&&!was)seen.add('walked in');
      cleaned();
     }
    }
    // Twenty-five feet reach three squares of difficult ground? They do not.
    if(owner==='foe'&&up&&high-2>5&&who('foe').x===high+1){const free=step('foe',high-2);if(!!free===when.difficult)throw Error(text+(when.difficult?': the ground is not difficult':': the ground is difficult'));}
    const leaving=owner,index=people.findIndex(p=>p.id===owner),next=people[(index+1)%people.length].id;
    // An area its caster let go is over as their turn ends.
    if(owner===meId){endsSince++;if(when.sustained&&endsSince>1&&up){up=false;seen.add('lapsed');}}
    const expected=inside(who(leaving))&&must(leaving,'end')?[leaving]:[];
    const ended=executeEndTurn(initialCombatantSnapshot(state),endTurnRequest('end-'+trial+'-'+turn,owner),{turnOwnerId:owner,round,encounterId:encounter.id,encounterStartSeconds:600,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:[],darknessZones:[]}} as never,0,fixed);
    if(ended.status!=='completed')throw Error(text+': the turn did not end '+show('issues' in ended?ended.issues.map(i=>i.message):ended.status));
    owner=next;if(owner===meId){round++;starts++;if(starts>=when.rounds&&up){up=false;seen.add('ran out');}}
    if(inside(who(owner))&&must(owner,'start'))expected.push(owner);
    state=ended.snapshot.state as Combatant[];verify(state,ended.receipt.events as never,expected,text+' ends its turn');
    if((who(meId).temporaryTerrain?.length??0)!==Number(up))throw Error(text+': the area '+(up?'ended early':'did not end'));
   }
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...(save?labels:[]),'too few actions','nothing left','ran out',...(shape==='burst'?['too far']:[]),...(when.on.includes('enter')?['walked in']:[]),...(when.once?['asked only once']:[]),...(continues?['went on']:[]),...(when.sustained?['Sustained','lapsed']:[]),...(when.dismissible?['Dismissed']:[])];
 return {trials:ran,accepted,disrupted:0,gaps:failures.length?[]:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures:failures.slice(0,4)};
}
