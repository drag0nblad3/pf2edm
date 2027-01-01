// Headless execution of battle form spells (slice 4.2). A real caster becomes
// every form at every rank through the native transaction, then fights in it and
// changes back. What the form must have is read here from the printed text alone,
// with none of the reader's code; the entry supplies only the names to try.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {battleFormCheckpointIssue} from '../src/lib/rules/integration/battleForms';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {battleFormChoices,OWN_SHAPE} from '../src/lib/rules/integration/battleFormState';
import {dismissSustainChoices,planNativeEffectLifecycle,sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
import {lentActivities,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {reviewedBurrowSpeed} from '../src/lib/rules/integration/burrowMovement';
import {planEquipmentAction} from '../src/lib/rules/integration/equipmentActionPlan';
import {spellCastingIssue} from '../src/lib/rules/integration/spellDisruption';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {meleeReachFt} from '../src/lib/rules/combat/sizeEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,CombatEncounterData,GridTile,SpellcasterProfile,SpellEntry} from '../src/types/pf2e';
import {plain,type SourceDoc} from './compile-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

const encounter={id:'fuzz',name:'Fuzz',gridWidth:24,gridHeight:24,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
const widths:Readonly<Record<string,number>>={Tiny:1,Small:1,Medium:1,Large:2,Huge:3,Gargantuan:4};
interface Attack {readonly name:string;readonly ranged:boolean;readonly dice:number;readonly die:number;readonly bonus?:number;readonly type:string;readonly reach:number;readonly range:number;readonly extra:readonly string[];readonly volley:boolean}
/** One form as the book prints it at one rank. */
interface Expected {readonly row?:{readonly tradition:string;readonly shape:string;readonly type:string;readonly save:string};readonly ac:number;readonly temporaryHp:number;readonly attack:number;readonly bonus:number;readonly skill?:number;readonly size:string;readonly speeds:Readonly<Record<string,number>>;readonly attacks:readonly Attack[];readonly double:boolean;readonly own:string;readonly hands:boolean}
const last=(texts:readonly string[],pattern:RegExp)=>texts.flatMap(t=>[pattern.exec(t)?.[1]??[]].flat()).at(-1);
function expected(doc:SourceDoc,name:string,names:readonly string[],rank:number):Expected{
 let text=plain(String(doc.system.description.value)).replace(/’/g,"'");
 // A table of forms: the row says which of the shared Speeds, damage and save apply.
 const cells=/Saving Throw [A-Z]/.test(text)?new RegExp(' '+name+' (Arcane|Divine|Occult|Primal) (—|[A-Z][a-z]+) (Cone|Line) of ([a-z]+) (Reflex|Fortitude|Will)').exec(text):null;
 if(cells)text=text.replace(/You gain any of the following Speeds.*?swim 60 feet\./,s=>cells[2]==='—'?'':new RegExp(cells[2].toLowerCase()+' \\d+ feet').exec(s)![0]+'.').replace('damage of the same damage type as your Dragon Breath (see below)',cells[4]).replace(/Dragon Tradition Speeds.*?(?=Heightened)/,'').replace(/Tradition Resistance .*?physical damage\./,'').replace('Resistance 10 against the damage type of your Dragon Breath (see below)','resistance 10 to '+cells[4]);
 const row=cells?{tradition:cells[1].toLowerCase(),shape:cells[3].toLowerCase(),type:cells[4],save:cells[5].toLowerCase()}:undefined;
 const [body,...steps]=text.split(/(?=Heightened \(\d)/),at=[body,...steps.filter(s=>rank>=Number(/\((\d+)/.exec(s)![1]))];
 const cut=body.search(/You also gain specific abilities/),common=cut<0?body:body.slice(0,cut),lines=cut<0?'':body.slice(cut);
 const from=(n:string)=>lines.search(new RegExp('[ .;]'+n+' (?=Speed|fly|swim|climb)')),start=from(name),end=Math.min(lines.length,...names.map(from).filter(i=>i>start)),own=cut<0?common:lines.slice(start,end);
 const number=(p:RegExp,fallback=0)=>Number(last([common,...at.slice(1)],p)??fallback);
 // A line that sizes only some forms leaves the others as they were.
 let size='';
 for(const t of [common,...at.slice(1)]){
  const some=[...t.matchAll(/(?:battle form is (\w+) if you choose ([\w, ]+)|If you choose ([\w, ]+?), the battle form is (\w+))/g)].find(m=>(m[2]??m[3]).toLowerCase().includes(name.toLowerCase()));
  const general=t===common?/\b(Tiny|Medium|Large|Huge)\b(?! if you choose)/.exec(t.replace(/The battle form is \w+ if you choose [^.]*\./g,''))?.[1]:/battle form is (\w+)(?! if you choose)\b/.exec(t)?.[1];
  size=some?.[1]??some?.[4]??general??size;
 }
 const speeds:Record<string,number>={};
 for(const [,mode,,feet] of own.matchAll(/\b(Speed|fly|swim|climb|burrow)( Speed)? (\d+) feet/g))speeds[mode==='Speed'?'land':mode]??=Number(feet);
 const flown=last(at.slice(1),/(?:fly Speed gains|you gain) a \+(\d+)-foot/),bird=last(at.slice(1),/grants you a fly Speed of (\d+)/);
 if(flown&&speeds.fly)speeds.fly+=Number(flown);if(bird)speeds.fly=Number(bird);
 const reachAll=last(at.slice(1),/attacks have (\d+)-foot reach/),reachLong=last(at.slice(1),/or (\d+)-foot reach if/),longFrom=Number(last(at.slice(1),/(?:started with|previously had) (\d+)-foot reach/)??0),reachMore=at.slice(1).reduce((n,t)=>n+Number(/reach of your attacks increases by (\d+)/.exec(t)?.[1]??0),0);
 const attacks=[...own.matchAll(/(Melee|Ranged) (?:1|a|an) ([a-z ]+?)(?: \(([^)]*)\))?,? Damage (\d+)d(\d+)(?:\+(\d+))? ([a-z]+)((?:,? (?:plus|and) \d+(?:d\d+)? (?:persistent )?[a-z]+(?: on a critical hit)?)*)/g)].map(([,kind,title,traits='',dice,die,bonus,type,more]):Attack=>{
  const reach=Number(/reach (\d+)/.exec(traits)?.[1]??5);
  return {name:title,ranged:kind==='Ranged',dice:Number(dice),die:Number(die),bonus:bonus===undefined?undefined:Number(bonus),type,volley:/volley/.test(traits),range:Number(/(?:range|thrown)(?: increment)? (\d+)/.exec(traits)?.[1]??0),
   reach:reachLong&&reach>=longFrom?Number(reachLong):Math.max(reach+reachMore,Number(reachAll??0)),extra:more.split(/,? (?:plus|and) (?=\d)/).slice(1)};
 });
 return {...(row?{row}:{}),ac:number(/AC = (\d+)/),temporaryHp:Number(/temporary HP gained increases to (\d+)/.exec(own)?.[1]??number(/(\d+) temporary (?:HP|Hit)/i)),attack:number(/attack modifier (?:is |of )?\+(\d+)/),bonus:number(/damage bonus (?:is |of )?\+(\d+)/),
  skill:number(/(?:Acrobatics|Athletics)(?: and Stealth)?(?: modifiers?| \([^)]*\))*(?: or Athletics \([^)]*\) modifier)?(?: of)? \+(\d+)/),size,speeds,attacks,double:/double (?:the )?(?:number of )?damage dice/.test(at.slice(1).join(' ')),own,
  hands:/you have hands in this battle form/i.test(common)&&!new RegExp('Unless you choose [^.]*\\b'+name+'\\b[^.]*you have hands','i').test(common)};
}
const same=(what:string,is:unknown,want:unknown)=>{if(JSON.stringify(is)!==JSON.stringify(want))throw Error(what+' is '+JSON.stringify(is)+', not '+JSON.stringify(want));};

/** Beside a foe with Reactive Strike the cast stops for its choice. A critical
 * hit takes the spell with its actions and slot; without one the form comes. */
function threatened(start:ReturnType<typeof initialCombatantSnapshot>,request:ReturnType<typeof compiledEffectSpellRequest>,g:StrikeGeometry){
 const caster=start.state[0],blade=weapon({id:'near',name:'Longsword',attackBonus:99,traits:[],isRanged:false,reachFt:5}),near=initialCombatantSnapshot([{...caster,maxHp:900,currentHp:900,tempHp:0,temporaryHpSource:undefined},{...start.state[1],x:caster.x+1,y:caster.y,weapons:[blade],hasReactiveStrike:true,reactionAvailable:true}]);
 const at={...g,defensiveWindows:true,outcomeWindows:true} as StrikeGeometry;
 for(const strikes of [true,false]){
  let run=executeCompiledEffectSpell(near,request,0,at,{next:()=>0.99}),offered=false;
  for(let n=0;run.snapshot.pending&&n<8;n++){
   const wait=run.snapshot.pending,choice=wait.choices.find(c=>c.reactorId==='foe'&&c.actionId==='reaction:reactive-strike');offered||=!!choice;
   run=resumeCompiledEffectSpell(JSON.parse(JSON.stringify(run.snapshot)),{id:request.id+':'+n,transactionId:request.id,windowId:wait.windowId,choiceId:strikes?choice?.id??null:null},run.snapshot.revision,at,{next:()=>0.99});
  }
  if(!offered)throw Error('no Reactive Strike against the cast: '+JSON.stringify('issues' in run?run.issues:run.status).slice(0,300));
  const me=run.snapshot.state[0];
  same('changed beside a foe that '+(strikes?'strikes':'waits'),!!me.battleForm,!strikes);
  same('slot spent beside a foe',Object.values(me.spellcasters![0].slotsUsed),[1]);
  same('hurt by the reaction',me.currentHp<900,strikes);
 }
}
export function checkFormEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=60,stopAtFirst=false):ReactionResult{
 const {system}=doc,base=Number(system.level.value),failures:string[]=[],seen=new Set<string>(),forms=(entry.actions[0].effects[0].data as unknown as {forms:{key:string;name:string}[]}).forms,names=forms.map(f=>f.name);
 // Every form the book prints is offered, or its absence is a failure.
 for(const m of plain(String(system.description.value)).split(/You also gain specific abilities[^:]*:/)[1]?.split('Heightened (')[0].matchAll(/(?:^|[.;] )\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?) (?=Speed|fly|swim|climb)/g)??[])if(!names.includes(m[1]))failures.push(entry.sourceId+': no form '+m[1]);
 const minutes=parseInt(system.duration.value,10),geometry=(tileMap:Map<string,GridTile>)=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-caster',nowSeconds:600}) as unknown as StrikeGeometry;
 const cases=forms.flatMap(f=>Array.from({length:Math.max(1,10-base)},(_,i)=>({form:f,rank:base===10?10:base+i})));
 let ran=0,accepted=0;
 for(let trial=0;trial<Math.max(trials,cases.length*3)&&!(stopAtFirst&&failures.length);trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),{form,rank}=cases[trial%cases.length],tradition=system.traits.traditions[(trial+(trial/cases.length|0))%system.traits.traditions.length] as 'primal',level=Math.min(20,rank*2-1+roll(2)),first=trial<cases.length;
  const cramped=!first&&!roll(5),poor=!first&&!roll(6),already=!first&&!roll(6),wrongForm=!first&&!roll(7),strong=roll(2)===1,frail=!roll(3),pool=roll(3)*10;
  const label=entry.sourceId+' #'+trial+' '+form.key+' rank '+rank;
  try{
   ran++;
   const want=expected(doc,form.name,names,rank),spell=resolveSpellEntry(doc.name,rank,tradition as SpellEntry['tradition'],level);
   if(spell.manualOnly||spell.ruleStatus!=='automated')throw Error('the game has no live spell');
   const own=strong?40:3,fist=weapon({id:'fist',name:'Fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:own,traits:['unarmed','agile'],isRanged:false,reachFt:5}),sword=weapon({id:'blade',name:'Longsword',attackBonus:12,traits:[],isRanged:false,reachFt:5});
   const caster=person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:10,y:10,ac:31,speedFt:25,actionsRemaining:poor?1:3,freeHands:1,heldWeaponHands:{blade:1},attacksThisTurn:0,tempHp:pool,temporaryHpSource:pool?'before':undefined,traits:['human','humanoid'],
    playerAttributes:{str:4,dex:4,con:2,int:0,wis:4,cha:0},className:'Druid',skills:{athletics:strong?45:2,acrobatics:strong?45:2,stealth:strong?45:2},weapons:[fist,sword],alternateSpeeds:{climb:10},shield:{name:'Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20,brokenThreshold:10} as never,shieldHeld:true,
    conditions:[...(already?[{name:'Enlarged' as const,sourceId:'comb-pc-caster',durationRounds:5,sizeChange:{originalSize:'Medium' as const,reachBonusFt:5,meleeDamageBonus:2}}]:[]),...(frail?[{name:'Frightened' as const,value:1}]:[])],
    spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{[rank]:2},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]});
   // Walls on every side of the caster leave room for one square only.
   const open=new Map<string,GridTile>(),tiles=new Map<string,GridTile>();if(cramped)for(let x=8;x<13;x++)for(let y=8;y<13;y++)if(x!==10||y!==10)tiles.set(x+','+y,{x,y,terrain:'wall'} as GridTile);
   const foe=person({id:'foe',side:'enemy',level,x:13,y:10,ac:10,maxHp:900,currentHp:900}),g=geometry(tiles),option=buildCastOptions(caster).find(o=>o.spell.name===doc.name);
   if(!option)throw Error('the spell cannot be chosen');
   const start=initialCombatantSnapshot([caster,foe]),choice=forms.length===1?undefined:wrongForm?'no-such-form':form.key,selection={actorId:caster.id,optionKey:option.key,rank,actionCost:Number(system.time.value) as 2,...(choice?{programChoice:choice}:{})};
   const result=executeCompiledEffectSpell(start,compiledEffectSpellRequest('cast-'+trial,selection,caster.id),0,g,random,option.spell),legal=!poor&&!already&&!(cramped&&widths[want.size]>1)&&(!wrongForm||forms.length===1);
   if((result.status==='completed')!==legal)throw Error(legal?'a legal cast was refused: '+JSON.stringify('issues' in result?result.issues:result.status):'an illegal cast went through');
   for(const [is,said] of [[poor,'too few actions'],[already,'already polymorphed'],[cramped&&widths[want.size]>1,'no space'],[wrongForm&&forms.length>1,'no such form']] as const)if(is)seen.add(said);
   if(first&&/manipulate/.test(system.traits.value.join(' ')))threatened(start,compiledEffectSpellRequest('cast-near-'+trial,selection,caster.id),g);
   if(result.status!=='completed'){if(JSON.stringify(result.snapshot.state)!==JSON.stringify(start.state))throw Error('a refused cast changed something');continue;}
   accepted++;
   const state=result.snapshot.state as Combatant[],me=state.find(c=>c.id===caster.id)!,fear=frail?1:0;
   same('actions left',me.actionsRemaining,3-Number(system.time.value));same('slots used',me.spellcasters![0].slotsUsed[rank],1);
   same('AC',getEffectiveAC(me,null,state,tiles).ac,want.ac+level-fear);
   same('temporary Hit Points',me.tempHp,Math.max(pool,want.temporaryHp));
   same('size',[me.size,footprintWidth(me)],[want.size,widths[want.size]]);
   for(const mode of ['land','fly','climb','swim'] as const)same(mode+' Speed',mode==='land'?me.speedFt:me.alternateSpeeds?.[mode]??0,want.speeds[mode]??0);
   same('burrow Speed',reviewedBurrowSpeed(me)??0,want.speeds.burrow??0);
   if(want.speeds.land&&movementAllowanceFt(me,state,'stride')!==want.speeds.land)throw Error('Stride covers '+movementAllowanceFt(me,state,'stride'));
   for(const k of ['athletics','acrobatics','stealth'] as const){
    const named=new RegExp('\\b'+k,'i').test(plain(system.description.value).split('You also gain')[0]),either=/Acrobatics \(([^)]*)\)/.exec(plain(system.description.value))?.[1],given=named&&(!either||either.includes(form.name.toLowerCase())===(k==='acrobatics')),penalty=new RegExp(k+' modifier -(\\d+)','i').exec(plain(system.description.value))?.[1];
    same(k,me.skills[k],penalty?-Number(penalty):given?Math.max(want.skill!,caster.skills[k]!):caster.skills[k]);
   }
   for(const [sense,feet] of [['scent','scent'],['echolocation','echolocation'],['tremorsense','tremorsense']] as const){const said=new RegExp(feet+' (\\d+) feet').exec(plain(system.description.value).split('You also gain')[0]+want.own)?.[1];same(sense,me.senseRanges?.[sense]??0,Number(said??0));}
   same('vision',me.vision,/darkvision/i.test(plain(system.description.value).split('You also gain')[0]+want.own)?'darkvision':'low-light');
   // Exactly the printed Strikes, with the listed damage and nothing of the character's own.
   same('Strikes',me.weapons.map(w=>[w.name.toLowerCase(),w.isRanged]),want.attacks.map(a=>[a.name,a.ranged]));
   for(const [i,a] of want.attacks.entries()){
    const w=me.weapons[i],to=getEffectiveAttackBonus(me,w,foe,0).bonus;
    same(a.name+' attack',to,Math.max(want.attack,strong?own:-9)-fear-(a.volley?2:0));
    if(!a.ranged)same(a.name+' reach',meleeReachFt(me,w),me.size==='Tiny'&&a.reach===5?0:a.reach);else same(a.name+' range',w.rangeIncrementFt,a.range);
    const deal=(critical:boolean,face:(n:number)=>number)=>planStrikeDamage(me,foe,w,state,1,critical,true,false,undefined,face);
    const main=a.dice*(want.double?2:1)+(/increase damage by one damage die/.test(plain(system.description.value))&&rank>=9?1:0),bonus=rank>base&&want.bonus?want.bonus:a.bonus??want.bonus,packets=(critical:boolean)=>{
     const hit=deal(critical,()=>1),out:Record<string,number>={[w.damageType]:hit.baseDmg};for(const p of hit.extraPackets)out[p.type]=(out[p.type]??0)+p.amount;return out;};
    const ordinary:Record<string,number>={[a.type]:main+bonus};
    for(const x of a.extra){const [,n,d,held,t]=/^(\d+)(d\d+)? (persistent )?([a-z]+)/.exec(x)!;if(!held&&t!=='bleed')ordinary[t]=(ordinary[t]??0)+Number(n)*(d&&want.double?2:1);}
    const got=packets(false);if(!/increase damage by/.test(plain(system.description.value)))same(a.name+' damage',got,ordinary);else same(a.name+' damage',got[a.type],main+bonus);
    same(a.name+' persistent damage',deal(false,()=>1).persistentOnHit.map(p=>p.type),a.extra.filter(x=>/persistent/.test(x)&&!/critical/.test(x)).map(x=>/([a-z]+)$/.exec(x)![1]));
   }
   // What a battle form cannot do.
   if(!spellCastingIssue(me,option.spell))throw Error('it can still cast spells');
   same('manipulate actions',!combatActionRestrictions(me,{id:'open-door',traits:['manipulate']}).length,want.hands);
   if(!combatActionRestrictions(me,{id:'speak',traits:['linguistic']}).length)throw Error('it can still speak');
   if(planEquipmentAction(state,me.id,'basic:draw',{kind:'weapon',itemId:'blade'} as never,g as never).route!=='rejected')throw Error('it can still use gear');
   if(me.weapons.some(w=>w.id==='blade')||me.shield)throw Error('gear was not absorbed');
   // A real Strike with the form's first attack.
   for(const w of me.weapons){
    const near=state.map(c=>c.id==='foe'?{...c,x:me.x+footprintWidth(me),y:me.y}:c),struck=dispatchCombatAction(initialCombatantSnapshot(near),strikeRequest('strike-'+trial,me.id,'foe',w.id),0,{encounter,tileMap:open,strike:{...g,tileMap:open,turnOwnerId:me.id}} as never,{next:()=>.7});
    if(struck.route.route!=='resolver'||struck.route.result.status!=='completed'||struck.snapshot.state.find(c=>c.id==='foe')!.currentHp>=900)throw Error('its '+w.name+' does not land: '+JSON.stringify(struck.route,(k,v)=>k==='state'||k==='snapshot'?undefined:v));
   }
   const weak=[...(plain(system.description.value).split('You also gain')[0].match(/weakness (\d+) to physical/i)??[])][1];
   if(weak)same('physical weakness',resolveDamagePackets(me,[{type:'slashing',amount:20}]).total,20+Number(weak));
   // A saved form loads, and an altered one does not.
   const saved=JSON.parse(JSON.stringify(me)) as Combatant,issue=battleFormCheckpointIssue(saved);
   if(issue)throw Error('a saved form is refused: '+issue);
   if(!battleFormCheckpointIssue({...saved,ac:saved.ac+1})||!battleFormCheckpointIssue({...saved,battleForm:undefined}))throw Error('an altered form loads');
   // Resistances, and what a spell from the form's own tradition adds.
   const said=plain(String(system.description.value)).replace(/’/g,"'"),matches=want.row?.tradition===tradition,extra=want.row&&matches?new RegExp(want.row.tradition+' resistance (\\d+) (?:to|against) ([a-z, ]+?)(?: damage)?[;.]','i').exec(said):null;
   for(const m of [...want.own.matchAll(/resistance (\d+) to ([a-z]+)/g),...(extra&&extra[2]!=='magic'?[...extra[2].matchAll(/[a-z]+/g)].filter(t=>t[0]!=='and').map(t=>['',extra[1],t[0]]):[])]){
    const type=m[2]==='physical'?'slashing':m[2],got=resolveDamagePackets(me,[{type:type as 'fire',amount:40}]).total;
    if(got>40-Number(m[1]))throw Error('resistance to '+m[2]+' leaves '+got+' of 40');
   }
   if(want.row){
    const magic=resolveDamagePackets(me,[{type:'cold',amount:40}],undefined,{magical:true}).total,cold=resolveDamagePackets(me,[{type:'cold',amount:40}]).total;
    if(want.row.type!=='cold')same('cold magic',cold-magic,extra?.[2]==='magic'?5:0);
    // The breath, on a creature that rolls a natural 1, then not again at once.
    const dice=10+(rank>=8?4:0),[lent]=lentActivities(me,600),mid=me.y+Math.floor(footprintWidth(me)/2),near=state.map(c=>c.id==='foe'?{...c,x:me.x+footprintWidth(me),y:mid}:c.id===me.id?{...c,actionsRemaining:3}:c),choice={kind:'lent-activity' as const,sourceId:entry.sourceId,aim:{x:me.x+footprintWidth(me),y:mid}},at={...g,tileMap:open,turnOwnerId:me.id} as never;
    same('breath',[lent.activity.actions,lent.activity.target,lent.activity.save,lent.activity.damage,lent.activity.dc],[2,{kind:'area',shape:want.row.shape,rangeFt:want.row.shape==='cone'?30:100,sizeFt:want.row.shape==='cone'?30:100,includeOrigin:false},want.row.save,[{formula:dice+'d6',type:want.row.type}],20-fear]);
    const blown=routePlayerSaveAbility(initialCombatantSnapshot(near),'breath-'+trial,me.id,choice,at,{next:()=>0});
    if(blown.kind!=='native'||blown.result.status!=='completed')throw Error('its breath fails: '+JSON.stringify('reason' in blown?blown.reason:blown.result.status));
    same('breath damage',900-blown.result.snapshot.state.find(c=>c.id==='foe')!.currentHp,2*dice);
    if(routePlayerSaveAbility(blown.result.snapshot,'again-'+trial,me.id,choice,at,{next:()=>0}).kind==='native')throw Error('it breathes twice at once');
   }
   // Dismiss, or the end of the duration, gives everything back.
   const back=(after:Combatant,how:string)=>{
    const {actionsRemaining:_a,conditions:_c,spellcasters:_s,tempHp,temporaryHpSource:_t,temporaryHpExpiresWith:_e,temporaryHpTurnDuration:_d,rageTempHp:_r,hymnTempHpSourceId:_h,...rest}=after,{actionsRemaining:_a2,conditions:_c2,spellcasters:_s2,tempHp:_p2,temporaryHpSource:_t2,...were}=caster;
    const tidy=(o:object)=>JSON.stringify(Object.entries(o).filter(([k,v])=>v!==undefined&&!['x','y','zFt','mostRecentAction','castBeforeThisAction'].includes(k)).sort(([a],[b])=>a<b?-1:1));
    if(tidy(rest)!==tidy(were))throw Error(how+' did not restore the caster: '+tidy(rest)+' was '+tidy(were));
    same(how+' temporary Hit Points',tempHp,pool>=want.temporaryHp?pool:0);
   };
   const choices=dismissSustainChoices(state,me.id);
   if(choices.length!==1)throw Error('it cannot be Dismissed');
   back(planNativeEffectLifecycle(state,me.id,me.id,me.id,choices[0].name,choices[0].applicationId,'dismiss')!.find(c=>c.id===me.id)!,'Dismiss');
   let aged=state;const rounds=minutes*10;
   for(let i=0;i<rounds-1;i++)aged=tickConditionDurations(aged,[me.id],'start',{encounter,tileMap:tiles}).combatants;
   if(!aged.find(c=>c.id===me.id)!.battleForm)throw Error('it ended early');
   back(tickConditionDurations(aged,[me.id],'start',{encounter,tileMap:tiles}).combatants.find(c=>c.id===me.id)!,'the last round');
  }catch(e){failures.push(label+': '+(e instanceof Error?e.message:String(e)));}
 }
 for(const need of ['too few actions','already polymorphed'])if(!seen.has(need)&&trials>=60&&!stopAtFirst)failures.push(entry.sourceId+': never tried '+need);
 return {trials:ran,accepted,disrupted:0,gaps:[],failures};
}

/** A focus spell that takes the forms of other spells. Those spells' own forms are held to their text above, so
 * here each form must equal what the lending spell gives at the same rank, from the rank the text names on. */
export function checkBorrowedForms(entry:CompiledEntry,doc:SourceDoc,random:RandomSource):ReactionResult{
 const {system}=doc,text=String(system.description.value),failures:string[]=[],seen=new Set<string>(),item='@UUID\\[Compendium\\.pf2e\\.spells-srd\\.Item\\.([^\\]]+)\\]';
 const lenders=[...new RegExp('You can polymorph into any form listed in '+item).exec(text)?.slice(1).map(name=>({name,rank:1}))??[],...[...text.matchAll(new RegExp('Heightened \\((\\d+)\\w\\w\\)(?:</strong>)?\\s*You can also transform into the forms listed in '+item,'g'))].map(m=>({name:m[2],rank:Number(m[1])})),
  // One form of a spell, in place of what the spell gives its caster in their own shape.
  ...[...text.matchAll(new RegExp('Heightened \\((\\d+)\\w\\w\\)(?:</strong>)?\\s*You can choose to take on the (\\w+)(?: elemental)? battle form from '+item+' instead of gaining','g'))].map(m=>({name:m[3],rank:Number(m[1]),only:m[2]})),
  ...[...text.matchAll(new RegExp("You gain the effects of "+item+", heightened to [^,]+['’]s (?:level|rank), and you can only transform into an? ([a-z ]+)\\.",'g'))].map(m=>({name:m[1],rank:Number(doc.system.level.value),only:m[2].toLowerCase()}))];
 const beside=lenders.some(l=>'only' in l)&&!/You gain the effects of /.test(text);
 // No form gains anything past rank 9, and a rank 10 slot has its own rules: rank 10 is held to rank 9.
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'comb-pc-caster',nowSeconds:600} as unknown as StrikeGeometry;
 let ran=0,accepted=0;
 if(!lenders.length)failures.push(entry.sourceId+': no lending spell in its text');
 const minRank=Number(doc.system.level.value);
 for(let rank=minRank;rank<=10;rank++){
  const level=rank*2-(random.next()<.5&&rank<10?0:1),mine=resolveSpellEntry(doc.name,minRank,'focus',level,true),lentRank=Math.min(rank,9),open=lenders.filter(l=>l.rank<=rank).map(l=>({spell:resolveSpellEntry(l.name,lentRank,'primal',level),only:'only' in l?l.only:undefined}));
  const person1=(spell:SpellEntry,over:Partial<Combatant>={})=>person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:10,y:10,ac:31,speedFt:25,actionsRemaining:3,freeHands:2,attacksThisTurn:0,tempHp:0,playerAttributes:{str:4,dex:4,con:2,int:0,wis:4,cha:0},className:'Animist',skills:{athletics:2,acrobatics:2,stealth:2},
   weapons:[weapon({id:'fist',name:'Fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',attackBonus:3,traits:['unarmed','agile'],isRanged:false,reachFt:5})],conditions:[],focusSpells:spell.isFocus?[spell]:[],focusPointsCurrent:1,focusPointsMax:1,
   spellcasters:[{name:'Fuzz',tradition:'primal',castingType:'spontaneous',ability:'wis',attackBonus:10,spellDC:20,slotsMax:{[lentRank]:1},slotsUsed:{},spells:spell.isFocus?[]:[spell]} as unknown as SpellcasterProfile],...over});
  const cast=(spell:SpellEntry,choice:string|undefined,over?:Partial<Combatant>)=>{
   const caster=person1(spell,over),option=buildCastOptions(person1(spell)).find(o=>o.spell.name===spell.name)!,start=initialCombatantSnapshot([caster,person({id:'foe',side:'enemy',level,x:18,y:10})]);
   return executeCompiledEffectSpell(start,compiledEffectSpellRequest('cast',{actorId:caster.id,optionKey:option.key,rank:spell.isFocus?rank:lentRank,actionCost:spell.actions as 1,...(choice?{programChoice:choice}:{})},caster.id),0,g,random,option.spell);
  };
  const forms=open.flatMap(({spell,only})=>(battleFormChoices(spell)??[{key:undefined,sourceLabel:spell.name}]).filter(c=>!only||c.sourceLabel.toLowerCase()===only).map(c=>({spell,key:c.key,name:c.sourceLabel})));
  try{
   if(lenders.some(l=>'only' in l)&&!beside&&!forms.length)throw Error('the lending spell has no such form');
   same('choices at rank '+rank,battleFormChoices(mine)?.filter(c=>c.key!==OWN_SHAPE).map(c=>c.sourceLabel),forms.length>(beside?0:1)?forms.map(f=>f.name):undefined);
   if(beside&&battleFormChoices(mine)?.some(c=>c.key===OWN_SHAPE)!==(forms.length?true:undefined))throw Error('the caster cannot keep their own shape');
   if(!forms.length){seen.add('rank '+rank);continue;}
   for(const form of forms){
    ran++;
    const own=battleFormChoices(mine)?.find(c=>c.sourceLabel===form.name)?.key,took=cast(mine,own),lent=cast(form.spell,form.key);
    if(took.status!=='completed'||lent.status!=='completed')throw Error(form.name+' was refused');
    accepted++;
    const a=took.snapshot.state[0] as Combatant,b=lent.snapshot.state[0] as Combatant;
    for(const key of ['ac','size','speedFt','alternateSpeeds','weapons','skills','resistances','weaknesses','senseRanges','vision','tempHp','x','y'] as const)same(form.name+' '+key,a[key]??null,b[key]??null);
    same('Focus Points',a.focusPointsCurrent,0);same('actions',a.actionsRemaining,3-Number(system.time.value));
    if(battleFormCheckpointIssue(a))throw Error(battleFormCheckpointIssue(a));
    // Sustained borrowed forms last while Sustained; non-sustained forms last their stated duration without sustaining.
    let all:readonly Combatant[]=took.snapshot.state;
    const boundary=(phase:'start'|'end')=>{all=tickConditionDurations(all as Combatant[],['comb-pc-caster'],phase,{encounter,tileMap:new Map()}).combatants;},end=()=>boundary('end'),begin=()=>{boundary('start');all=all.map(c=>({...c,actionsRemaining:3}));};
    end();if(!all[0].battleForm)throw Error('ended with the turn it was cast');
    begin();
    if(system.duration?.sustained){
     const [choice]=sustainConditionChoices(all,'comb-pc-caster');if(!choice)throw Error('it cannot be Sustained');
     const kept=planNativeEffectLifecycle(all,'comb-pc-caster','comb-pc-caster',choice.targetId,choice.name,choice.applicationId,'sustain');if(!kept)throw Error('Sustain was refused');
     end();if(all[0].battleForm)throw Error('went on without a Sustain');
     all=kept;end();if(!all[0].battleForm)throw Error('ended although Sustained');
    }else{
     end();if(!all[0].battleForm)throw Error('ended early without Sustain');
    }
    seen.add('rank '+rank);
   }
   for(const [over,choice,said] of [[{actionsRemaining:0},undefined,'too few actions'],[{focusPointsCurrent:0},undefined,'no Focus Point'],[{conditions:[{name:'Enlarged' as const,sourceId:'x',durationRounds:5,sizeChange:{originalSize:'Medium' as const,reachBonusFt:5,meleeDamageBonus:2}}]},undefined,'already polymorphed'],[{},'no-such-form','no such form']] as const){
    if(cast(mine,choice??battleFormChoices(mine)?.filter(c=>c.key!==OWN_SHAPE)[0].key,over as Partial<Combatant>).status==='completed')throw Error('an illegal cast went through: '+said);
    seen.add(said);
   }
  }catch(error){failures.push(entry.sourceId+' rank '+rank+': '+(error instanceof Error?error.message:String(error)));}
 }
 const must=[...Array.from({length:11-minRank},(_,i)=>'rank '+(i+minRank)),'too few actions','no Focus Point','already polymorphed','no such form'];
 return {trials:ran,accepted,disrupted:0,gaps:must.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k),failures};
}
