// Headless execution of the hand-written Strike programs. What each result
// should do is read again here from the published text, never from the program,
// so a program that says something else fails.
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariant,strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

interface Published {
 cost:number;press:boolean;flourish:boolean;melee:boolean;freeHand:boolean;handReach:boolean;ifDamaged:boolean;
 conditions:Record<'success'|'criticalSuccess',{name:string;value?:number}|undefined>;ends?:'start'|'end';
 recall:boolean;recallBonus:number;
}
export function publishedStrikeProgram(doc:SourceDoc):Published{
 const html=String(doc.system.description.value),text=html.replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'$1').replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\]/g,'$1').replace(/<[^>]*>/g,' ').replace(/\s+/g,' '),traits:string[]=doc.system.traits.value;
 const links=[...html.matchAll(/conditionitems\.Item\.([\w-]+)\](?:\{[^}]*?(\d+)?\})?/g)].map(m=>({name:m[1],...(m[2]?{value:Number(m[2])}:{})})),first=links[0];
 return {cost:doc.system.actions.value,press:traits.includes('press'),flourish:traits.includes('flourish'),melee:/Make a melee Strike/.test(text),
  freeHand:/one hand free/.test(text),handReach:/within reach of that hand/.test(text),ifDamaged:/hit and deal damage/.test(text),
  conditions:{success:first,criticalSuccess:/on a critical hit/i.test(text)&&links.length>1?links[links.length-1]:first},
  ends:(/until the (start|end) of your next turn/.exec(text)?.[1]) as Published['ends'],
  recall:/On a hit, you can immediately attempt a check to Recall Knowledge/.test(text),recallBonus:Number(/On a critical hit, you gain a \+(\d+) circumstance bonus to the check/.exec(text)?.[1]??0)};
}
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
export function checkStrikeProgram(entry:CompiledEntry,doc:SourceDoc,trials=96):ReactionResult{
 const id=entry.sourceId,want=publishedStrikeProgram(doc),failures:string[]=[],seen=new Set<string>();
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 if(!strikeVariant(id))return {...none,gaps:['no live action plays these mechanics']};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry=(turnOwnerId='hero')=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,defensiveWindows:true,outcomeWindows:true}}) as GroundGeometry;
 const feat={id,publishedFeatSourceId:id,name:doc.name,level:1,actions:want.cost,category:'Class',summary:'',ruleStatus:'automated'};
 const arm=weapon({id:'arm',name:'Longsword',group:'sword',weaponCategory:'martial',damageType:'slashing',damageDie:8}),bow=weapon({id:'bow',name:'Shortbow',group:'bow',isRanged:true,rangeIncrementFt:60,loaded:true,damageType:'piercing'}),long=weapon({...arm,id:'long',reachFt:10});
 const hero=(over:Partial<Combatant>={})=>person({id:'hero',side:'pc',x:1,y:1,attacksThisTurn:1,heldWeaponHands:{arm:1},freeHands:1,weapons:[arm],feats:[feat] as unknown as Combatant['feats'],...over});
 const foe=(over:Partial<Combatant>={})=>person({id:'foe',side:'enemy',x:2,y:1,...over});
 let ran=0,accepted=0;
 const play=(a:Combatant,t:Combatant,share:number,w='arm',owner='hero')=>dispatchCombatAction(initialCombatantSnapshot([a,t]),strikeVariantRequest('program-'+ran++,'hero',id,'foe',w),0,geometry(owner),{next:()=>share});
 const settled=(r:ReturnType<typeof play>)=>r.route.route==='resolver'&&r.route.result.status==='completed';
 const refused:[string,boolean,()=>ReturnType<typeof play>][]=[
  ['without the feat',true,()=>play(hero({feats:[]}),foe(),.5)],
  ['on another turn',true,()=>play(hero(),foe(),.5,'arm','foe')],
  ['without the actions',true,()=>play(hero({actionsRemaining:want.cost-1}),foe(),.5)],
  ['after a finisher',true,()=>play(hero({finisherUsed:true}),foe(),.5)],
  ['without an earlier attack',want.press,()=>play(hero({attacksThisTurn:0}),foe(),.5)],
  ['after another flourish',want.flourish,()=>play(hero({flourishUsed:true}),foe(),.5)],
  ['with a bow',want.melee,()=>play(hero({weapons:[bow],heldWeaponHands:{bow:1}}),foe(),.5,'bow')],
  ['without a free hand',want.freeHand,()=>play(hero({heldWeaponHands:{arm:2},freeHands:0}),foe(),.5)],
  ['beyond the free hand',want.handReach,()=>play(hero({weapons:[long],heldWeaponHands:{long:1}}),foe({x:3}),.5,'long')],
 ];
 for(const [when,must,run] of refused)if(settled(run())===must)failures.push(id+': was '+(must?'allowed ':'refused ')+when);
 for(let trial=0;trial<Math.max(8,Math.ceil(trials/8));trial++){
  const degree=degrees[trial%4],unhurt=trial%8>=4,hit=degree==='success'||degree==='criticalSuccess';
  try{
   // The die is fixed, so the target's AC picks the degree.
   const share=.5,total=11+arm.attackBonus-(want.press?5:0),ac=degree==='criticalSuccess'?total-10:degree==='success'?total:degree==='failure'?total+1:total+10;
   const run=play(hero({attacksThisTurn:want.press?1:0}),foe({ac,...(unhurt?{immunities:['slashing']}:{})}),share);
   if(!settled(run))throw Error('was refused: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   const target=run.snapshot.state.find(c=>c.id==='foe')!,actor=run.snapshot.state.find(c=>c.id==='hero')!,rolled=run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data.degree;
   if(rolled!==degree)throw Error('was a '+rolled+', set up as '+degree);
   if((target.currentHp<999)!==(hit&&!unhurt))throw Error('dealt '+(999-target.currentHp));
   if(actor.actionsRemaining!==3-want.cost||actor.attacksThisTurn!==(want.press?2:1))throw Error('left '+actor.actionsRemaining+' actions and '+actor.attacksThisTurn+' attacks');
   const expected=hit&&!(want.ifDamaged&&unhurt)?want.conditions[degree]:undefined,got=target.conditions;
   if(got.length!==(expected?1:0)||expected&&(got[0].name!==expected.name||(got[0].value??0)!==(expected.value??0)))throw Error('left '+(got.map(c=>c.name+' '+(c.value??'')).join(', ')||'nothing')+' on a '+degree+(unhurt?' without damage':''));
   if(expected&&(got[0].expiresAt!==want.ends||!!want.ends&&(got[0].expiresOnId!=='hero'||got[0].durationRounds!==(want.ends==='end'?2:1))))throw Error('lasts the wrong time');
   if(!!actor.combatAssessmentOffer!==(want.recall&&hit)||want.recall&&hit&&actor.combatAssessmentOffer!.bonus!==(degree==='criticalSuccess'?want.recallBonus:0))throw Error('offers the wrong Recall Knowledge on a '+degree);
   seen.add(degree);accepted++;
  }catch(error){failures.push(id+' #'+trial+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {...none,trials:ran,accepted,gaps:failures.length||seen.size===4?[]:['not every degree was exercised'],failures};
}
