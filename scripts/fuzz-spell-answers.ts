// Headless execution of a creature's reaction to being the target of a spell.
// The text is read again here, not with entry-creature-strikes.ts.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {resolveCombatSkillCheck} from '../src/lib/combatEngine';
import {SPELL_ANSWER} from '../src/lib/rules/integration/spellAnswer';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {board,none,textOf} from './fuzz-creature-strikes';
import {placementGap,type ReactionResult} from './fuzz-reaction-entries';

export const publishedAnswer=(d:SourceDoc)=>{const s=textOf(d),m=/@Damage\[(\d+)d(\d+)\[(\w+)\]\]/.exec(s),c=/@Check\[(\w+)\|dc:(\d+)/.exec(s);return {count:Number(m?.[1]),sides:Number(m?.[2]),type:m?.[3],save:c?.[1],dc:Number(c?.[2]),skill:Number(/\+(\d) status bonus to all skill checks/.exec(s)?.[1]),unseen:/Occult .*?Invisible/.test(s),hp:Number(/gains (\d+) temporary Hit Points/.exec(s)?.[1])};};
export function checkSpellAnswerEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedAnswer(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 void random;
 for(let trial=0;trial<trials;trial++){
  const kind=(['arcane','divine','occult','primal'] as const)[trial%4],way=['answers','answers','no reaction','without the ability','out of the area','answers'][Math.floor(trial/4)%6],face=[4,11,16][Math.floor(trial/4)%3],label=entry.sourceId+' #'+trial+' '+kind+' '+way+': ';
  try{
   // Fear is on every list but primal, and asks a save of one creature.
   const name=kind==='occult'&&way==='answers'&&face===11?'Telekinetic Projectile':way==='out of the area'||kind==='primal'?(kind==='primal'||kind==='arcane'?'Breathe Fire':'Fear'):'Fear',spell=resolveSpellEntry(name,name==='Telekinetic Projectile'?0:1,kind,brute.level,false),near=foe(0,20);
   const caster={...near,x:15+(near.x>15?2:0),heroPoints:0,level:9,actionsRemaining:3,saves:{fortitude:0,reflex:expect.dc-11,will:0},traits:['humanoid'],focusSpells:[],spellcasters:[{name:'Caster',tradition:kind,castingType:'spontaneous',ability:'cha',attackBonus:18,spellDC:28,slotsMax:{1:2},slotsUsed:{},spells:[spell]}]} as unknown as Combatant;
   const beast={...brute,reactionAvailable:way!=='no reaction',abilities:way==='without the ability'?[]:brute.abilities,conditions:[],tempHp:0,currentHp:4000,maxHp:4000} as Combatant,other={...foe(1,20),id:'other',side:'enemy',x:caster.x+1,y:caster.y,traits:['humanoid'],saves:{fortitude:0,reflex:0,will:0}} as Combatant;
   const start=initialCombatantSnapshot([beast,caster,other]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!,g=geometry(1,caster.id).strike as never,selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,...(name==='Telekinetic Projectile'?{programChoice:'bludgeoning'}:{})};
   const at=way==='out of the area'?other:beast,request=name!=='Breathe Fire'?compiledEffectSpellRequest('answer-'+trial,selection,at.id):compiledAreaSpellRequest('answer-'+trial,selection,{x:at.x,y:at.y},start.state,option.spell,g)!;
   if(request.targetIds.includes(beast.id)!==(way!=='out of the area'))throw Error('the spell is aimed wrong');
   const run=executeCompiledEffectSpell(start,request,0,g,{next:()=>(face-.5)/20});
   if(run.status!=='completed')throw Error('the cast ended '+run.status+' '+JSON.stringify('issues' in run?run.issues:run.snapshot.receipts.at(-1)?.events).slice(0,400));
   const after=(id:string)=>run.snapshot.state.find(c=>c.id===id)!,me=after(beast.id),answered=way==='answers',changes=run.snapshot.receipts.at(-1)!.changes,mine=changes.findIndex(c=>c.type===SPELL_ANSWER),spells=changes.findIndex(c=>c.type.startsWith('primitive.')||c.type==='spell.save-outcome');
   if((mine>=0)!==answered)throw Error(answered?'did not answer':'answered');
   if(answered&&spells>=0&&spells<mine)throw Error('answered after the spell');
   if(me.reactionAvailable!==(way!=='no reaction'&&!answered))throw Error('has '+(me.reactionAvailable?'kept':'spent')+' its reaction');
   const total=face+expect.dc-11,rolled=expect.count*(Math.floor((face-.5)/20*expect.sides)+1),want=answered&&kind==='arcane'?total>=expect.dc?Math.floor(rolled/2):rolled:0;
   if(caster.currentHp-after(caster.id).currentHp!==want)throw Error('the caster lost '+(caster.currentHp-after(caster.id).currentHp)+' HP, by the text '+want);
   if(me.conditions.some(c=>c.name==='Invisible')!==(answered&&kind==='occult'&&expect.unseen))throw Error('is '+(me.conditions.some(c=>c.name==='Invisible')?'':'not ')+'invisible');
   const gained=answered&&kind==='primal';
   if(me.tempHp+(4000-me.currentHp)*0>expect.hp||gained!==(me.temporaryHpSource===entry.sourceId||changes.some(c=>c.type===SPELL_ANSWER&&c.data.gains===expect.hp+' temporary HP')))throw Error('has '+me.tempHp+' temporary HP');
   const plain={...me,conditions:[]} as Combatant,skill=(c:Combatant)=>resolveCombatSkillCheck(c,'athletics',[]).total,bonus=skill(plain)-skill({...beast,conditions:[]} as Combatant);
   if(bonus!==(answered&&kind==='divine'?expect.skill:0))throw Error('its skill checks changed by '+bonus);
   seen.add(kind+way);accepted++;
  }catch(error){failures.push(label+(error instanceof Error?error.message:String(error)));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size>=16?[]:['only '+seen.size+' cases were exercised'],failures};
}
