// Headless check of a creature's constant abilities (slice 3.2). The oracle is
// the pinned Rule Element, read by the predicate reader of fuzz-passive-rules:
// for every kind of target, each of the creature's own Strikes must deal exactly
// the published dice more than the same creature without the ability, and every
// save degree must change exactly as published. The two things Rule Elements
// leave out (a melee-only or one-attack ability) are read from the text again.
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {applySaveFeatures} from '../src/lib/rules/combat/statistics';
import {spendConstantStrikeHit} from '../src/lib/rules/imports/creatureConstants';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,DegreeOfSuccess} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {sourcePredicate} from './fuzz-passive-rules';
import {creatureDistanceFt,footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {person,placementGap} from './fuzz-reaction-entries';

type Raw=Record<string,unknown>;
const order:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
/** Targets by what a predicate can ask, and the options each makes true. */
const conditions=['Off-Guard','Frightened','Sickened','Drained','Prone','Clumsy','Enfeebled','Stupefied','Immobilized','Grabbed','Restrained','Blinded'] as const;
const implied:Readonly<Record<string,readonly string[]>>={Grabbed:['immobilized','off-guard'],Restrained:['immobilized','off-guard'],Prone:['off-guard'],Blinded:['off-guard']};
const kinds:readonly [traits:string[],mode:string|undefined][]=[[['humanoid'],'living'],[['animal'],'living'],[['humanoid','holy'],'living'],[['undead'],'undead'],[['construct'],undefined]];
/** Which of its attacks the text limits an ability to, if any. */
function limits(text:string,weapon:{name:string;isRanged:boolean}):boolean{
 const said=text.replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\]/g,'$1').replace(/<[^>]*>/g,' ').toLowerCase();
 const range=/\b(melee|ranged) (?:[a-z]+ )?strikes?\b/.exec(said)?.[1],named=/\b(?:with (?:its|their)|with a melee|'s) (horns|trident|huntblade)\b/.exec(said)?.[1];
 return (!range||range==='ranged'===weapon.isRanged)&&(!named||weapon.name.toLowerCase().endsWith(named));
}
export interface ConstantPlay{readonly cases:number;readonly gap?:string;readonly failures:readonly string[]}
export function checkConstantEntry(entry:CompiledEntry,doc:SourceDoc,live:(actor:Combatant)=>Combatant=a=>a):ConstantPlay{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root),failures:string[]=[];
 if(gap)return {cases:0,gap,failures};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[instantiateCreature({compendiumId:root,id:'owner',spawnX:1,spawnY:1})],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData;
 const placed=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,owner=live({...placed,x:1,y:1,zFt:0} as Combatant),bare={...owner,abilities:(owner.abilities??[]).filter(a=>a.name!==doc.name),monsterSneakFormula:undefined} as Combatant;
 const rules=(doc.system.rules??[]) as Raw[],dice=rules.filter(r=>r.key==='DamageDice'),degrees=rules.filter(r=>r.key==='AdjustDegreeOfSuccess'),text=String(doc.system.description?.value??''),tiles=buildTileMap([]);
 let cases=0;
 const fail=(what:string)=>{if(failures.length<5)failures.push(entry.sourceId+': '+what);};
 // Every die shows a fixed face, so a total names the number of dice behind it.
 const face=3;
 const first=/the first time the [a-z -]+ hits with an? ([a-z -]+) attack in a round/i.exec(text);
 const toggle=first?rules.find(r=>r.key==='RollOption'&&r.domain==='damage'&&r.toggleable===true):undefined;
 const clock={encounterId:encounter.id,round:1};
 const firstRange=rules.some(r=>r.key==='RollOption'&&r.option==='target:range-increment:1'&&r.toggleable==='totm');

 for(const w of dice.length?owner.weapons:[])for(const [traits,mode] of kinds)for(const c of [undefined,...conditions])for(const critical of [false,true])for(const distant of firstRange&&w.isRanged?[false,true]:[false]){
  const target=person({id:'target',side:'pc',x:owner.x+footprintWidth(owner)+(distant?Math.ceil((w.rangeIncrementFt??0)/5)+1:0),y:1,ac:10,traits,conditions:c?[{name:c,value:1}]:[]}) as Combatant;
  const states=c?[c.toLowerCase(),...(implied[c]??[])]:[],off=states.includes('off-guard');
  const on=new Set([...states.map(s=>'target:condition:'+s),...traits.map(t=>'target:trait:'+t),...(mode?['target:mode:'+mode]:[]),w.isRanged?'item:ranged':'item:melee',
   // The head whose breath it is played with.
   'dragon-head:arcane',...(w.isRanged&&w.rangeIncrementFt&&creatureDistanceFt(owner,target)<=w.rangeIncrementFt?['target:range-increment:1']:[]),...(toggle&&w.name.toLowerCase()===first?.[1].toLowerCase()?[String(toggle.option)]:[])]);
  const plan=(a:Combatant,round=1)=>planStrikeDamage(a,target,w,[a,target],round,critical,off,false,{tileMap:tiles,encounterId:encounter.id},()=>face);
  try{
   const mine=plan(owner),without=plan(bare),expected=new Map<string,number>(),add=(kind:string,n:number)=>expected.set(kind,(expected.get(kind)??0)+n);
   cases++;
   if(firstRange||limits(text,w))for(const r of dice)if(sourcePredicate(r.predicate,on)&&(String(r.selector)!=='dragon-jaws-damage'||w.name==='Dragon Jaws')){
    const count=Number(r.diceNumber),persistent=r.damageType==='bleed'||r.category==='persistent',own=!persistent&&(r.category==='precision'||r.damageType===undefined);
    // Persistent dice are doubled when they take hold, not here.
    if(persistent)add('persistent '+r.damageType+' '+count+r.dieSize,1);else add(own?'strike':String(r.damageType),count*face*(critical?2:1));
    if(r.category==='precision')add('precision',count*face*(critical?2:1));
   }
   const seen=new Map<string,number>(),count=(p:typeof mine,sign:number)=>{
    const put=(kind:string,n:number)=>{const v=(seen.get(kind)??0)+sign*n;if(v)seen.set(kind,v);else seen.delete(kind);};
    put('strike',p.baseDmg);put('precision',p.precisionDmg);
    for(const x of p.extraPackets)put(x.type,x.amount);
    for(const x of p.persistentOnHit)put('persistent '+x.type+' '+x.formula,1);
   };
   count(mine,1);count(without,-1);
   if(first){
    const spent=spendConstantStrikeHit(owner,w,clock),repeat=plan(spent),next=plan(spent,2);
    cases+=2;
    if(repeat.precisionDmg!==without.precisionDmg||next.precisionDmg!==mine.precisionDmg)fail(w.name+': round limit did not debit/reset');
   }
   const show=(m:ReadonlyMap<string,number>)=>JSON.stringify([...m].sort());
   if(show(seen)!==show(expected))fail(w.name+(critical?' critical':'')+' against '+traits.join(' ')+' '+(c??'')+': expected '+show(expected)+', got '+show(seen));
  }catch(error){fail(w.name+': '+(error instanceof Error?error.message:String(error)));}
 }
 for(const r of rules)if(r.key==='AdjustStrike')for(const w of owner.weapons){
  cases++;
  if(r.value!=='ghost-touch'||strikeDamageSource(owner,w)?.ghostTouch!==true)fail(w.name+' is not '+String(r.value));
 }
 for(const save of ['fortitude','reflex','will'] as const)for(const traits of [[],['fear'],['mental'],['light'],['fear','mental'],['light','fire']])for(const degree of degrees.length?order:[]){
  cases++;
  let expected=applySaveFeatures(bare,save,degree,{traits});
  for(const r of degrees)if(['saving-throw',save].includes(String(r.selector))&&sourcePredicate(r.predicate,new Set(traits.map(t=>'item:trait:'+t)))){
   const change=(r.adjustment as Record<string,string>)[degree],at=order.indexOf(degree);
   if(change)expected=change==='one-degree-better'?order[Math.min(3,at+1)]:order[['to-critical-failure','to-failure','to-success','to-critical-success'].indexOf(change)];
  }
  const got=applySaveFeatures(owner,save,degree,{traits});
  if(got!==expected)fail(save+' '+degree+' against '+(traits.join(' ')||'no traits')+': expected '+expected+', got '+got);
 }
 if(!cases)fail('nothing to check');
 return {cases,failures};
}
