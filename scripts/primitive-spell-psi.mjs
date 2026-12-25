/** The psi forms of a psychic's cantrips: what a conscious mind changes about the
 * ordinary cantrip, and what its amp makes of it. A form is a program of its own,
 * named "<cantrip> (Psi)" or "<cantrip> (Amp)" and keyed by the cantrip's source id
 * with that form, so the ordinary cantrip of another caster never changes.
 * Every form cites the sentences of the conscious mind (or the cantrip) it was read from. */
import {DIRECTIONS,maneuver} from './primitive-spell-maneuvers.mjs';
const clean=html=>html.replace(/@UUID\[[^\]]*?\.([^.\]]+)\](\{[^}]*\})?/g,'$1').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const attack=(rangeMode,extra={})=>({primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode,...extra}});
const onHit=(success,criticalSuccess,failure=[])=>({primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure,success,criticalSuccess}}});
const packets=(list,multiplier=1,extra={})=>({primitive:'damage.combat-application',input:{recipient:'recipient',packets:list,multiplier,rounding:'whole-roll',...extra}});
const push=feet=>({primitive:'movement.forced',input:{recipient:'recipient',direction:'away',feet}});
const ranks=make=>Object.fromEntries(Array.from({length:10},(_,i)=>[String(i+1),make(i+1)]));
const alternatives=(row,change)=>ranks(r=>({alternatives:Object.fromEntries(Object.entries(row.profiles[String(r)].alternatives).map(([key,steps])=>[key,change(key,structuredClone(steps),r)]))}));
const branchesOf=steps=>steps.find(s=>s.input.branches).input.branches;
/** Held whatever the Shove does: the slowing lasts until the turn a Sustain must renew it. */
const gripped=vector=>{
 const steps=maneuver('shove',vector),slowed=()=>({primitive:'effect.check-modifier',input:{recipient:'recipient',value:-10,type:'circumstance',selector:'all Speeds',duration:{boundary:'end',owner:'origin',turn:'next'}}});
 for(const branch of Object.values(branchesOf(steps)))branch.push(slowed());
 return steps;
};
/** From 4th rank: a Disarm instead of a Shove. The hand grabs what it knocks loose. */
const disarming=()=>{const steps=maneuver('disarm'),b=branchesOf(steps);for(const d of ['criticalFailure','failure','success'])b[d].push(...gripped().at(-1).input.branches.failure);b.criticalSuccess[0].input.carries=true;return steps;};
const phased={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:phased-cover',name:'Phased Cover',value:1,duration:{value:1,unit:'round'}}};
const noTeleport={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:teleport-blocked',name:'Teleport Blocked',value:null,duration:{value:1,unit:'round'}}};
const phaseBolt=(row,change)=>ranks(r=>{const steps=structuredClone(row.profiles[String(r)]);change?.(steps,r);const b=branchesOf(steps);for(const d of ['success','criticalSuccess'])b[d].push(structuredClone(phased));return steps;});
/** The pulse reaches 30 feet around its caster, so it needs no target. */
const senses=bonus=>({target:'self',rangeFt:30,profiles:ranks(r=>[{primitive:'effect.magic-sense',input:{radiusFt:30,saveBonus:bonus(r),rounds:3}}])});
const LOCKED=[['strike','Strike'],['stride','Stride'],['cast-a-spell','Cast a Spell']];
const forbids=()=>({target:'enemy',castChoice:{alternatives:LOCKED.map(([key,sourceLabel])=>({key,sourceLabel}))},variantRanges:Object.fromEntries(LOCKED.map(([key])=>[key,30])),
 profiles:ranks(r=>({alternatives:Object.fromEntries(LOCKED.map(([action])=>[action,[{primitive:'effect.forbidden-action',input:{recipient:'recipient',action,dice:r+1}}]]))}))});
/** One entry per form: the conscious mind, the sentences it rests on, and the row it makes of the ordinary program. */
const FORMS=[
 {spell:'Telekinetic Projectile',form:'Psi',mind:'The Distant Grasp',says:['Increase the range of telekinetic projectile to 60 feet'],
  row:row=>({rangeFt:60,variantRanges:Object.fromEntries(Object.keys(row.variantRanges).map(k=>[k,60]))})},
 {spell:'Telekinetic Projectile',form:'Amp',mind:'The Distant Grasp',says:['On a success, you push the target 5 feet away from you, and on a critical success, you push the target 10 feet away from you in addition to dealing double damage','The damage increases by 2d6 instead of by 1d6'],
  row:row=>({rangeFt:60,variantRanges:Object.fromEntries(Object.keys(row.variantRanges).map(k=>[k,60])),
   profiles:alternatives(row,(type,_steps,r)=>[attack('ranged'),onHit([packets([{formula:2*r+'d6',type}]),push(5)],[packets([{formula:2*r+'d6',type}],2),push(10)])])})},
 {spell:'Frostbite',form:'Psi',mind:'The Oscillating Wave',says:['The range of your frostbite increases to 120 feet'],row:()=>({rangeFt:120})},
 {spell:'Frostbite',form:'Amp',mind:'The Oscillating Wave',says:['The orb deals 3d4 cold damage. You gain temporary Hit Points equal to half the damage the target takes (after applying resistances and the like). You lose any remaining temporary Hit Points after 1 minute','The initial damage increases by 2d4 instead of 1d4. The weakness on a critical failure increases by 1'],
  row:()=>({rangeFt:120,profiles:ranks(r=>[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},
   {primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([degree,multiplier])=>[degree,multiplier?[
    ...(multiplier===2?[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'weakness',damageType:'bludgeoning',value:r}],duration:{value:1,unit:'round'}}}]:[]),
    {...packets([{formula:2*r+1+'d4',type:'cold'}],multiplier),result:'settled'},
    {primitive:'vitality.temporary-hp',using:'settled',input:{recipient:'origin',valueBinding:'prior-damage',multiplier:.5,duration:{value:1,unit:'minute'}}}]:[]]))}}])})},
 {spell:'Ignition',form:'Psi',mind:'The Oscillating Wave',says:['When using ignition as a ranged attack, increase the range to 60 feet. When using ignition as a melee attack, your reach increases by 5 feet'],
  row:()=>({rangeFt:60,variantRanges:{ranged:60,melee:10}})},
 {spell:'Ignition',form:'Amp',mind:'The Oscillating Wave',says:['The initial damage changes to 1d10 fire damage plus 1 fire splash damage','increase the damage dice of the initial damage from d10s to d12s','You are not harmed by splash damage from amped ignition','the initial damage increases by 1d10 (1d12 for melee) and the splash damage increases by 1. The persistent fire damage on a critical hit increases by 1d4'],
  row:row=>({rangeFt:60,variantRanges:{ranged:60,melee:10},profiles:alternatives(row,(mode,steps,r)=>{
   const initial=[{formula:r+(mode==='melee'?'d12':'d10'),type:'fire'}],persistent=branchesOf(steps).criticalSuccess[0].input.persistent;
   const splash=degree=>({primitive:'damage.splash',input:{degree,amount:r,type:'fire',spares:'origin'}});
   return [attack(mode),onHit([packets(initial,1,{unscaled:[{amount:r,type:'fire'}]}),splash('success')],[packets(initial,2,{persistent,unscaled:[{amount:r,type:'fire'}]}),splash('criticalSuccess')],[splash('failure')])];})})},
 {spell:'Thermal Stasis',form:'Amp',mind:'The Oscillating Wave',says:["The spell's duration becomes 1 minute"],
  row:row=>({profiles:ranks(r=>structuredClone(row.profiles[String(r)]).map(s=>({...s,input:{...s.input,duration:{value:1,unit:'minute'}}})))})},
 {spell:'Daze',form:'Psi',mind:'The Silent Whisper',says:['The range increases to 120 feet'],row:()=>({rangeFt:120})},
 {spell:'Imaginary Weapon',form:'Amp',mind:'The Tangible Dream',says:['You can target two creatures, making an attack against each',"you don't increase your multiple attack penalty until after you make all the spell attack rolls",'The damage increases by 2d6 instead of 1d6'],
  row:row=>({sharedTargets:2,manualFollowups:undefined,profiles:alternatives(row,(_key,steps,r)=>{steps[0].input.volley=true;for(const list of Object.values(branchesOf(steps)))for(const leaf of list)if(leaf.input.packets)leaf.input.packets=[{formula:2*r+'d6',type:'force'}];return steps;})})},
 {spell:'Phase Bolt',form:'Psi',mind:'The Unbound Step',says:["On a success, reduce the target's circumstance bonus to AC (if any) by 1 until the beginning of your next turn"],
  row:row=>({profiles:phaseBolt(row)})},
 {spell:'Phase Bolt',form:'Amp',mind:'The Unbound Step',says:['The target is Off-Guard against the attack',"the bolt ignores an amount of Hardness or resistance to piercing damage equal to half the spell's rank","The bolt's damage increases by 2d4 instead of 1d4","On a critical success, the target can't be affected by teleportation effects until the start of your next turn"],
  row:row=>({profiles:phaseBolt(row,(steps,r)=>{steps[0].input.offGuard=true;const b=branchesOf(steps),bypass=Math.floor(r/2);
   for(const [d,m] of [['success',1],['criticalSuccess',2]])b[d]=[packets([{formula:2*r+1+'d4',type:'piercing'}],m,bypass?{bypass:{type:'piercing',value:bypass}}:{})];b.criticalSuccess.push(structuredClone(noTeleport));})})},
 {spell:'Message',form:'Psi',mind:'The Silent Whisper',says:["Your message spell can travel up to 120 feet to reach the target, bending around walls and obstacles; this means you don't need a straight line of effect or line of sight to cast message as long as you know the target's space and there is an unblocked path of 120 feet or less that can reach them"],
  row:()=>({target:'creature',rangeFt:120,bendsAroundWalls:true,profiles:ranks(()=>[{primitive:'effect.communicate',input:{recipient:'recipient'}}])})},
 {spell:'Message',form:'Amp',mind:'The Silent Whisper',says:['Your message spell can travel up to 120 feet','The target of the message can immediately spend its reaction to Step or Stride'],
  row:()=>({target:'creature',rangeFt:120,bendsAroundWalls:true,profiles:ranks(()=>[{primitive:'movement.granted-reaction',input:{recipient:'recipient'}}])})},
 {spell:'Figment',form:'Psi',mind:'The Tangible Dream',says:['The range of figment increases to 60 feet'],row:()=>({rangeFt:60})},
 {spell:'Figment',form:'Amp',mind:'The Tangible Dream',says:['you can create a particularly distracting illusion as part of its normal effects',"Choose an unoccupied square within the spell's range",'The illusion in that square provides flanking for a single melee attack made before the beginning of your next turn',"you can move it to any unoccupied square in the spell's range","The flanking illusion can't provide its benefit against any creature who has disbelieved the figment"],
  row:row=>({rangeFt:60,profiles:ranks(r=>[{primitive:'effect.flanking-illusion',input:{}},...structuredClone(row.profiles[String(r)])])})},
 {spell:'Detect Magic',form:'Psi',mind:'The Infinite Eye',says:["you're aware of any creature in the emanation affected by a spell or carrying a magic item"],row:()=>senses(()=>0)},
 {spell:'Detect Magic',form:'Amp',mind:'The Infinite Eye',says:['When you detect the presence of magic on an enemy or hazard, you gain a +1 status bonus to saves against magic originating from that enemy or hazard for 3 rounds','you get the bonus against all of them','The status bonus to saves against magic increases to +2'],row:()=>senses(r=>r>=7?2:1)},
 {spell:'Guidance',form:'Psi',mind:'The Infinite Eye',says:['The range of guidance increases to 120 feet'],row:()=>({rangeFt:120})},
];
const mark=(name,value)=>[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:'+name.toLowerCase().replace(/[()]/g,'').replace(/ /g,'-'),name,value,duration:{value:10,unit:'round'}}}];
/** Bursts that never overlap: one roll of damage, and a save for each creature in them. */
const bursts=(keys,formulas,types,statistic,criticalFailure=[])=>[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',...(formulas.length>1?{formulas}:{formula:formulas[0]}),rollPolicy:'shared-action'}},
 ...keys.flatMap(k=>[{primitive:'check.roll',result:'save-degree-'+k,input:{kind:'save',statistic,actor:'recipient',basic:true},recipientGroup:k},
  {primitive:'composition.branch',input:{on:'save-degree-'+k,branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([degree,multiplier])=>[degree,multiplier?[
   {primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',...(types.length>1?{types}:{type:types[0]}),multiplier,valueBinding:'prior-shared-roll'},recipientGroup:k},
   ...(multiplier===2?criticalFailure.map(leaf=>({...structuredClone(leaf),recipientGroup:k})):[])]:[]]))}}])];
/** A lens of warped space: ten feet of range at first, five more every three ranks. */
const lens=fixed=>({profiles:ranks(r=>[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:false,lens:{ft:10+5*Math.floor((r-1)/3),...(fixed?{fixed:true}:{})},duration:{...(fixed?{}:{sustained:true}),value:10,unit:'round'}}}])});
const REND=['burst-1','burst-2','burst-3'],rendDice=r=>1+Math.floor((r-1)/2)+'d6';
const stunned={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:dfCMdR4wnpbYNTix',name:'Stunned',value:1}};
/** Cantrips only psychics have: the spell itself, and what of its text the program was read from. */
const UNIQUE=[
 {spell:'Telekinetic Rend',says:['your choice of 1d6 bludgeoning or 1d6 slashing damage to all creatures in the area, with a basic Fortitude save','takes damage only once','The damage increases by 1d6'],
  row:()=>({target:'area',area:{type:'burst',value:5},multiArea:{keys:REND.slice(0,2),overlap:'disjoint',minimum:1},castChoice:{alternatives:[{key:'bludgeoning',sourceLabel:'Bludgeoning'},{key:'slashing',sourceLabel:'Slashing'}]},
   profiles:ranks(r=>({alternatives:Object.fromEntries(['bludgeoning','slashing'].map(type=>[type,bursts(REND.slice(0,2),[rendDice(r)],[type],'fortitude')]))}))})},
 {spell:'Forbidden Thought',says:['Choose "Strike," "Stride," "Cast a Spell,"','If the creature attempts that action on its next turn, it must surmount your lock to do so, causing it to take 2d6 mental damage (with a basic Will save). The target is then temporarily immune for 1 minute','The damage increases by 1d6'],
  row:()=>forbids()},
 {spell:'Distortion Lens',says:["If your or an ally's ranged attack passes through the lens, the attack gains an additional 10 feet of range","if an enemy's ranged attack would pass through the lens, it requires an additional 10 feet of range","an enemy whose space overlaps the lens doesn't reduce the range of its ranged attacks",'The first time each round you Sustain the Spell, you can choose to relocate it','by an additional 5 feet'],
  row:()=>({target:'area',area:{type:'burst',value:5},areaTerrain:true,...lens()})},
 {spell:'Glimpse Weakness',says:["The first ally that hits the target with a successful Strike deals additional precision damage equal to 1 + this spell's rank, and then the spell ends"],
  row:()=>({target:'enemy',profiles:ranks(r=>mark('Glimpse Weakness',1+r))})},
];
FORMS.push(
 {spell:'Telekinetic Hand',form:'Amp',mind:'The Distant Grasp',says:['Target a creature of Medium size or smaller with the amped spell instead of an object. You attempt to Shove the target in a direction of your choice, rolling a spell attack roll against its Fortitude DC instead of an Athletics check. The creature takes a –10-foot circumstance penalty to its Speeds until the spell ends','Starting the round after you Cast the Spell, the first time each round you Sustain the Spell, you can attempt to Shove the creature again',"If you knock an item out of the creature's grasp in this way, the telekinetic hand immediately grabs it"],
  row:row=>({target:'enemy',targetText:'1 creature of Medium size or smaller',traits:[...row.traits,'attack'],sustainRepeat:{rounds:100,holdsTarget:true},
   castChoice:{alternatives:[...DIRECTIONS.map(([key,label])=>({key,sourceLabel:'Shove '+label.toLowerCase()})),{key:'disarm',sourceLabel:'Disarm'}]},variantRanges:Object.fromEntries([...DIRECTIONS.map(([key])=>key),'disarm'].map(key=>[key,row.rangeFt])),
   profiles:ranks(r=>({alternatives:{...Object.fromEntries(DIRECTIONS.map(([key,,vector])=>[key,gripped(vector)])),...(r>=4?{disarm:disarming()}:{})}}))})},
 {spell:'Telekinetic Rend',form:'Amp',mind:'The Distant Grasp',says:['The bursts deal 1d6 bludgeoning damage and 1d6 slashing damage, instead of the usual damage. A creature that critically fails its save is also Stunned','Both types of damage increase by 1d6 instead of just one. Add a third non-overlapping 5-foot burst to the area'],
  row:()=>({multiArea:{keys:REND,overlap:'disjoint',minimum:1},multiAreaRankCounts:Object.fromEntries(Array.from({length:10},(_,i)=>[String(i+1),i+1>=3?3:2])),castChoice:undefined,
   profiles:ranks(r=>bursts(r>=3?REND:REND.slice(0,2),[rendDice(r),rendDice(r)],['bludgeoning','slashing'],'fortitude',[stunned]))})},
 {spell:'Forbidden Thought',form:'Amp',mind:'The Silent Whisper',says:["If the target fails its save, it's also Stunned"],row:()=>forbids()},
 {spell:'Distortion Lens',form:'Amp',mind:'The Unbound Step',says:['The duration of the spell becomes 1 minute, but you cannot Sustain the spell to reposition the lens',"Once during a Medium or smaller ally's move action, the ally can move into and out of the lens's area without those spaces counting against the total distance moved",'the lens is difficult terrain for your enemies'],row:()=>lens(true)},
 {spell:'Glimpse Weakness',form:'Amp',mind:'The Infinite Eye',says:['The additional precision damage is 1d4+1','The additional precision damage increases by 1d4+1'],
  row:()=>({profiles:ranks(r=>mark('Glimpse Weakness (Amp)',1+Math.floor((r-1)/2)))})},
);
/** A published cantrip with no ordinary program of its own, for a form that replaces what it does. */
export const ordinaryCantrip=(sources,hash)=>name=>{
 const s=[...sources.values()].find(x=>x.type==='spell'&&x.name===name),sys=s?.system;
 if(!s?.publication.remaster||!sys.traits.value.includes('cantrip')||!/^[123]$/.test(String(sys.time.value)))return;
 return {sourceId:s.id,sourceFingerprint:hash(s),name,publication:s.publication.title,baseRank:0,cost:Number(sys.time.value),rangeFt:Number.parseInt(sys.range.value),cantrip:true,focus:false,traits:sys.traits.value,traditions:sys.traits.traditions,targetText:sys.target.value};
};
/** Rows for the cantrips only a psychic can learn. */
export function psychicCantripRows(sources,hash,requireThat,checkProgram){
 const byName=new Map([...sources.values()].filter(s=>s.type==='spell').map(s=>[s.name,s]));
 return UNIQUE.map(({spell,says,row:change})=>{
  const s=byName.get(spell),sys=s?.system,traits=sys?.traits.value??[];
  requireThat(s&&s.publication.remaster&&traits.includes('psychic')&&traits.includes('cantrip')&&sys.traits.traditions.length===0,'No psychic cantrip '+spell);
  const text=clean(sys.description.value);
  requireThat(says.every(t=>text.includes(t)),'Uncorroborated psychic cantrip '+spell);
  const row={sourceId:s.id,sourceFingerprint:hash(s),name:spell,publication:s.publication.title,baseRank:0,cost:Number(sys.time.value),rangeFt:Number.parseInt(sys.range.value),cantrip:true,focus:false,traits,traditions:[],targetText:sys.target.value,...change()};
  for(const [rank,steps] of Object.entries(row.profiles))for(const p of steps.alternatives?Object.values(steps.alternatives):[steps])checkProgram(p,row.sourceId,rank);
  return row;
 });
}
const beacon={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:homing-beacon',name:'Homing Beacon',value:null,duration:{value:10,unit:'round'}}};
/** Homing Beacon's amp: the cantrip as the psychic casts it, and a beacon on whoever it hits or fails its save. */
const marked=steps=>{
 const hit=steps.find(s=>s.input.on==='attack-degree');
 if(hit){for(const d of ['success','criticalSuccess'])hit.input.branches[d].push(structuredClone(beacon));return steps;}
 // A basic save: its damage and what a critical failure adds become one table of degrees.
 const {formula,type}=steps.find(s=>s.using==='save-degree').input,worst=steps.find(s=>s.input.when?.degree==='criticalFailure')?.input.then??[];
 const degree=(multiplier,riders=[])=>[packets([{formula,type}],multiplier),...structuredClone(riders)];
 return [steps[0],{primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:degree(2,[...worst,beacon]),failure:degree(1,[beacon]),success:degree(.5),criticalSuccess:[]}}}];
};
const BEACON_SPELLS=['Telekinetic Projectile (Psi)','Frostbite (Psi)','Ignition (Psi)','Daze (Psi)','Phase Bolt (Psi)','Imaginary Weapon'];
export function homingBeaconRows(rows,features,requireThat,checkProgram){
 const text=clean(features.get('Homing Beacon')?.system.description.value??'');
 requireThat(['Choose one creature hit by the spell','or that fails its save against the spell','For 1 minute, if the target would be','merely Concealed'].every(s=>text.includes(s)),'Uncorroborated Homing Beacon');
 return BEACON_SPELLS.map(name=>{
  const base=rows.find(r=>r.name===name),spell=name.replace(' (Psi)','');
  requireThat(base,'No program for Homing Beacon on '+name);
  const row={...structuredClone(base),sourceId:base.sourceId.split('#')[0]+'#beacon',name:spell+' (Homing Beacon)',psiText:text.slice(text.indexOf('Choose one creature')).trim(),
   profiles:ranks(r=>{const p=structuredClone(base.profiles[String(r)]);return p.alternatives?{alternatives:Object.fromEntries(Object.entries(p.alternatives).map(([k,s])=>[k,marked(s)]))}:marked(p);})};
  for(const [rank,steps] of Object.entries(row.profiles))for(const s of steps.alternatives?Object.values(steps.alternatives):[steps])checkProgram(s,row.sourceId,rank);
  return row;
 });
}
/** Rows for every form whose ordinary program is `rows`' own. */
export function psiFormRows(rows,features,requireThat,checkProgram,ordinary){
 return FORMS.map(({spell,form,mind,says,row:change})=>{
  const base=rows.find(r=>r.name===spell)??ordinary(spell),feature=features.get(mind);
  requireThat(base&&base.cantrip&&!base.focus&&feature?.type==='feat','No program or conscious mind for the psi form '+spell);
  const text=clean(feature.system.description.value);
  requireThat(text.includes(' '+spell+' ')&&says.every(s=>text.includes(s)),'Uncorroborated psi form '+spell+' ('+form+')');
  const row={...structuredClone(base),...change(base),sourceId:base.sourceId+'#'+form.toLowerCase(),name:spell+' ('+form+')',psiText:says.map(s=>s.replace(/\.$/,'')+'.').join(' ')};
  for(const key of Object.keys(row))if(row[key]===undefined)delete row[key];
  for(const [rank,steps] of Object.entries(row.profiles))for(const s of steps.alternatives?Object.values(steps.alternatives):[steps])checkProgram(s,row.sourceId,rank);
  return row;
 });
}
