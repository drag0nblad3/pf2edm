import type {CharacterSheet,CompanionProfile,Combatant} from '../../types/pf2e';

/** Nested by owner and physical companion ID. Eidolons share owner HP;
 * temporary summons never acquire persistent vitality. */
export type CompanionHpByOwner=Record<string,Record<string,number>>;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validHp=(v:unknown,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max;
export const independentCompanion=(comp:CompanionProfile)=>comp.kind!=='eidolon';
export function companionHp(comp:CompanionProfile):number{
 return Number.isSafeInteger(comp.currentHp)?Math.max(0,Math.min(comp.maxHp,comp.currentHp!)):comp.maxHp;
}
export function companionVitality(party:readonly CharacterSheet[]):CompanionHpByOwner{
 return Object.fromEntries(party.map(pc=>[pc.id,Object.fromEntries((pc.companions??[]).filter(independentCompanion).map(c=>[c.id,companionHp(c)]))]));
}
export function companionVitalityIssue(party:readonly CharacterSheet[],value:unknown):string|undefined{
 if(!object(value)||Object.keys(value).length!==party.length||new Set(party.map(p=>p.id)).size!==party.length)return 'Invalid companion vitality owners';
 const ids=new Set<string>();
 for(const pc of party){
  const row=value[pc.id],companions=(pc.companions??[]).filter(independentCompanion);
  if(!object(row)||Object.keys(row).length!==companions.length)return 'Invalid companion vitality record: '+pc.id;
  for(const c of companions){
   if(ids.has(c.id)||!Object.hasOwn(row,c.id)||!validHp(row[c.id],c.maxHp))return 'Invalid companion vitality: '+c.id;
   ids.add(c.id);
  }
 }
}
export function projectCompanionVitality(pc:CharacterSheet,value?:Readonly<Record<string,number>>):CharacterSheet{
 if(!value||!pc.companions)return pc;
 return {...pc,companions:pc.companions.map(c=>independentCompanion(c)&&Object.hasOwn(value,c.id)?{...c,currentHp:Math.max(0,Math.min(c.maxHp,value[c.id]))}:c)};
}
/** A level-up changes capacity, not damage already sustained. Zero remains zero. */
export function rescaledCompanionHp(old:CompanionProfile,newMax:number):number|undefined{
 if(!independentCompanion(old)||old.currentHp===undefined)return undefined;
 const hp=companionHp(old);
 return hp===0?0:Math.max(0,Math.min(newMax,newMax-(old.maxHp-hp)));
}
/** A completed night of rest restores the ordinary level × Constitution
 * amount, minimum one per level. Familiar ability modifiers are absent.
 * Zero HP requires treatment or adjudication, never an inferred resurrection.
 * Unknown animal Constitution is intentionally not inferred from a save DC. */
export function recoverCompanionHp(comp:CompanionProfile,level:number,con:number|undefined,days=1):number{
 const hp=companionHp(comp);
 if(!independentCompanion(comp)||hp===0||!Number.isSafeInteger(level)||level<1||!Number.isSafeInteger(days)||days<1||days>14)return hp;
 const modifier=comp.kind==='familiar'?1:con;
 if(modifier===undefined||!Number.isSafeInteger(modifier))return hp;
 return Math.min(comp.maxHp,hp+Math.max(1,modifier)*level*days);
}
/** Daily preparations can change maximum HP. Preserve the recorded current
 * HP up to the new maximum, including zero; never manufacture a heal. */
export function resizeCompanionVitality(pc:CharacterSheet,companions:readonly CompanionProfile[],previous:Readonly<Record<string,number>>):Record<string,number>{
 return Object.fromEntries(companions.filter(independentCompanion).map(c=>[c.id,Math.max(0,Math.min(c.maxHp,previous[c.id]??companionHp(pc.companions?.find(old=>old.id===c.id)??c)))]));
}
/** No name matching, no transfer from summons/eidolons, and no implicit healing
 * when an expected actor is missing. The live encounter has the source owner. */
export function collectCompanionVitality(party:readonly CharacterSheet[],actors:readonly Combatant[]):
 {ok:true;value:CompanionHpByOwner}|{ok:false;reason:string}{
 const value=companionVitality(party);
 const issue=companionVitalityIssue(party,value);if(issue)return {ok:false,reason:issue};
 for(const pc of party)for(const c of (pc.companions??[]).filter(independentCompanion)){
  const matches=actors.filter(a=>a.id==='comb-comp-'+c.id);
  if(matches.length!==1)return {ok:false,reason:'Missing or duplicate companion actor: '+c.id};
  const actor=matches[0];
  if(actor.side!=='pc'||actor.isSummoned||actor.masterCombatantId!=='comb-pc-'+pc.id||actor.companionKind!==c.kind||actor.maxHp!==c.maxHp||!validHp(actor.currentHp,c.maxHp))return {ok:false,reason:'Companion actor mismatch: '+c.id};
  value[pc.id][c.id]=actor.currentHp;
 }
 return {ok:true,value};
}
