import {dmInterpretedEntry,isDniSpell} from '../compendium/contentDni';
import type {CharacterSheet,ConsumableItem} from '../../types/pf2e';
import {livingForHealing,rollHealSpell,rollHealingDose} from '../campaigns/emergencyRecovery';
import {isOrdinaryHealingConsumable} from '../rules/integration/healingConsumableAdmission';
import {remainingConsumable} from '../campaigns/sessionInventory';
import {canParticipate} from '../campaigns/challengeChecks';
import {ordinaryCombatItems} from '../combatCarriedItems';
import {refocusCursebound} from '../oracleClass';
import {isAlchemist,regainVials,refocusGain} from '../dailyResources';
import {reconcileConsumableInventory} from '../inventorySynthesis';
import {lookupCompendiumFeat,lookupCompendiumSpell,normalizeRulesName} from '../pf2eRulesCompendium';
import {effectiveSpellRank} from '../rules/integration/spellChecks';
import {preparesFromFullList} from '../rules/spellcasting/preparation';
import {planCastResources} from '../rules/integration/spellCastResources';
import {isReviewedAmountFormula,rollReviewedFormula} from '../rules/integration/reviewedPrimitiveValues';
import {restClearsWounded,projectSessionVitality,sessionVitality,settleSessionHealing} from '../rules/integration/sessionVitality';
import type {DieRoller} from '../rules/resolution/checks';
import {buildCastOptions,type CastOption} from '../rules/spellcasting/castOptions';
import {wandUseKey} from '../rules/spellcasting/scrollCasting';

/** Spells and items used in conversation are paid for by the rules the battle map uses. */
export const SUPPLY_RULES=`SPENDING: when a hero uses up something in the scene, say so to the engine in the same reply. It takes the cost, rolls any healing and announces both, so never state amounts. If it says no, the act did not happen: put it right in a sentence.
{"do":"cast","hero":"Kyra","spell":"Heal","target":"Valeros"}  whenever a hero casts a spell that is not a cantrip, from memory or from a scroll or wand. target is a hero, only for healing. "rank" is optional. If somebody resists the spell, also request a fitting check. An attack on somebody is a fight, not a cast.
{"do":"use","hero":"Ezren","item":"Minor Elixir of Life","target":"Kyra"}  whenever a potion, elixir, torch or other consumable is used up. target defaults to the user. Tools, weapons and rope are not used up, so they need no request.
{"do":"break"}  alone for ten quiet minutes. Use the recorded gains. Never repeat a logged break.
Ask once for each thing used, in the reply where it happens, never again when its result is narrated.`;

export const INTERPRET_RULES=`DM INTERPRETED: a hero's line lists exactly owned, approved narrative abilities and their source IDs/rules. These are not combat powers. Before resolving any such use, narrate only the attempt and request {"do":"interpret","hero":"Name","source":"feats:... or spells:...","rank":2} (rank optional for spells). Send this request alone. The engine checks ownership and pays any spell cost, including confirming a prepared cantrip, and sends a result; only then narrate the bounded effect. For interpreted social feats, request interpret with the exact source and hero, plus targets (array of present NPC IDs) or npc (one ID). Charming Liar needs purpose (important-information, inflate-status or ingratiate), and favor (one listener ID if multiple). Group Impression/Coercion need actual conversation or threats for at least a minute. Pickpocket needs npc, action (steal or palm), item (an established small pocketed object). Green Empathy needs action (talk, impression, request) and npc (tagged plant/fungus) or plant (established plant/fungus description); do not target unrelated creatures. Passive scene observations are handled separately by private scene instructions; never announce or explain the feat, and never make up an oddity or say there is nothing unusual. When a social check appears, wait for its roll, then narrate the engine's individual outcomes. On any interpretation result reply, narrate only; no engine requests. If resistance or uncertainty remains, ask the player to take the next step and request an ordinary check on their next turn. Never use interpretation to open locked clues, create treasure, modify HP, grant bonuses or bypass a fight; honor all printed limits, time, range and materials. Do not request a cast for these spells.`;

const same=(a:string,b:string)=>normalizeRulesName(a)===normalizeRulesName(b);
const caster=(pc:CharacterSheet)=>({...pc,carriedItems:ordinaryCombatItems(pc)});
/** What a hero could cast now, without the battle map's extras. */
function narrativeSpellOwned(pc:CharacterSheet,o:CastOption):boolean {
 const source=dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name),sc=pc.spellcasters?.[o.casterIndex];
 if(!source||!sc||!o.usable||o.spell.ruleStatus==='custom')return false;
 // The initial catalog covers ordinary learned/prepared spells only. An
 // item, focus, or innate source needs separate exact acquisition review.
 if(!['cantrip','prepared','spontaneous'].includes(o.kind)||o.bondedRecall||o.preparedPool&&o.preparedPool!=='ordinary')return false;
 const hit=lookupCompendiumSpell(source.name);
 if(hit?.sourceId!==source.id||!hit.tr.includes(sc.tradition))return false;
 return sc.spells.some(s=>s.publishedSpellSourceId===source.id&&same(s.name,source.name)&&s.ruleStatus!=='custom')||
  preparesFromFullList(sc,pc.className);
}
export const castable=(pc:CharacterSheet):CastOption[]=>buildCastOptions(caster(pc),true).filter(o=>o.remaining>0&&o.kind!=='repeat'&&!o.psiAmp&&(!isDniSpell(o.spell.name,o.spell.publishedSpellSourceId)||narrativeSpellOwned(pc,o)));
const stock=(pc:CharacterSheet)=>(pc.consumables??[]).map(remainingConsumable).filter(i=>i.quantity>0);
function spendItem(pc:CharacterSheet,item:ConsumableItem):CharacterSheet {
  return reconcileConsumableInventory(pc,stock(pc).map(i=>i.id===item.id?{...i,quantity:i.quantity-1}:i).filter(i=>i.quantity>0));
}
// Free castings first, then the ones that cost least to lose.
const ORDER:Partial<Record<CastOption['kind'],number>>={cantrip:0,innate:1,item:2,prepared:3,spontaneous:4,focus:5,staff:6,wand:7,scroll:8};
const order=(o:CastOption)=>(ORDER[o.kind]??9)+(o.bondedRecall?5:0)+(o.preparedPool==='divine-font'?-.5:0)+(o.defaultRank??o.spell.rank)/100;

interface Paid {pc:CharacterSheet;option:CastOption;rank:number;cost:string}
function payForSpell(pc:CharacterSheet,name:string,wanted?:number,source?:string):Paid|undefined {
  const options=castable(pc).filter(o=>same(o.spell.name,name)&&(source?o.spell.publishedSpellSourceId===source:!dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name))).sort((a,b)=>order(a)-order(b));
  for(const option of options){
    const free=option.ranks.filter(r=>r.free>0).map(r=>r.rank),rank=free.length?(wanted===undefined?free[0]:wanted):option.defaultRank??option.spell.rank;
    if(wanted!==undefined&&option.kind!=='cantrip'&&(free.length?!free.includes(wanted):option.spell.rank!==wanted))continue;
    // Nobody is in a hurry here, so a scroll or wand can be drawn first.
    if(option.kind==='scroll'){
      const item=stock(pc).find(i=>i.id===option.scrollItemId);
      if(item)return {pc:spendItem(pc,item),option,rank,cost:'the scroll is used up'};
      continue;
    }
    if(option.kind==='wand'){
      if(option.wandItemId)return {pc:{...pc,daily:{...pc.daily,innateUsed:{...pc.daily?.innateUsed,[wandUseKey(option.wandItemId)]:1}}},option,rank,cost:'the wand is spent for today'};
      continue;
    }
    const plan=planCastResources(caster(pc),{actorId:pc.id,optionKey:option.key,rank},!!source);
    if(!plan.ok)continue;
    const {spellcasters,focusPointsCurrent,daily}=plan.resources;
    const next={...pc,...(spellcasters?{spellcasters}:{}),...(focusPointsCurrent!==undefined?{focusPointsCurrent}:{}),...(daily?{daily}:{})};
    const left=castable(next).find(o=>o.key===option.key)?.remaining??0;
    return {pc:next,option,rank,cost:option.kind==='cantrip'||left===Infinity?'':option.kind==='focus'?`${next.focusPointsCurrent} of ${next.focusPointsMax} Focus Points left`:option.kind==='staff'?`${next.daily?.staff?.charges??0} staff charges left`:`${left} left`};
  }
}
function healed(target:CharacterSheet,amount:number):CharacterSheet {
  const conditions=target.persistentConditions??[],after=settleSessionHealing(sessionVitality(target,target.currentHp,conditions),amount,{side:'pc',carriedItems:ordinaryCombatItems(target)});
  return {...target,currentHp:after.hp,persistentConditions:projectSessionVitality(conditions,after)};
}
const back=(before:CharacterSheet,after:CharacterSheet)=>`${before.name} regains ${after.currentHp-before.currentHp} HP`;
const swap=(party:readonly CharacterSheet[],pc:CharacterSheet)=>party.map(p=>p.id===pc.id?pc:p);

/** `text` is shown to the player; `refused` also goes back to the DM. */
export interface Spent {party:CharacterSheet[];text:string;refused?:true}
export function recoverParty(party:CharacterSheet[]){
  const gains:string[]=[];
  const next=party.map(pc=>{
    if(!canParticipate(pc))return pc;
    const points=refocusGain(pc,pc.daily,pc.focusPointsCurrent);
    const focus=pc.focusPointsMax>0;
    const clearsWounded=restClearsWounded(pc,pc.currentHp,pc.persistentConditions??[],10);
    const curse=focus&&pc.persistentConditions?.some(c=>c.name==='Cursebound');
    const vials=isAlchemist(pc)&&pc.daily?.vials&&pc.daily.vials.current<pc.daily.vials.max;
    const psychic=focus&&pc.className.toLowerCase()==='psychic'&&pc.daily?.psychicNonClassFocusSpent!==false;
    if(!points&&!curse&&!vials&&!psychic&&!clearsWounded)return pc;
    const conditions=curse?refocusCursebound({conditions:pc.persistentConditions??[]}).conditions:pc.persistentConditions;
    const daily=vials?regainVials(pc.daily):pc.daily;
    const notes=[clearsWounded&&'clears Wounded',points&&'+'+points+' Focus',curse&&'Cursebound −1',vials&&'+'+(daily!.vials!.current-pc.daily!.vials!.current)+' vials'].filter(Boolean);
    if(notes.length)gains.push(pc.name+' '+notes.join(', '));
    return {...pc,focusPointsCurrent:pc.focusPointsCurrent+points,
      daily:psychic?{...daily,psychicNonClassFocusSpent:false}:daily,
      persistentConditions:clearsWounded?conditions?.filter(c=>c.name!=='Wounded'):conditions};
  });
  return {party:next,text:'Ten minutes pass.'+(gains.length?' '+gains.join('; ')+'.':'')};
}

export function spend(party:CharacterSheet[],r:Record<string,unknown>,die:DieRoller):Spent {
  const no=(text:string):Spent=>({party,text,refused:true}),word=(v:unknown)=>typeof v==='string'?v.trim().slice(0,60):'';
  const named=(v:unknown)=>party.find(p=>p.name.toLowerCase()===word(v).toLowerCase()),hero=named(r.hero);
  if(!hero||!canParticipate(hero))return no(hero?hero.name+' cannot act now.':'That needs the name of one of the heroes.');
  if(r.do==='interpret'){
    const source=word(r.source),entry=dmInterpretedEntry(source);
    if(r.rank!==undefined&&(!Number.isSafeInteger(r.rank)||Number(r.rank)<0||Number(r.rank)>10))return no('Invalid spell rank.');
    if(!entry)return no('This is not an approved DM Interpreted source.');
    if(entry.mechanic)return no('This ability needs the scene referee to resolve it.');
    if(source.startsWith('feats:')){
      if(r.rank!==undefined)return no('Feats do not have a spell rank.');
      const feat=lookupCompendiumFeat(entry.name);
      if(feat?.sourceId!==source||feat.l>hero.level||!hero.feats.some(f=>f.publishedFeatSourceId===source&&same(f.name,entry.name)&&f.level<=hero.level))
        return no(hero.name+' does not own '+entry.name+'.');
      return {party,text:hero.name+' uses '+entry.name+' (DM Interpreted; narrative only).'};
    }
    const paid=payForSpell(hero,entry.name,Number.isSafeInteger(r.rank)?Number(r.rank):undefined,source);
    if(!paid)return no(hero.name+' has no '+entry.name+' ready to cast.');
    return {party:swap(party,paid.pc),text:hero.name+' casts '+entry.name+' (DM Interpreted; rank '+(paid.option.kind==='cantrip'?effectiveSpellRank(paid.option.spell,hero.level):paid.rank)+(paid.cost?'; '+paid.cost:'')+').'};
  }
  if(r.do==='cast'){
    const name=word(r.spell),paid=payForSpell(hero,name,Number.isSafeInteger(r.rank)?Number(r.rank):undefined);
    if(!paid)return no(`${hero.name} has no ${name||'such spell'} ready to cast.`);
    let next=swap(party,paid.pc),text=`${hero.name} casts ${paid.option.spell.name}`+(paid.cost?` (${paid.cost})`:'')+'.';
    const target=next.find(p=>p.name.toLowerCase()===word(r.target).toLowerCase()),formula=paid.option.spell.healFormula;
    if(target){
      const heal=same(paid.option.spell.name,'Heal');
      if(heal&&!livingForHealing(target))text+=` It does nothing for ${target.name}.`;
      else if(heal||formula&&isReviewedAmountFormula(formula)){
        const after=healed(target,heal?rollHealSpell(hero,target,paid.option.kind,paid.rank,die):rollReviewedFormula(formula!,die));
        next=swap(next,after);text+=` ${back(target,after)}.`;
      }
    }
    return {party:next,text};
  }
  const wanted=word(r.item),parts=(s:string)=>normalizeRulesName(s).split(/[^a-z0-9]+/).filter(Boolean),q=parts(wanted);
  const item=q.length?stock(hero).filter(i=>q.every(w=>parts(i.name).includes(w))).sort((a,b)=>a.name.length-b.name.length)[0]:undefined;
  if(!item){
    // Lasting gear is not used up, so asking for it costs nothing.
    const kept=q.length&&[...(hero.inventory??[]).map(i=>i.name),...(hero.equipment??[])].some(n=>q.every(w=>parts(n).includes(w)));
    return kept?{party,text:''}:no(`${hero.name} has no ${wanted||'such item'} left.`);
  }
  if(item.scrollSpell)return no(`${item.name} is read by casting ${item.scrollSpell.name}.`);
  let next=swap(party,spendItem(hero,item)),text=`${hero.name} uses ${item.name} (${item.quantity-1} left).`;
  const target=next.find(p=>p.name.toLowerCase()===word(r.target).toLowerCase())??(r.target?undefined:next.find(p=>p.id===hero.id));
  if(target&&isOrdinaryHealingConsumable(item)){const after=healed(target,rollHealingDose(item,target,die));next=swap(next,after);text+=` ${back(target,after)}.`;}
  return {party:next,text};
}
