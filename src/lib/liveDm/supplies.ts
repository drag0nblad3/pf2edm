import type {CharacterSheet,ConsumableItem} from '../../types/pf2e';
import {livingForHealing,rollHealSpell,rollHealingDose} from '../campaigns/emergencyRecovery';
import {isOrdinaryHealingConsumable} from '../rules/integration/healingConsumableAdmission';
import {remainingConsumable} from '../campaigns/sessionInventory';
import {canParticipate} from '../campaigns/challengeChecks';
import {ordinaryCombatItems} from '../combatCarriedItems';
import {refocusGain} from '../dailyResources';
import {reconcileConsumableInventory} from '../inventorySynthesis';
import {normalizeRulesName} from '../pf2eRulesCompendium';
import {planCastResources} from '../rules/integration/spellCastResources';
import {isReviewedAmountFormula,rollReviewedFormula} from '../rules/integration/reviewedPrimitiveValues';
import {projectSessionVitality,sessionVitality,settleSessionHealing} from '../rules/integration/sessionVitality';
import type {DieRoller} from '../rules/resolution/checks';
import {buildCastOptions,type CastOption} from '../rules/spellcasting/castOptions';
import {wandUseKey} from '../rules/spellcasting/scrollCasting';

/** Spells and items used in conversation are paid for by the rules the battle map uses. */
export const SUPPLY_RULES=`SPENDING: when a hero uses up something in the scene, say so to the engine in the same reply. It takes the cost, rolls any healing and announces both, so never state amounts. If it says no, the act did not happen: put it right in a sentence.
{"do":"cast","hero":"Kyra","spell":"Heal","target":"Valeros"}  whenever a hero casts a spell that is not a cantrip, from memory or from a scroll or wand. target is a hero, only for healing. "rank" is optional. If somebody resists the spell, also request a fitting check. An attack on somebody is a fight, not a cast.
{"do":"use","hero":"Ezren","item":"Minor Elixir of Life","target":"Kyra"}  whenever a potion, elixir, torch or other consumable is used up. target defaults to the user. Tools, weapons and rope are not used up, so they need no request.
{"do":"break"}  when the party truly spends ten quiet minutes. Focus Points come back.
Ask once for each thing used, in the reply where it happens, never again when its result is narrated.`;

const same=(a:string,b:string)=>normalizeRulesName(a)===normalizeRulesName(b);
const caster=(pc:CharacterSheet)=>({...pc,carriedItems:ordinaryCombatItems(pc)});
/** What a hero could cast now, without the battle map's extras. */
export const castable=(pc:CharacterSheet):CastOption[]=>buildCastOptions(caster(pc)).filter(o=>o.remaining>0&&o.kind!=='repeat'&&!o.psiAmp);
const stock=(pc:CharacterSheet)=>(pc.consumables??[]).map(remainingConsumable).filter(i=>i.quantity>0);
function spendItem(pc:CharacterSheet,item:ConsumableItem):CharacterSheet {
  return reconcileConsumableInventory(pc,stock(pc).map(i=>i.id===item.id?{...i,quantity:i.quantity-1}:i).filter(i=>i.quantity>0));
}
// Free castings first, then the ones that cost least to lose.
const ORDER:Partial<Record<CastOption['kind'],number>>={cantrip:0,innate:1,item:2,prepared:3,spontaneous:4,focus:5,staff:6,wand:7,scroll:8};
const order=(o:CastOption)=>(ORDER[o.kind]??9)+(o.bondedRecall?5:0)+(o.preparedPool==='divine-font'?-.5:0)+(o.defaultRank??o.spell.rank)/100;

interface Paid {pc:CharacterSheet;option:CastOption;rank:number;cost:string}
function payForSpell(pc:CharacterSheet,name:string,wanted?:number):Paid|undefined {
  const options=castable(pc).filter(o=>same(o.spell.name,name)).sort((a,b)=>order(a)-order(b));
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
    const plan=planCastResources(caster(pc),{actorId:pc.id,optionKey:option.key,rank});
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
export function spend(party:CharacterSheet[],r:Record<string,unknown>,die:DieRoller):Spent {
  const no=(text:string):Spent=>({party,text,refused:true}),word=(v:unknown)=>typeof v==='string'?v.trim().slice(0,60):'';
  if(r.do==='break'){
    const gained:string[]=[],next=party.map(pc=>{
      const points=canParticipate(pc)?refocusGain(pc,pc.daily,pc.focusPointsCurrent):0;
      if(!points)return pc;
      gained.push(pc.name+' +'+points);
      return {...pc,focusPointsCurrent:pc.focusPointsCurrent+points,...(pc.className.toLowerCase()==='psychic'?{daily:{...pc.daily,psychicNonClassFocusSpent:false}}:{})};
    });
    return {party:next,text:'Ten minutes pass.'+(gained.length?' Focus Points: '+gained.join(', ')+'.':'')};
  }
  const named=(v:unknown)=>party.find(p=>p.name.toLowerCase()===word(v).toLowerCase()),hero=named(r.hero);
  if(!hero||!canParticipate(hero))return no(hero?hero.name+' cannot act now.':'That needs the name of one of the heroes.');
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
