// Headless check of spellhearts (slice 4.1). A real cleric affixes the heart to
// worn armor and to a weapon, then resists, rolls, casts and strikes. Every
// number is read here from the raw text, apart from the compiler.
import {addInventoryItem,computeInventorySummary} from '../src/lib/inventoryState';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {dmInterpretedEntry} from '../src/lib/compendium/contentDni';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {grantSpellheart} from '../src/lib/rules/effects/spellhearts';
import {resolveWornItemModifier,wornSkillModifiers} from '../src/lib/rules/imports/wornItemModifiers';
import {wornSaveModifiers} from '../src/lib/rules/imports/wornSaveModifiers';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import type {CombatDamageInput} from '../src/lib/rules/integration/combatDamageInput';
import {projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {itemSpellAttack,itemSpellDC} from '../src/lib/rules/integration/itemSpellStatistics';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {effectiveSpellRank} from '../src/lib/rules/integration/spellChecks';
import {probeCasterSpells} from '../src/lib/rules/integration/spellGreenlight';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {recordCompletedTalismanAffix,talismanHosts} from '../src/lib/rules/integration/talismanAffix';
import {expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import type {CharacterSheet,CombatEncounterData,Combatant,SkillKey} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

const plain=(html:string)=>html.replace(/@UUID\[Compendium\.[^\]]*\.Item\.([^\]]*)\](?:\{[^}]*\})?/g,'«$1»').replace(/@Damage\[([^[]*)\[([^\]]*)\]\]/gi,'$1 $2').replace(/\[\[[^\]]*\]\]\{([^}]*)\}/g,'$1').replace(/<[^>]+>/g,' ').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
interface Published {armor:string;weapon:string;attack?:number;dc?:number;spells:{name:string;rank?:number;daily:boolean;text:string}[]}
/** What the text says, section by section. */
export function publishedHeart(doc:SourceDoc):Published{
 const html=String(doc.system.description.value),[head,...blocks]=html.split(/<strong>\s*Activate/),part=(name:string)=>plain(new RegExp('<strong>\\s*'+name+'\\s*</strong>([\\s\\S]*?)(?=<strong>\\s*(?:Armor|(?:Melee |Ranged )?Weapon)|<hr|$)').exec(head)?.[1]??'');
 const intro=plain(head),n=(p:RegExp)=>{const m=p.exec(intro);return m?Number(m[1]):undefined;};
 return {armor:part('Armor'),weapon:part('Weapon'),attack:n(/spell attack[^.]*? \+(\d+)/),dc:n(/spell DC[^.]*? is (\d+)/),
  spells:blocks.map(b=>{const text=plain(b),rank=/(\d+)(?:st|nd|rd|th)[- ]rank «/.exec(text);return {name:/«([^»]+)»/.exec(text.slice(text.indexOf('Effect')))?.[1]??/rank ([a-z' ]+?) ?\.?$/.exec(text)?.[1]??'',...(rank?{rank:Number(rank[1])}:{}),daily:/once per day/.test(text),text};})};
}
const arena={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[{x:2,y:4}],terrainTiles:[]} as unknown as CombatEncounterData;
const skills=['acrobatics','athletics','deception','stealth','thievery'],types=['bludgeoning','piercing','slashing','bleed','acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void','precision'];
const effectTraits=['auditory','death','disease','emotion','fear','fire','healing','illusion','linguistic','mental','morph','poison','polymorph','sonic','visual','vitality','void'];
let cleric:CharacterSheet|undefined;
function bearer():CharacterSheet{
 if(cleric)return cleric;
 const kit=addInventoryItem({...buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',9),name:'Bearer'}),passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1'},{name:'Repair Toolkit'});
 if(!kit.ok)throw Error(kit.reason);
 return cleric=kit.sheet;
}
const foe=(traits:string[])=>({id:'foe',name:'Foe',side:'enemy',size:'Medium',x:3,y:4,zFt:0,level:9,ac:10,currentHp:500,maxHp:500,tempHp:0,conditions:[],weapons:[],feats:[],traits,immunities:[],resistances:[],weaknesses:[],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false}) as unknown as Combatant;
/** `expect` differs from the source only in the harness's own tests. */
export function checkSpellheartEntry(entry:CompiledEntry|undefined,doc:SourceDoc,expect=publishedHeart(doc)):ReactionResult{
 const failures:string[]=[],gaps:string[]=[],source=lookupEquipment(doc.id);let trials=0,accepted=0;
 const must=(ok:unknown,text:string)=>{trials++;if(ok)accepted++;else if(failures.length<5)failures.push(doc.id+': '+text);};
 if(!entry||!source)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 const unplayed=(label:string)=>entry.unresolvedClauses.some(c=>c.startsWith('Not played: '+label));
 const bought=addInventoryItem(bearer(),{name:source.n,equipmentSourceId:source.id});
 if(!bought.ok){must(false,'it cannot be bought: '+bought.reason);return {trials,accepted,disrupted:0,gaps,failures};}
 const item=computeInventorySummary(bought.sheet).items.find(i=>i.equipmentSourceId===source.id)!,hosts=talismanHosts(bought.sheet,item),weapon=bearer().weapons[0];
 const on=(host?:string):{sheet:CharacterSheet;actor:Combatant}=>{
  const done=host?recordCompletedTalismanAffix(bought.sheet,item.id,host,600):{ok:true as const,sheet:bought.sheet};
  if(!done.ok)throw Error(doc.id+': '+done.reason);
  const actor=initializeCombatants([done.sheet],arena,[]).find(c=>c.side==='pc')!;
  return {sheet:done.sheet,actor:{...actor,x:2,y:4,actionsRemaining:3,conditions:[],heroPoints:0,wornSaveAcquisition:expectedWornSaveAcquisitions([done.sheet]).get(actor.id)} as Combatant};
 };
 const armorHost=hosts.find(h=>h.id!==weapon.id);
 must(hosts.length===2&&!!armorHost,'it goes on '+hosts.map(h=>h.name).join()+', not one weapon and one suit of armor');
 if(!armorHost)return {trials,accepted,disrupted:0,gaps,failures};
 const loose=on(),worn=on(armorHost.id),armed=on(weapon.id),bare=[loose,armed];
 const taken=(target:Combatant,type:string,attacker=foe([]),extra:CombatDamageInput['extra']={})=>{
  const precision=type==='precision'?40:0,run=applyCombatDamage([target,attacker],{targetId:target.id,rawDamage:40,damageType:precision?'piercing':type,extra:{attackerId:attacker.id,packets:[{type:precision?'piercing':type,amount:40,precision}],...extra}},attacker.id,()=>1).state[0];
  return target.currentHp-run.currentHp;
 };
 // What the wearer of the armor always has.
 const listedRule=entry.unresolvedClauses.some(c=>/^Rule \d+ not compiled/.test(c));
 const constant=!/\b(?:After|When|If) you cast\b/.test(expect.armor)&&!unplayed('Armor');
 if(constant){
  const said=/resistance (\d+) to (.*?)(?= and a \+| and resistance|\.|$)/.exec(expect.armor),words=(said?.[2]??'').split(/,? and |, /).map(w=>w.replace(/ damage$/,''));
  const listed=entry.unresolvedClauses.some(c=>/^Rule \d+ .*Resistance/.test(c));
  for(const type of types){
   const want=words.includes(type)||type==='bleed'&&words.includes('persistent bleed')?Number(said![1]):0,got=taken(loose.actor,type)-taken(worn.actor,type);
   must(got===want||listed&&want>0&&!got,'on armor it resists '+got+' '+type+' damage, published '+want);
   must(taken(armed.actor,type)===taken(loose.actor,type),'on a weapon it resists '+type);
  }
  for(const word of words)if(word&&!types.includes(word)&&word!=='persistent bleed')must(listed||entry.unresolvedClauses.some(c=>c.toLowerCase().includes(word)),'resistance to '+word+' is neither played nor listed');
  const bonus=/\+(\d+) item bonus (?:to|on) (?:saving throws|saves) against ([^.]*?)(?= and \w+ checks|\.|$)/.exec(expect.armor);
  for(const trait of [undefined,...effectTraits])for(const save of ['fortitude','reflex','will'] as const){
   const want=bonus&&trait&&new RegExp('\\b'+trait+'s?\\b').test(bonus[2])?Number(bonus[1]):0,read=(c:Combatant)=>wornSaveModifiers(c,save,trait?[trait]:[]).candidates.filter(m=>m.source.startsWith(doc.id)).map(m=>m.type+m.value).join();
   must(read(worn.actor)===(want?'item'+want:''),save+' against '+(trait??'anything')+': '+read(worn.actor)+', published '+want);
   must(bare.every(b=>!read(b.actor)),save+' bonus without wearing it');
  }
  const check=/\+(\d+) item bonus to (?:[^.]* and )?(Acrobatics|Athletics|Deception|Stealth|Thievery) checks(?: to (?:«)?([A-Z][\w' ]+))?/.exec(expect.armor.replace(/ and (?=Deception)/,' and ')),shared=/ (Deception) checks to (Create a Diversion)/.exec(expect.armor);
  const skill=check?.[2]??shared?.[1],scope=(check?.[3]??shared?.[2])?.trim().toLowerCase().replace(/ /g,'-'),value=Number(check?.[1]??bonus?.[1]??0);
  for(const name of skills)for(const action of [undefined,'unrelated',...(scope?[scope]:[])]){
   const want=skill?.toLowerCase()===name&&(!scope||action===scope)?value:0,read=(s:CharacterSheet)=>resolveWornItemModifier(s,name as SkillKey,10,[],{action}).total-10;
   must(read(worn.sheet)===want&&bare.every(b=>!read(b.sheet)),name+' '+(action??'')+': +'+read(worn.sheet)+', published +'+want);
   must((wornSkillModifiers(worn.actor,name as SkillKey,{action})?.candidates??[]).reduce((sum,m)=>sum+m.value,0)===want,name+' in combat');
  }
 }
 // Each spell, from either host, with the item's or the caster's better statistics.
 const offered=(c:Combatant|CharacterSheet)=>buildCastOptions(c).filter(o=>o.activationItemId===item.id);
 must(!offered(loose.actor).length&&!offered(loose.sheet).length,'a loose heart casts');
 for(const {name,rank,daily,text} of expect.spells){
  const sheetOption=offered(worn.sheet).find(o=>o.spell.name===name),facts=lookupCompendiumSpell(name);
  // A spell left to the DM is offered in live campaigns only.
  if(!sheetOption&&dmInterpretedEntry(facts?.sourceId,name)){must(buildCastOptions(worn.sheet,true).some(o=>o.activationItemId===item.id&&o.spell.name===name),name+' is not offered in live campaigns');continue;}
  if(!sheetOption){must(name&&entry.unresolvedClauses.some(c=>c.startsWith('Not played: Activate')&&c.includes(name)),name+' is neither offered nor listed');continue;}
  const cantrip=facts!.r===0,want=cantrip?5:rank??facts!.r;
  must(daily!==cantrip,name+' has the wrong limit: '+text.slice(0,60));
  for(const {actor} of [worn,armed]){
   const option=offered(actor).find(o=>o.spell.name===name);
   if(!option)continue; // Only a scene uses it.
   must(effectiveSpellRank({...option.spell,rank:option.spell.rank},9)===want&&String(option.spell.actions)===facts!.a,name+' is cast at rank '+effectiveSpellRank(option.spell,9)+', published '+want);
   const weak={...actor,spellcasters:actor.spellcasters!.map(s=>({...s,spellDC:1,attackBonus:-9}))},strong={...actor,spellcasters:actor.spellcasters!.map(s=>({...s,spellDC:70,attackBonus:70}))};
   if(facts!.t.includes('attack'))must(itemSpellAttack(option.spell,weak)?.attackBonus===expect.attack&&itemSpellAttack(option.spell,strong)?.attackBonus===(cantrip?70:expect.attack),name+' attack modifier');
   if(facts!.sv)must(itemSpellDC(option.spell,weak,true)===expect.dc&&itemSpellDC(option.spell,strong,true)===(cantrip?70:expect.dc),name+' DC '+itemSpellDC(option.spell,weak,true)+', published '+expect.dc);
   must(!offered({...actor,spellcasters:[]}).length,name+' is cast by someone who is no spellcaster');
   for(const choice of primitiveCastChoices(option.spell)??[undefined])for(const probe of probeCasterSpells(actor,choice?.key,o=>o.key===option.key)){
    // Some spells leave a step to the players however they are cast.
    const issues=probe.issues.filter(i=>!i.endsWith('manual-followup')&&!i.startsWith('bind:Not played: '));
    must(!issues.length,name+': '+issues.join('; '));
   }
   const paid=planCastResources(actor,{actorId:actor.id,optionKey:option.key,rank:option.defaultRank!});
   must(paid.ok&&offered({...actor,...paid.resources}).find(o=>o.key===option.key)!.usable===!daily,name+' can be cast again');
  }
  if(offered(armed.actor).length)must(!offered({...armed.actor,heldWeaponHands:{}}).some(o=>o.usable),name+' is cast with the weapon put away');
 }
 // What follows a spell, on each host.
 for(const [label,text,{actor}] of [['Armor',expect.armor,worn],['Weapon',expect.weapon,armed]] as const){
  const words=/^(?:\([a-z, ]+\) )?After (?:you cast|casting) (?:an? )?(?:([a-z]+)(?: or ([a-z]+))? )?spell/i.exec(text),told=entry.rules.some(r=>r.type==='AfterItemSpell'&&r.data.host===label.toLowerCase());
  if(!told){must(!text||unplayed(label)||label==='Armor'&&listedRule||label==='Armor'&&constant,label+' text is neither played nor listed');continue;}
  must(words,label+' rule without the sentence that states it');
  const kinds=[words?.[1],words?.[2]].filter((w):w is string=>!!w),untilStart=/until the (?:start|beginning) of your next turn/.test(text);
  const strike=(c:Combatant,crit:boolean)=>{const [me]=projectCombatReadState([c],new Map()),target=foe(['human']);return planStrikeDamage(me,target,me.weapons.find(w=>w.id===weapon.id)!,[me,target],1,crit,false,false,undefined,sides=>sides);};
  let had=false;
  for(const option of offered(actor)){
   const spellTraits=option.spell.traits!.map(t=>t.toLowerCase()),gains=kinds.every(k=>k==='non')||!kinds.length||kinds.some(k=>spellTraits.includes(k)),after=grantSpellheart(actor,option.spell),name=option.spell.name;
   must((after!==actor)===gains,label+' benefit after '+name+' ('+spellTraits.join()+')');
   if(!gains||had)continue;
   had=true;
   const twice=grantSpellheart(after,option.spell);
   must(twice.conditions.length===after.conditions.length,label+' benefit adds to itself');
   const later=(c:Combatant,phase:'start'|'end')=>tickConditionDurations([c],[c.id],phase).combatants[0],start=later(later(after,'end'),'start'),end=later(start,'end');
   const kept=(c:Combatant)=>c.conditions.length>0;
   must(kept(later(after,'end'))||untilStart,label+' benefit ends this turn');
   must(kept(start)===!untilStart&&!kept(end),label+' benefit ends at the wrong time');
   if(label==='Weapon'){
    const dealt=/deal (?:an additional )?(\d+d\d+|\d+) (?:(persistent),?)? ?([a-z]+)(?: (?:persistent )?damage)?/.exec(text.replace(/,/g,' ').replace(/\s+/g,' ')),rune=/gains? the (?:effects of the )?«?([a-z ]+?)»? property rune/i.exec(text)?.[1].toLowerCase();
    must(dealt||rune,'the weapon text states nothing to check');
    if(rune)must(projectCombatReadState([after],new Map())[0].weapons.some(w=>w.id===weapon.id&&w.propertyRunes.some(r=>r.name.toLowerCase().replace(/-/g,' ')===rune)),'the weapon lacks the '+rune+' rune');
    if(dealt){
     const lasting=!!dealt[2]||/persistent/.test(text.slice(text.indexOf(dealt[1]),text.indexOf(dealt[1])+40)),kind=dealt[3]==='persistent'?/persistent,? ([a-z]+)/.exec(text)![1]:dealt[3],[dice,sides]=dealt[1].split('d').map(Number),most=sides?dice*sides:dice;
     for(const crit of [false,true]){
      const plan=strike(after,crit),base=strike(actor,crit);
      const sum=(p:typeof plan)=>p.extraPackets.filter(x=>x.type===kind).reduce((total,x)=>total+x.amount,0);
      const burns=(p:typeof plan)=>p.persistentOnHit.filter(x=>x.type===kind).map(x=>x.formula).join();
      if(lasting)must(burns(plan)===(crit?(sides?2*dice+'d'+sides:String(2*dice)):dealt[1])&&!burns(base),'the Strike deals '+(burns(plan)||'no')+' persistent '+kind+(crit?' on a critical hit':'')+', published '+dealt[1]);
      else must(sum(plan)-sum(base)===most*(crit?2:1),'the Strike deals '+(sum(plan)-sum(base))+' more '+kind+', published '+most*(crit?2:1));
     }
    }
   }else{
    const amount=Number(/resistance (\d+) to/.exec(text)?.[1]??0),undead=/from undead creatures/.test(text),ghost=/except «?ghost touch/i.test(text),adamantine=/except adamantine/i.test(text),given=/double the resistance for a non-cantrip spell/i.test(text)&&!option.spell.isCantrip?amount*2:amount;
    must(amount>0&&(undead||ghost||adamantine),'the armor text states nothing to check');
    for(const type of types)for(const traits of [[],['undead'],['incorporeal']])for(const ghostTouch of [false,true])for(const materials of adamantine?[[],['adamantine']]:[[]]){
     const physical=['bludgeoning','piercing','slashing','bleed','precision'].includes(type),want=undead?traits.includes('undead')?given:0:physical&&(adamantine?!materials.length:!ghostTouch&&!traits.includes('incorporeal'))?given:0;
     const hit=(c:Combatant)=>taken(c,type,foe(traits),{damageSource:{magical:true,ghostTouch,materials}}),got=hit(actor)-hit(after);
     must(got===want,'after a spell it resists '+got+' '+type+' from '+(traits.join()||'a plain foe')+(ghostTouch?' with ghost touch':'')+(materials.length?' with adamantine':'')+', published '+want);
    }
   }
  }
  must(had,label+' benefit is never had');
 }
 return {trials,accepted,disrupted:0,gaps,failures};
}
