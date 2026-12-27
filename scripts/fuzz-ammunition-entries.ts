// Headless execution of compiled special ammunition (slice 2.3). A shooter
// activates the piece, shoots it and answers every prompt; the same dice also
// play the Strike with ordinary ammunition. What the piece did is compared
// with what its pinned text prints, read here by separate patterns.
import {lookupEquipment,lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {activateAmmunitionRequest} from '../src/lib/rules/integration/ammunitionActivation';
import {specialAmmunitionStock} from '../src/lib/rules/effects/compiledAmmunition';
import type {CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,ConsumableItem} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the pieces of 2026-12-24 print, one pattern for each. */
function printedMore(text:string){
 const m=(r:RegExp)=>r.exec(text),n=Number,words:Record<string,number>={two:2,three:3,four:4},extra=m(/deals (two|three|four) additional weapon damage dice and is deadly d(\d+)/),row=(name:string)=>new RegExp('(?:^|[.] )'+name+' ([^.]*)[.]').exec(text)?.[1]??'';
 const strike=m(/struck by a bolt of lightning that deals @Damage\[(\d+)d(\d+)/),metal=m(/\+(\d) circumstance bonus to attack rolls against such targets/),bleed=m(/weakness (\d) to persistent bleed damage/),ooze=m(/a -(\d+)-foot penalty to Speed and .*?Escaping \(DC (\d+)\)|a -(\d+)-foot penalty to Speed and/),escape=m(/Escap(?:e|ing)\}? ?\(DC (\d+)\)|\(DC (\d+)\) the sticky foam/);
 return {becomes:m(/deals (acid) damage instead|takes (cold) damage instead|deals nonlethal (bludgeoning) damage/)?.slice(1).find(Boolean),
  ...(extra?{extra:words[extra[1]],deadly:n(extra[2])}:{}),...(metal?{metal:n(metal[1])}:{}),...(bleed?{bleed:n(bleed[1])}:{}),...(strike?{bolt:strike.slice(1).map(n)}:{}),
  ...(ooze?{ooze:{feet:n(ooze[1]??ooze[3]),dc:n(escape?.[1]??escape?.[2])}}:{}),
  tendrils:/exudes tendrils/.test(text),fright:/visions of their own failures/.test(text)?['Success','Failure','Critical Failure'].map(d=>n(/(\d)/.exec(row(d))?.[1]??0)):undefined,sleepy:/deals no damage, but a living creature/.test(text),
  bola:/Compare the attack roll to the target's Reflex DC/.test(text),flash:/flares with an aura of bright light/.test(text),rubble:/ground in the area becomes difficult terrain/.test(text),spells:n(m(/a -(\d) status penalty to spell attack rolls and spell DCs/)?.[1]??0),sparks:/spews sparks for 1 minute/.test(text)};
}
/** What the printed text says, by patterns that share nothing with the compiler. */
export function printedAmmunition(doc:SourceDoc){
 const text=String(doc.system.description.value).replace(/@UUID\[[^\]]*\](?:\{([^}]*)\})?/g,(_,label)=>label??'').replace(/<[^>]+>/g,' ').replace(/–/g,'-').replace(/\s+/g,' '),m=(r:RegExp)=>r.exec(text),n=Number;
 const persistent=m(/(\d+(?:d\d+)?) persistent (\w+)/)??m(/@Damage\[(\d+d\d+)\[persistent,(\w+)\]\]/),splash=m(/(\d+) (?:cold )?splash/),runes=m(/is a \+(\d) (greater |major )?striking/),save=m(/@Check\[(\w+)\|dc:(\d+)/),burst=m(/@Damage\[(\d+)d(\d+)\[(\w+)\]/),radius=m(/distance:(\d+)/)??m(/within (\d+) feet/);
 return {
  ...(persistent?{persistent:{formula:persistent[1],type:persistent[2]}}:{}),...(splash?{splash:n(splash[1])}:{}),
  ...(runes?{runes:{potency:n(runes[1]),striking:runes[2]?.startsWith('major')?3:runes[2]?2:1}}:{}),
  ...(save?{save:{save:save[1],dc:n(save[2])}}:{}),...(burst&&radius?{area:{dice:n(burst[1]),sides:n(burst[2]),type:burst[3]}}:{}),...(radius?{radius:n(radius[1])}:{}),
  burst:/@Template\[burst/.test(text),excludes:/not including the target/.test(text),bane:/matching the selected type/.test(text),
  vitality:m(/additional (\d+)d(\d+) vitality/)?.slice(1).map(n),bludgeons:/deals bludgeoning damage instead/.test(text),push:n(m(/pushes the target (\d+) feet/)?.[1]??0),
  slowed:/slowed 1 for 1 minute/.test(text),scatter:m(/pushed (\d+) feet from the target \((\d+) feet/)?.slice(1).map(n),
  ...printedMore(text),
  hold:m(/a -(\d+)-foot circumstance penalty to its Speeds/)?.[1],escape:n(m(/Escapes\}? against a DC of (\d+)/)?.[1]??0)};
}
const average=(f:string)=>{const m=/^(\d+)d(\d+)$/.exec(f);return m?Number(m[1])*(Number(m[2])+1)/2:Number(f);};
const person=(over:Partial<Combatant>)=>({side:'enemy',level:5,size:'Medium',y:5,zFt:0,currentHp:900,maxHp:900,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:18,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:14,reflex:14,will:14},traits:[],...over}) as Combatant;
/** One published weapon per ammunition kind. */
export const shooters:readonly {name:string;group:string;reload:number;hands:1|2;kinds:readonly string[]}[]=[
 {name:'Shortbow',group:'bow',reload:0,hands:1,kinds:['any','arrows']},{name:'Crossbow',group:'crossbow',reload:1,hands:2,kinds:['any','bolts']},
 {name:'Flintlock Pistol',group:'firearm',reload:1,hands:1,kinds:['any','rounds']},{name:'Sling',group:'sling',reload:1,hands:1,kinds:['any','sling-bullets']}];
export function checkAmmunitionEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect:Partial<ReturnType<typeof printedAmmunition>>={}):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const source=lookupEquipment(entry.sourceId),stock=specialAmmunitionStock(source,'piece',2);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const print={...printedAmmunition(doc),...expect},line=/<strong>Ammunition<\/strong>\s*([^<]*)/.exec(String(doc.system.description.value))?.[1].trim().toLowerCase();
 const taken=(kind:string)=>line===undefined?/ Arrow$/.test(doc.name)?kind==='arrows':true:line==='any'||line.split(/, | or /).some(p=>kind.replace('-',' ').replace(/s$/,'')===p.replace(/s$/,''));
 const encounter={id:'ammunition',name:'Ammunition',gridWidth:16,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=buildTileMap([]);
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const failures:string[]=[],degreesSeen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const pick=<T>(list:readonly T[])=>list[Math.floor(random.next()*list.length)];
  const kind=pick(shooters),metal=random.next()<0.5,potency=pick([0,1,2] as const),undead=random.next()<0.5,matching=random.next()<0.6,ac=pick([14,18,22,28,34]),tough=pick([0,8,16,24]),large=random.next()<0.3;
  const sourceId=lookupEquipmentByName(kind.name)?.id;
  if(!sourceId)return {...none,failures:['no '+kind.name]};
  const weapon={id:'gun',name:kind.name,equipmentSourceId:sourceId,attackBonus:14+potency,damageBonus:0,damageDice:1+(potency?1:0),damageDie:6,damageType:'piercing',traits:[],isRanged:true,group:kind.group,rangeIncrementFt:60,reachFt:5,reload:kind.reload,loaded:true,hands:kind.hands,propertyRunes:[],potency,striking:potency?1:0,weaponCategory:'simple',attackEffects:[]} as unknown as Combatant['weapons'][number];
  const types=print.bane?['dragon','giant','fey']:[],type=print.bane?pick(types):undefined;
  const item={...stock,...(type?{baneType:type}:{})} as ConsumableItem;
  const owner=person({id:'owner',name:'Owner',side:'pc',x:1,weapons:[weapon],heldWeaponHands:{gun:kind.hands},freeHands:2-kind.hands,consumables:[item]});
  const saves={fortitude:tough,reflex:tough,will:tough};
  const foe=person({id:'foe',name:'Foe',x:7,ac,saves,...(large?{size:'Large'}:{}),traits:[...(undead?['undead']:[]),...(matching&&type?[type]:[]),...(print.metal&&metal?['metal']:[])],...(undead?{voidHealing:true}:{})} as Partial<Combatant>);
  const near=Array.from({length:4},(_,i)=>({x:4+Math.floor(random.next()*9),y:1+Math.floor(random.next()*9),i})).filter((p,i,l)=>!(p.x>=7&&p.x<9&&p.y>=5&&p.y<7)&&l.findIndex(q=>q.x===p.x&&q.y===p.y)===i).map(p=>person({id:'near'+p.i,name:'Near '+p.i,x:p.x,y:p.y,side:p.i?'enemy':'pc',saves:{fortitude:tough,reflex:tough,will:tough}}));
  const rolls=Array.from({length:120},()=>random.next()),corner=Math.floor(random.next()*4),label=entry.sourceId+' #'+trial+' '+kind.name+' +'+potency+' AC '+ac+' saves +'+tough+(large?' large':'')+(undead?' undead':'');
  const play=(use:boolean)=>{
   let i=0;const next=()=>rolls[i++%rolls.length];
   let run=dispatchCombatAction(initialCombatantSnapshot([owner,foe,...near]),strikeRequest('none','owner','foe','gun'),0,geometry,{next}),activated:Combatant|undefined;
   const settled=(r:typeof run)=>(r.route as {result?:{status?:string}}).result?.status;
   if(use){
    run=dispatchCombatAction(initialCombatantSnapshot([owner,foe,...near]),activateAmmunitionRequest('a',owner,'piece','gun'),0,geometry,{next});
    if(settled(run)!=='completed')return {refused:true as const};
    activated=run.snapshot.state.find(c=>c.id==='owner')!;i=0;
    run=dispatchCombatAction(run.snapshot,strikeRequest('none','owner','foe','gun'),run.snapshot.revision,geometry,{next});
   }
   let chosen:{x:number;y:number}|undefined,asked=0;
   for(let n=0;run.snapshot.pending&&n<6;n++){
    const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices[prompt.choices.length===4?corner:0];
    if(!prompt.requiredChoice||prompt.choices.length!==4)throw Error('unexpected prompt');
    asked++;chosen=[{x:7,y:5},{x:7+(large?2:1),y:5},{x:7,y:5+(large?2:1)},{x:7+(large?2:1),y:5+(large?2:1)}][corner];
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,choice.id),run.snapshot.revision,geometry,{next});
   }
   const receipt=run.snapshot.receipts.at(-1),changes=(receipt?.changes??[]) as readonly StateChange[],events=receipt?.events??[];
   return {completed:settled(run)==='completed',asked,corner:chosen,activated,changes,events,check:changes.find(c=>c.type==='strike.check')?.data,packets:changes.find(c=>c.type==='strike.damage')?.data.packets as readonly {type:string;amount:number}[]|undefined,at:(id:string)=>run.snapshot.state.find(c=>c.id===id)!,route:run.route};
  };
  try{
   ran++;
   const used=play(true),fits=kind.kinds.some(k=>k!=='any'&&taken(k));
   if('refused' in used){if(fits)throw Error('was refused by a weapon it fits');continue;}
   if(!fits)throw Error('went into a weapon it does not fit');
   const plain=play(false);
   if('refused' in plain||!plain.completed||!used.completed)throw Error('Strike did not settle: '+JSON.stringify((used.route as {result?:{issues?:unknown}}).result?.issues));
   if(used.activated!.actionsRemaining!==2||used.at('owner').actionsRemaining!==1)throw Error('activation or Strike cost the wrong actions');
   if(used.activated!.consumables![0].usedThisSession||used.at('owner').consumables![0].usedThisSession!==1)throw Error('the wrong number of pieces was spent');
   const degree=String(used.check?.degree),hit=degree==='success'||degree==='criticalSuccess',critical=degree==='criticalSuccess',times=critical?2:1,foeAfter=used.at('foe'),foePlain=plain.at('foe');
   degreesSeen.add(degree);
   const gain=Number(used.check?.total)-Number(plain.check?.total);
   if(gain!==(print.runes?print.runes.potency-potency:print.metal&&metal?print.metal:0))throw Error('attack changed by '+gain);
   if(used.asked!==(print.burst&&hit?1:0))throw Error('asked for a corner '+used.asked+' times');
   const has=(c:Combatant,name:string)=>c.conditions.filter(k=>k.name===name);
   const persistent=has(foeAfter,'Persistent Damage'),due=print.persistent&&hit&&(!print.bane||matching);
   if(persistent.length!==(due?1:0)||due&&(persistent[0].damageType!==print.persistent!.type||average(String(persistent[0].damageFormula))*(persistent[0].persistentMultiplier??1)!==average(print.persistent!.formula)*times))throw Error('persistent damage is '+persistent.map(p=>p.damageFormula+' '+p.damageType).join()+' on '+degree);
   const lost=(c:Combatant)=>900-c.currentHp,sum=(p:typeof used.packets)=>(p??[]).reduce((n,x)=>n+x.amount,0);
   if(print.runes&&hit){const dice=sum(used.packets),n=1+print.runes.striking;if(dice<n*times||dice>n*6*times)throw Error(dice+' damage from '+n+'d6');}
   const dealt=sum(used.packets);
   if(print.extra&&hit){const dice=1+(potency?1:0),n=(dice+print.extra)*times,deadly=critical?1:0;if(dealt<n+deadly||dealt>n*6+deadly*print.deadly!)throw Error(dealt+' damage from '+n+'d6 and '+deadly+'d'+print.deadly);}
   if(print.becomes&&hit&&(used.packets??[]).some(p=>p.type!==print.becomes))throw Error('damage is '+used.packets!.map(p=>p.type));
   if(print.sleepy&&(dealt||lost(foeAfter)))throw Error('hurt its target for '+dealt);
   const others=near.map(c=>({before:c,after:used.at(c.id)})),step=(ax:number,ay:number)=>{const [hi,lo]=ax>ay?[ax,ay]:[ay,ax];return 5*(hi+Math.floor(lo/2));};
   const gapTo=(c:Combatant)=>{const size=large?2:1,d=(v:number,o:number)=>v<o?o-v:v>o+size-1?v-(o+size-1):0;return step(d(c.x,7),d(c.y,5));};
   if(print.splash){
    const splashes=degree!=='criticalFailure';
    for(const o of others)if(lost(o.after)!==(splashes&&gapTo(o.before)<=5?print.splash:0))throw Error(o.before.id+' lost '+lost(o.after)+' to splash');
    if(lost(foeAfter)-lost(foePlain)!==(splashes?print.splash:0))throw Error('target lost '+(lost(foeAfter)-lost(foePlain))+' more to splash');
   }
   if(print.vitality){
    const vital=(used.packets??[]).filter(p=>p.type==='vitality').reduce((n,p)=>n+p.amount,0),[count,sides]=print.vitality;
    if(hit&&undead?vital<count*times||vital>count*sides*times:vital)throw Error(vital+' vitality damage');
   }
   if(print.bludgeons&&hit&&(used.packets??[]).some(p=>p.type!=='bludgeoning'))throw Error('damage is not bludgeoning');
   const blocked=near.some(c=>c.x===7+(large?2:1)&&c.y>=5&&c.y<=5+(large?1:0));
   if(print.push&&(foeAfter.x-7)*5!==(hit&&!blocked?print.push:0))throw Error('pushed to '+foeAfter.x);
   const checks=used.events.filter(e=>e.type==='check.degree'&&'saveType' in e.data),saved=new Map(checks.map(e=>[e.targetIds[0],e.data]));
   if(checks.some(e=>e.data.dc!==print.save?.dc||e.data.saveType!==print.save?.save||Number(e.data.total)!==Number(e.data.natural)+tough))throw Error('wrong save');
   const reach=(c:Combatant)=>{
    if(!print.burst)return gapTo(c)<=print.radius!;
    // Squares are counted outward from the chosen intersection.
    const dx=c.x>=used.corner!.x?c.x-used.corner!.x+1:used.corner!.x-c.x,dy=c.y>=used.corner!.y?c.y-used.corner!.y+1:used.corner!.y-c.y;
    return step(dx,dy)<=print.radius!;
   };
   if(print.radius&&hit){
    const expected=[...(print.excludes?[]:['foe']),...others.filter(o=>reach(o.before)).map(o=>o.before.id),...(reach(owner)?['owner']:[])].sort().join(),actual=[...saved.keys()].sort().join();
    if(expected!==actual)throw Error('blast caught '+actual+', not '+expected);
   }else if(print.radius&&!(print.rubble&&degree==='failure')&&saved.size)throw Error('a miss still exploded');
   if(print.rubble&&degree==='failure'&&!saved.has('foe'))throw Error('a miss did not go off');
   if(print.area&&hit){
    const {dice,sides,type:kindOf}=print.area,bases=new Set<string>();
    for(const [id,data] of saved){
     const total=lost(used.at(id))-(id==='foe'?lost(foePlain):0),d=String(data.degree),event=used.events.find(e=>e.type==='damage.after'&&e.targetIds[0]===id&&e.data.damageType===kindOf&&e.data.label);
     if(Number(event?.data.amount)!==total)throw Error(id+' lost '+total+', event says '+event?.data.amount);
     if(d==='criticalSuccess'?total:false)throw Error('a critical success took damage');
     const base=d==='criticalFailure'?total/2:total;
     if(d==='failure'||d==='criticalFailure'){if(base<dice||base>dice*sides)throw Error('blast of '+base);bases.add('full '+base);}
     if(d==='success'&&(total<Math.floor(dice/2)||total>dice*sides/2))throw Error('half blast of '+total);
    }
    if(bases.size>1)throw Error('blast damage was rolled more than once');
   }
   if(print.scatter)for(const o of others){
    const d=String(saved.get(o.before.id)?.degree),feet=hit&&d==='failure'?print.scatter[0]:hit&&d==='criticalFailure'?print.scatter[1]:0,moved=Math.max(Math.abs(o.after.x-o.before.x),Math.abs(o.after.y-o.before.y))*5;
    // Creatures and the edge of the map can stop a push early.
    if(moved>feet||lost(o.after))throw Error(o.before.id+' moved '+moved+' of '+feet);
   }
   const only=(name:string,value:number|undefined,rounds:number)=>{const c=has(foeAfter,name);if(value===undefined?c.length:c.length!==1||c[0].value!==value||c[0].durationRounds!==rounds||c[0].expiresOnId!=='owner'||c[0].expiresAt!=='start')throw Error(name+' is '+JSON.stringify(c));};
   const result=String(saved.get('foe')?.degree);
   if(print.slowed)only('Slowed',hit&&/ailure/.test(result)?1:undefined,result==='failure'?1:10);
   const effects=has(foeAfter,'Item Effect'),grants=effects.flatMap(c=>c.checkModifiers??[]),timed=(c:{durationRounds?:number;expiresOnId?:string;expiresAt?:string},rounds:number)=>c.durationRounds===rounds&&c.expiresOnId==='owner'&&c.expiresAt==='start';
   const slowed=has(foeAfter,'Slowed'),fails=/ailure/.test(result);
   if(print.tendrils){const value=!hit||result==='criticalSuccess'?0:result==='criticalFailure'?2:1,dc=print.save!.dc-(result==='success'?2:0);if(slowed.length!==(value?1:0)||value&&(slowed[0].value!==value||!slowed[0].escapeBound||slowed[0].spellDC!==dc||slowed[0].durationRounds!==undefined))throw Error('tendrils on '+result+': '+JSON.stringify(slowed));}
   if(print.fright){const landed=hit&&lost(foeAfter)>0,value=!landed||result==='criticalSuccess'?0:print.fright[['success','failure','criticalFailure'].indexOf(result)],fear=has(foeAfter,'Frightened');if((fear[0]?.value??0)!==value||saved.size!==(landed?1:0))throw Error('fear on '+result+': '+JSON.stringify(fear));}
   if(print.sleepy){
    const due=hit&&!undead;
    if(saved.size!==(due?1:0)||effects.length!==(due&&fails?1:0)||effects.length&&(effects[0].conditionSpeedPenaltyFt!==-5||!effects[0].penalizesAllSpeeds||!timed(effects[0],1))||slowed.length!==(due&&result==='criticalFailure'?1:0)||slowed.length&&(slowed[0].value!==1||!timed(slowed[0],1)))throw Error('drowsy on '+result+': '+JSON.stringify([...effects,...slowed]));
   }
   if(print.bolt&&hit){
    const [n,sides]=print.bolt,took=lost(foeAfter)-lost(foePlain),full=result==='criticalFailure'?took/2:took;
    if(result==='criticalSuccess'?took!==0:result==='success'?took<Math.floor(n/2)||took>n*sides/2:full<n||full>n*sides)throw Error('the bolt dealt '+took+' on '+result);
    if(grants.length!==(fails?1:0)||fails&&(grants[0].value!==-2||grants[0].only!=='ranged'||grants[0].type!=='circumstance'||!timed(effects[0],1)))throw Error('wind on '+result+': '+JSON.stringify(effects));
   }
   if(print.bola){const roll=Number(used.check?.total),d=10+tough,grade=!hit?0:roll>=d+10?2:roll>=d?1:0;if(has(foeAfter,'Prone').length!==(grade?1:0)||(has(foeAfter,'Stunned')[0]?.value??0)!==(grade===2?1:0))throw Error('bola rolled '+roll+' against '+d);}
   if(print.flash)for(const c of [foe,...near,owner]){const d=String(saved.get(c.id)?.degree),after=used.at(c.id),want=d==='failure'?'Dazzled':d==='criticalFailure'?'Blinded':'';for(const name of ['Dazzled','Blinded']){const got=has(after,name);if(got.length!==(name===want?1:0)||got.length&&!timed(got[0],1))throw Error(c.id+' is '+name+' on '+d);}}
   if(print.bleed){const landed=hit&&lost(foeAfter)>0;if(effects.length!==(landed?1:0)||landed&&(effects[0].bleedWeakness!==print.bleed||!timed(effects[0],10)))throw Error('bleeding is '+JSON.stringify(effects));}
   if(print.spells){if(grants.length!==(hit?2:0)||grants.some(g=>g.only!=='spell'||g.value!==-print.spells||g.type!=='status')||hit&&!timed(effects[0],1))throw Error('dust is '+JSON.stringify(effects));}
   if(print.sparks){const p=has(foeAfter,'Clinging Powder');if(p.length!==(hit?1:0)||hit&&(p[0].value!==1||!timed(p[0],10)))throw Error('sparks are '+JSON.stringify(p));}
   if(print.rubble){
    const zone=used.at('owner').temporaryTerrain,due=degree!=='criticalFailure',near=(x:number,y:number)=>gapTo({x,y} as Combatant)<=print.radius!;
    const want=due?Array.from({length:16*12},(_,i)=>[i%16,Math.floor(i/16)]).filter(([x,y])=>near(x,y)).map(p=>p.join()).sort().join(';'):'';
    if((zone??[]).flatMap(z=>z.cells.map(c=>c.x+','+c.y)).sort().join(';')!==want||zone?.some(z=>!z.difficult))throw Error('rubble on '+degree+' covers '+zone?.[0]?.cells.length);
   }
   if(print.vitality){if(saved.size!==(hit&&undead?1:0))throw Error('wrong vitality save');only('Enfeebled',result==='failure'?1:result==='criticalFailure'?2:undefined,1);}
   const slow=has(foeAfter,'Escape-bound Speed Penalty'),held=has(foeAfter,'Immobilized');
   if(print.ooze){
    const burn=persistent[0];
    if(slow.length!==(hit?1:0)||held.length!==(critical?1:0)||hit&&(slow[0].conditionSpeedPenaltyFt!==-print.ooze.feet||[slow[0],burn,...held].some(c=>c.spellDC!==print.ooze!.dc||!c.escapeBound||c.applicationId!==slow[0].applicationId)||slow[0].durationRounds!==undefined||held.some(h=>!timed(h,1))))throw Error('ooze is '+JSON.stringify([...slow,...held,...persistent]));
   }else if(slow.length!==(print.hold&&hit?1:0)||held.length!==(print.hold&&critical?1:0))throw Error('held by '+slow.length+' and '+held.length);
   if(!print.ooze&&slow.length&&(slow[0].conditionSpeedPenaltyFt!==-Number(print.hold)||slow[0].spellDC!==print.escape||!(slow[0].durationRounds!>=2&&slow[0].durationRounds!<=8)||held.some(h=>h.durationRounds!==undefined||h.spellDC!==print.escape)))throw Error('hold is '+JSON.stringify([...slow,...held]));
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 if(!failures.length&&!(degreesSeen.has('criticalSuccess')&&degreesSeen.has('success')&&(degreesSeen.has('failure')||degreesSeen.has('criticalFailure'))))failures.push(entry.sourceId+': not every degree was played');
 return {trials:ran,accepted,disrupted:0,gaps:accepted||failures.length?[]:['never used'],failures};
}
