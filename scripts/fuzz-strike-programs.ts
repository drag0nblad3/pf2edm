// Headless execution of the hand-written Strike programs. What each result
// should do is read again here from the published text, never from the program,
// so a program that says something else fails.
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariant,strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
type Degree=typeof degrees[number];
interface Left {name:string;value?:number;ends?:'start'|'end';rounds?:number;nextAttack?:number}
export function publishedStrikeProgram(doc:SourceDoc){
 const html=String(doc.system.description.value),traits:string[]=doc.system.traits.value;
 const read=(h:string)=>h.replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'$1').replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\]/g,'$1').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 // The failure effect has a paragraph of its own; everything before it is what a hit does.
 const [body,failed='']=html.split(/<strong>Failure<\/strong>/),text=read(body),failure=read(failed);
 const lasts=(t:string):Pick<Left,'ends'|'rounds'>=>/until the end of your current turn/.test(t)?{ends:'end',rounds:1}:/until the end of your next turn/.test(t)?{ends:'end',rounds:2}:/until the start of your next turn/.test(t)?{ends:'start',rounds:1}:{};
 const links=[...body.replace(/and ignore your prey's @UUID\[[^\]]*\]/,'').matchAll(/conditionitems\.Item\.([\w-]+)\](?:\{[^}]*?(\d+)?\})?/g)].map((m):Left=>({name:m[1],...(m[2]?{value:Number(m[2])}:{}),...lasts(text)}));
 // A penalty for a round, larger on a critical hit.
 const slow=/On a hit, the target takes a –(\d+)-foot status penalty to its Speed \(or a –(\d+)-foot status penalty on a critical hit\)\. The penalty lasts for 1 round/.exec(text);
 const help=/the next creature other than you to attack the same target before the start of your next turn gains a \+(\d) circumstance bonus to their roll, or a \+(\d) circumstance bonus if your Strike was a critical hit/.exec(text);
 const helped=(i:1|2):Left[]=>[{name:doc.name,value:Number(help![i]),nextAttack:Number(help![i]),ends:'start',rounds:1}];
 const slowed=(i:1|2):Left[]=>[{name:doc.name,value:Number(slow![i]),ends:'start',rounds:1}];
 const left:Record<Degree,Left[]>={
  success:slow?slowed(1):help?helped(1):links.slice(0,1),criticalSuccess:slow?slowed(2):help?helped(2):/on a critical hit/i.test(text)&&links.length>1?links.slice(-1):links.slice(0,1),
  failure:/becomes off-guard/i.test(failure)?[{name:'Off-Guard',...lasts(failure)}]:[],criticalFailure:[]};
 const words:Record<string,number>={two:2,three:3},more=[...text.matchAll(/at least (\d+)th level, increase (?:this|it) to (\w+) extra dice/g)];
 return {cost:doc.system.actions.value as number,press:traits.includes('press'),flourish:traits.includes('flourish'),left,
  ranged:/Strike with a ranged weapon|ranged weapon Strike/.test(text),flail:/Strike with (?:a )?weapon from the flail group/.test(text),prey:/against your hunted prey/.test(text),twoHanded:/Strike with a two-handed melee weapon/.test(text),deft:/Strike with a finesse weapon or polearm/.test(text),
  weaponOnly:/Strike with a melee weapon/.test(text),melee:/Make a melee Strike/.test(text)||/Strike with a (?:two-handed )?melee weapon/.test(text),
  freeHand:/one hand free/.test(text),handReach:/within reach of that hand/.test(text),reach:Number(/increasing your reach by (\d+) feet/.exec(text)?.[1]??0),
  attackBonus:Number(/gain a \+(\d+) circumstance bonus to the attack roll/.exec(text)?.[1]??0),ignores:/and ignore your prey's Concealed condition and any lesser cover/.test(text),
  helpers:Number(/equal to the number of other different creatures that damaged the target since the end of the target's last turn, to a maximum of a \+(\d+) circumstance bonus/.exec(text)?.[1]??0),
  immuneSeconds:Number(/temporarily immune to [\w' -]+ for (\d+) day/.exec(text)?.[1]??0)*86400,legs:/only if the target has a land Speed and depends on legs/.test(text),
  ancestry:doc.system.category==='ancestry'?traits[0]:undefined,
  ifDamaged:/hit and deal damage/.test(text),sized:/your size or smaller/.test(text),
  attacks:/counts as two attacks/.test(text)?2:1,uncounted:/doesn't count toward your multiple attack penalty/.test(failure),
  dice:(level:number)=>/you deal an extra die of weapon damage/.test(text)?more.reduce((n,m)=>level>=Number(m[1])?words[m[2]]:n,1):0,
  // Both sides of every level the text names.
  levels:more.length?more.flatMap(m=>[Number(m[1])-1,Number(m[1])]):[4],
  move:/automatically Shove/.test(text)?'shove':/move it 5 feet toward you/.test(text)?'pull':/automatically Reposition/.test(text)?'reposition':undefined,
  recall:/On a hit, you can immediately attempt a check to Recall Knowledge/.test(text),recallBonus:Number(/On a critical hit, you gain a \+(\d+) circumstance bonus to the check/.exec(text)?.[1]??0)};
}
export function checkStrikeProgram(entry:CompiledEntry,doc:SourceDoc,trials=96):ReactionResult{
 const id=entry.sourceId,want=publishedStrikeProgram(doc),failures:string[]=[],seen=new Set<string>();
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 if(!strikeVariant(id))return {...none,gaps:['no live action plays these mechanics']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry=(turnOwnerId='hero',clock:number|undefined=100)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:clock,turnOwnerId,defensiveWindows:true,outcomeWindows:true}}) as GroundGeometry;
 const feat={id,publishedFeatSourceId:id,name:doc.name,level:1,actions:want.cost,category:want.ancestry?'Ancestry':'Class',...(want.ancestry?{slot:'ancestry-1'}:{}),summary:'',ruleStatus:'automated'};
 const blade=(over:Partial<WeaponAttack>={})=>weapon({id:'arm',name:'Longsword',group:'sword',weaponCategory:'martial',damageType:'slashing',damageDie:8,...over});
 const bow=weapon({id:'arm',name:'Shortbow',group:'bow',isRanged:true,rangeIncrementFt:60,loaded:true,damageType:'piercing',damageDie:6}),fist=weapon({id:'arm',name:'Fist',weaponCategory:'unarmed',traits:['unarmed'],handsRequired:0,attackHands:0});
 // A weapon the text accepts, held the way it asks for.
 const own=want.ranged?bow:blade(want.deft?{traits:['finesse']}:want.flail?{group:'flail'}:{}),hands=want.twoHanded?2:1;
 const holding=(w:WeaponAttack,n=hands):Partial<Combatant>=>({weapons:[w],heldWeaponHands:n?{[w.id]:n}:{},freeHands:2-n});
 const cap=(x:string)=>x[0].toUpperCase()+x.slice(1);
 const hero=(over:Partial<Combatant>={})=>person({id:'hero',side:'pc',size:'Medium',x:4,y:4,attacksThisTurn:1,...holding(own),feats:[feat] as unknown as Combatant['feats'],...(want.prey?{className:'Ranger',huntedPreyId:'foe'}:{}),...(want.ancestry?{playerAncestry:cap(want.ancestry),playerHeritage:'Any '+cap(want.ancestry),sourceCharacterId:'hero'}:{}),...over});
 const foe=(over:Partial<Combatant>={})=>person({id:'foe',side:'enemy',size:'Medium',x:5,y:4,...over});
 let ran=0,accepted=0;
 const play=(a:Combatant,t:Combatant,owner='hero',pressMove?:object,o:{clock?:number|null;die?:number;others?:Combatant[]}={})=>{
  const request=strikeVariantRequest('program-'+ran++,'hero',id,'foe','arm');
  return dispatchCombatAction(initialCombatantSnapshot([a,t,...o.others??[]]),pressMove?{...request,choices:{...request.choices,pressMove}} as typeof request:request,0,geometry(owner,o.clock===null?NaN:o.clock),{next:()=>o.die??.5});
 };
 const settled=(r:ReturnType<typeof play>)=>r.route.route==='resolver'&&r.route.result.status==='completed';
 const still=want.move?{feet:0}:undefined;
 const refused:[string,boolean,()=>ReturnType<typeof play>][]=[
  ['without the feat',true,()=>play(hero({feats:[]}),foe(),'hero',still)],
  ['on another turn',true,()=>play(hero(),foe(),'foe',still)],
  ['without the actions',true,()=>play(hero({actionsRemaining:want.cost-1}),foe(),'hero',still)],
  ['after a finisher',true,()=>play(hero({finisherUsed:true}),foe(),'hero',still)],
  ['without an earlier attack',want.press,()=>play(hero({attacksThisTurn:0}),foe(),'hero',still)],
  ['after another flourish',want.flourish,()=>play(hero({flourishUsed:true}),foe(),'hero',still)],
  ['with a bow',want.melee,()=>play(hero(holding(bow,1)),foe(),'hero',still)],
  ...(want.twoHanded||want.deft||want.flail||want.ranged||want.freeHand?[]:[['with a fist',want.weaponOnly,()=>play(hero(holding(fist,0)),foe(),'hero',still)] as [string,boolean,()=>ReturnType<typeof play>]]),
  ['with a weapon in one hand',want.twoHanded||want.ranged,()=>play(hero(holding({...own,...(want.ranged?blade():{})},1)),foe(),'hero',still)],
  ['against another creature than its prey',want.prey,()=>play(hero({huntedPreyId:undefined}),foe(),'hero',still)],
  ['with no clock',want.immuneSeconds>0,()=>play(hero(),foe(),'hero',still,{clock:null})],
  ['with a plain weapon',want.deft||want.ranged||want.flail,()=>play(hero(holding(blade())),foe(),'hero',still)],
  ['without a free hand',want.freeHand,()=>play(hero({heldWeaponHands:{arm:2},freeHands:0}),foe(),'hero',still)],
  ...(want.ranged?[]:[['5 feet beyond the weapon',want.reach<5,()=>play(hero(),foe({x:6}),'hero',still)],['10 feet beyond the weapon',want.reach<10,()=>play(hero(),foe({x:7}),'hero',still)],
   ['beyond the free hand',want.handReach,()=>play(hero(holding({...own,reachFt:10})),foe({x:6}),'hero',still)]] as [string,boolean,()=>ReturnType<typeof play>][]),
 ];
 for(const [when,must,run] of refused)if(settled(run())===must)failures.push(id+': was '+(must?'allowed ':'refused ')+when);
 const rolledBy=(r:ReturnType<typeof play>)=>r.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='strike.check')?.data;
 // A 3 on the flat check misses a concealed target; only the text can say otherwise. It never covers a hidden one.
 for(const [name,must] of [['Concealed',want.ignores],['Hidden',false]] as const)if(!!rolledBy(play(hero(),foe({conditions:[{name}]}),'hero',still,{die:.1}))!==must)failures.push(id+': '+(must?'rolls':'skips')+' the flat check for '+name);
 if(want.ranged){
  const screen=person({id:'screen',side:'enemy',size:'Medium',x:6,y:4}),ac=(others:Combatant[])=>Number(rolledBy(play(hero(),foe({x:8}),'hero',still,{others}))?.ac),cover=ac([screen])-ac([]);
  if(cover!==(want.ignores?0:1))failures.push(id+': a creature between gives '+cover+' cover');
 }
 if(want.immuneSeconds){
  const first=play(hero(),foe(),'hero',still),t=first.snapshot.state.find(c=>c.id==='foe')!;
  for(const [clock,open] of [[100+want.immuneSeconds-1,false],[100+want.immuneSeconds,true]] as const)if(settled(play(hero(),t,'hero',still,{clock}))!==open)failures.push(id+': the immunity lasts the wrong time');
 }
 const levels=want.levels,rounds=Math.max(16*levels.length,trials);
 for(let trial=0;trial<rounds;trial++){
  const degree=degrees[trial%4],unhurt=Math.floor(trial/4)%2===1,large=Math.floor(trial/8)%2===1,level=levels[Math.floor(trial/16)%levels.length],helpers=trial%7,legless=Math.floor(trial/4)%3===2,hit=degree==='success'||degree==='criticalSuccess',critical=degree==='criticalSuccess';
  try{
   // The die is fixed, so the target's AC picks the degree.
   const total=11+own.attackBonus+want.attackBonus-(want.press?5:0),ac=critical?total-10:degree==='success'?total:degree==='failure'?total+1:total+10;
   // A Reposition has to end within reach; the others go straight along the line.
   const choice=want.move==='shove'?{feet:critical?10:5,follow:false}:want.move==='pull'?{feet:5,follow:true}:want.move==='reposition'?{square:{x:5,y:5}}:undefined;
   const run=play(hero({level,attacksThisTurn:want.press?1:0}),foe({ac,...(large?{size:'Large'}:{}),...(unhurt?{immunities:[own.damageType]}:{}),...(legless?trial%2?{speedFt:0}:{traits:['ooze']}:{}),damageSourceIdsSinceTurnEnd:['hero',...Array.from({length:helpers},(_,i)=>'ally'+i)]}),'hero',choice);
   if(!settled(run))throw Error('was refused: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   const target=run.snapshot.state.find(c=>c.id==='foe')!,actor=run.snapshot.state.find(c=>c.id==='hero')!,rolled=run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data.degree;
   if(rolled!==degree)throw Error('was a '+rolled+', set up as '+degree);
   const face=Math.floor(.5*own.damageDie)+1,dealt=hit&&!unhurt?(face*(1+want.dice(level))+own.damageBonus+Math.min(helpers,want.helpers))*(critical?2:1):0;
   if(999-target.currentHp!==dealt)throw Error('dealt '+(999-target.currentHp)+', by the text '+dealt+' at level '+level);
   const counted=want.uncounted&&degree==='failure'?0:want.attacks;
   if(actor.actionsRemaining!==3-want.cost||actor.attacksThisTurn!==(want.press?1:0)+counted)throw Error('left '+actor.actionsRemaining+' actions and '+actor.attacksThisTurn+' attacks');
   if(!!actor.flourishUsed!==want.flourish)throw Error('used the flourish wrongly');
   const fits=!(want.sized&&large),expected=hit&&(want.ifDamaged&&unhurt||!fits||want.legs&&legless)?[]:want.left[degree],got=target.conditions;
   const say=(xs:readonly {name:string;value?:number}[])=>xs.map(c=>c.name+' '+(c.value??'')).join(', ')||'nothing';
   if(got.length!==expected.length||expected.some((e,i)=>got[i].name!==e.name||(got[i].value??0)!==(e.value??0)))throw Error('left '+say(got)+' on a '+degree+(unhurt?' without damage':'')+(large?' on a larger target':''));
   for(const [i,e] of expected.entries()){
    if(got[i].expiresAt!==e.ends||e.ends&&(got[i].expiresOnId!=='hero'||got[i].durationRounds!==e.rounds))throw Error('lasts the wrong time');
    if((got[i].nextAttack?.bonus??0)!==(e.nextAttack??0))throw Error('helps the next attack by '+(got[i].nextAttack?.bonus??0));
   }
   const moved=hit&&fits&&!!want.move,at=[target.x,target.y,actor.x,actor.y].join(),to=!moved?'5,4,4,4':want.move==='shove'?(critical?7:6)+',4,4,4':want.move==='pull'?'4,4,3,4':'5,5,4,4';
   if(at!==to)throw Error('moved to '+at+', by the text '+to+' on a '+degree+(large?' on a larger target':''));
   if(!!actor.combatAssessmentOffer!==(want.recall&&hit)||want.recall&&hit&&actor.combatAssessmentOffer!.bonus!==(critical?want.recallBonus:0))throw Error('offers the wrong Recall Knowledge on a '+degree);
   if(!!target.sourceScopedEffects?.some(e=>e.sourceId===id&&e.duration.kind==='elapsed'&&e.duration.expiresAtSeconds===100+want.immuneSeconds)!==want.immuneSeconds>0)throw Error('is immune wrongly after a '+degree);
   seen.add(degree);accepted++;
  }catch(error){failures.push(id+' #'+trial+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none,trials:ran,accepted,gaps:failures.length||seen.size===4?[]:['not every degree was exercised'],failures};
}
