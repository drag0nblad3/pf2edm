import type { ConditionInstance, WeaponAttack, SpellEntry, Combatant } from '../types/pf2e';

export function barrageShardCount(rank: number, actions: number): number {
  return Math.max(1, Math.ceil(rank / 2)) * actions;
}
export function isForceBarrage(spell: Pick<SpellEntry,'name'>): boolean {
  return ['force barrage','magic missile'].includes(spell.name.trim().toLowerCase());
}
export function explicitTargetLimit(spell: SpellEntry, actions: number): number {
  return isForceBarrage(spell) ? barrageShardCount(spell.rank, actions) : spell.maxTargets ?? 1;
}
export function selectSpellTarget(ids: string[], id: string, limit: number, allowRepeat: boolean): string[] {
  if (!allowRepeat && ids.includes(id)) return ids.filter(x => x !== id);
  return ids.length < limit ? [...ids,id] : ids;
}
export function validSpellSelection(ids: string[], limit: number, exact: boolean): boolean {
  return ids.length > 0 && ids.length <= limit && (!exact || ids.length === limit) && (exact || new Set(ids).size === ids.length);
}
export function groupSpellTargets(ids: string[]): Map<string,number> {
  const result = new Map<string,number>();
  for (const id of ids) result.set(id,(result.get(id) ?? 0)+1);
  return result;
}

export function guidanceIncrement(existingStatusBonus: number): number {
  return Math.max(0, 1 - Math.max(0, existingStatusBonus));
}

export function isMovingSpellAura(c: ConditionInstance): boolean {
  return c.name === 'Bless Aura' || c.name === 'Bane Aura' || c.name === 'Protective Wards Aura' || c.name === 'Benediction Aura' || c.name === 'Malediction Aura';
}
export function canExpandAura(c: ConditionInstance, round: number): boolean {
  return isMovingSpellAura(c) && (c.auraLastExpandedRound ?? -1) < round && (c.durationRounds ?? 0)>0 && (c.name!=='Protective Wards Aura' || (c.auraRadiusFt ?? 0)<30);
}
export function auraRecipientEffect(aura: ConditionInstance, caster: Pick<Combatant,'side'|'id'>, target: Pick<Combatant,'side'|'id'|'immunities'>): ConditionInstance | undefined {
  if (aura.name!=='Protective Wards Aura' && target.immunities?.some(x=>x.toLowerCase()==='mental')) return undefined;
  const friendly = (caster.side==='enemy') === (target.side==='enemy');
  if (aura.name==='Benediction Aura' && friendly) return {name:'Ward AC',value:1,sourceId:caster.id,derivedAura:true};
  if (aura.name==='Malediction Aura' && !friendly && aura.auraAffectedIds?.includes(target.id)) return {name:'Malediction AC Penalty',value:1,sourceId:caster.id,derivedAura:true};
  if (aura.name==='Protective Wards Aura' && friendly) return {name:'Ward AC',value:1,sourceId:caster.id,derivedAura:true};
  if (aura.name==='Bless Aura' && friendly) return {name:'Blessed',value:1,sourceId:caster.id,derivedAura:true};
  if (aura.name==='Bane Aura' && !friendly && aura.auraAffectedIds?.includes(target.id)) return {name:'Bane Penalty',value:1,sourceId:caster.id,derivedAura:true};
  return undefined;
}
export function saveAgainstMentalBonus(target: Pick<Combatant,'conditions'>, traits: string[], existing=0): number {
  return Math.max(existing, traits.includes('mental') && target.conditions.some(c=>c.name==='Soothed') ? 2 : 0);
}
export function temporaryWeaknesses(target: Pick<Combatant,'conditions'>): Array<{type:string;value:number}> {
  return target.conditions.filter(c=>c.name==='Frostbite Weakness' || c.name==='Leaden Steps Weakness').map(c=>({type:c.damageType ?? 'bludgeoning',value:c.value ?? 1}));
}
export function splitHasteActions(regained: number, quickened: boolean): {ordinary:number;restricted:boolean} {
  return {ordinary:Math.min(3,Math.max(0,regained-(quickened && regained>0 ? 1 : 0))),restricted:quickened && regained>0};
}
export function isSustainedSpell(effect:ConditionInstance):boolean {
  return effect.name==='Evil Eye Sustain' || effect.name==='Leaden Steps Sustain';
}
export function canSustainEffect(effect: ConditionInstance, round: number): boolean {
  return isSustainedSpell(effect) && (effect.sustainRemaining ?? 0)>0 && (effect.sustainRound ?? -1)<round;
}
export function finishSustainTurn(effect: ConditionInstance, round: number): ConditionInstance | undefined {
  if (!isSustainedSpell(effect)) return effect;
  if (effect.sustainRound!==round || (effect.sustainRemaining ?? 0)<=1) return undefined;
  return {...effect,sustainRemaining:(effect.sustainRemaining ?? 0)-1};
}
export function leadenStepsEffects(effect:ConditionInstance):ConditionInstance[] {
  return [{name:'Encumbered',sourceId:effect.sourceId,derivedAura:true,spellEffectSource:'leaden-steps'},
    {name:'Leaden Steps Weakness',value:effect.value??2,damageType:'electricity',sourceId:effect.sourceId,derivedAura:true,spellEffectSource:'leaden-steps'}];
}
export function persistentDamageAmount(effect:ConditionInstance, rolled:number):number {
  return Math.max(0,Math.floor(rolled*(effect.damageMultiplier??1)));
}
export function effectiveSpellSpeed(actor: Pick<Combatant,'conditions'>, base: number): number {
  const largest = (name: ConditionInstance['name'])=>Math.max(0,...actor.conditions.filter(c=>c.name===name).map(c=>c.value ?? 0));
  const status=Math.max(largest('Speed Status Penalty'),actor.conditions.some(c=>c.name==='Encumbered')?10:0,actor.conditions.some(c=>c.name==='Persistent Damage' && c.spellEffectSource==='acid-grip')?10:0);
  const circumstance=Math.max(largest('Speed Circumstance Penalty'),largest('Tangle Vine'));
  return Math.max(5,base+largest('Speed Status Bonus')-status-circumstance);
}
export function defensiveStatusBonus(target: Pick<Combatant,'conditions'>, kind:'ac'|'save'): number {
  const val=(name:ConditionInstance['name'])=>Math.max(0,...target.conditions.filter(c=>c.name===name).map(c=>c.value ?? 1));
  return Math.max(val('Protected'),target.conditions.some(c=>c.name==='Reinforced Eidolon')?1:0,kind==='ac'?Math.max(val('Lay on Hands AC Bonus'),val('Ward AC')):0);
}
export function temporaryResistances(target: Pick<Combatant,'conditions'>): Array<{type:string;value:number}> {
  return target.conditions.flatMap(c=>c.name==='Energy Resistance' && c.damageType ? [{type:c.damageType,value:c.value ?? 5}] : c.name==='Reinforced Eidolon' ? [{type:'all',value:c.value ?? 1}] : []);
}
export function mirrorImageOutcome(degree: import('../types/pf2e').DegreeOfSuccess, images: number, roll: number): {degree:import('../types/pf2e').DegreeOfSuccess; remaining:number; intercepted:boolean} {
  const count=Math.min(3,Math.max(0,images));
  if (!count || degree==='criticalFailure') return {degree,remaining:count,intercepted:false};
  if (degree==='failure') return {degree:'failure',remaining:count-1,intercepted:true};
  if (roll===1) return {degree,remaining:count,intercepted:false};
  return {degree:degree==='criticalSuccess'?'success':'failure',remaining:count-1,intercepted:true};
}
export function clearTangleVine(conditions:ConditionInstance[]):ConditionInstance[] {
  return conditions.filter(c=>c.name!=='Tangle Vine' && c.name!=='Tangle Vine Immobilized');
}
export function tangleVineDC(conditions:ConditionInstance[]):number|undefined {
  return conditions.find(c=>c.name==='Tangle Vine')?.effectDC;
}
export interface SpellTerrainZone { casterId:string; kind:'mud'|'scree'; cells:string[]; expiresRound:number }
export function replaceSpellTerrain(zones:SpellTerrainZone[], zone:SpellTerrainZone):SpellTerrainZone[] {
  return [...zones.filter(x=>zone.kind!=='scree' || x.kind!=='scree' || x.casterId!==zone.casterId),zone];
}
export function removeScreeCell(zones:SpellTerrainZone[],cell:string):SpellTerrainZone[] {
  return zones.map(x=>x.kind==='scree'?{...x,cells:x.cells.filter(k=>k!==cell)}:x).filter(x=>x.cells.length);
}
export function recoverPersistentDamage(conditions:ConditionInstance[], damageType:string):ConditionInstance[] {
  return conditions.filter(c=>c.name!=='Persistent Damage' || (c.damageType ?? 'bleed')!==damageType);
}
export function reduceSickened(conditions:ConditionInstance[], reduction:number, floor=0):ConditionInstance[] {
  const value=Math.max(0,...conditions.filter(c=>c.name==='Sickened').map(c=>c.value ?? 1));
  const next=Math.max(floor,value-reduction);
  const result=conditions.flatMap(c=>c.name==='Sickened' ? next>0?[{...c,value:next}]:[]:[c]);
  return next===0?result.filter(c=>!(c.name==='Persistent Damage' && c.spellEffectSource==='phantom-pain')):result;
}
export function stupefiedCastDC(value:number):number {
  return value>0?5+value:0;
}
export function spellRetchDC(conditions:ConditionInstance[]):number|undefined {
  return conditions.find(c=>c.name==='Sickened')?.effectDC;
}
export function endHostileProtection(conditions:ConditionInstance[]):ConditionInstance[] {
  const invisEnds=conditions.some(c=>c.name==='Invisible Spell' && (c.value ?? 1)===1);
  return conditions.filter(c=>c.name!=='Sanctuary' && !(invisEnds && (c.name==='Invisible Spell'||c.name==='Invisible Located')));
}
export function sanctuaryAccess(attacker:Pick<Combatant,'conditions'>,target:Pick<Combatant,'id'|'conditions'>):'allowed'|'blocked'|'save' {
  const ward=target.conditions.find(c=>c.name==='Sanctuary');
  if(!ward)return 'allowed';
  const access=attacker.conditions.find(c=>c.name==='Sanctuary Permission'&&c.vsId===target.id&&c.effectToken===ward.effectToken);
  return access ? (access.value===1?'allowed':'blocked') : 'save';
}
export function sanctuarySaveResult(degree:import('../types/pf2e').DegreeOfSuccess):'ends'|'allowed'|'blocked-turn'|'blocked-duration' {
  return degree==='criticalSuccess'?'ends':degree==='success'?'allowed':degree==='failure'?'blocked-turn':'blocked-duration';
}
export function weaponSurgeFor(conditions:ConditionInstance[],weaponId:string):ConditionInstance|undefined {
  return conditions.find(c=>c.name==='Weapon Surge'&&c.weaponId===weaponId);
}
export function glimpseFor(conditions:ConditionInstance[],attackerId:string,alliedSourceIds:string[]):ConditionInstance|undefined {
  return conditions.filter(c=>c.name==='Glimpse Weakness'&&c.sourceId!==attackerId&&alliedSourceIds.includes(c.sourceId??'')).sort((a,b)=>(b.value??0)-(a.value??0))[0];
}
export function ancestralSavePenalty(conditions:ConditionInstance[],casterId:string):number {
  return Math.max(0,...conditions.filter(c=>c.name==='Ancestral Save Penalty'&&c.vsId===casterId).map(c=>c.value??1));
}
export function runicWeaponTier(rank: number): number {
  return rank >= 9 ? 3 : rank >= 6 ? 2 : 1;
}

export function isRunicWeaponTarget(weapon: WeaponAttack): boolean {
  return !weapon.traits.some(t => /unarmed/i.test(t));
}

export function runicWeaponBonus(weapon: WeaponAttack, conditions: ConditionInstance[]): { attack: number; dice: number } {
  const unarmed=!isRunicWeaponTarget(weapon);
  const tier=Math.max(0,...conditions.filter(c=>unarmed ? c.name==='Runic Body' : c.name==='Runic Weapon' && c.weaponId===weapon.id).map(c=>c.value ?? 1));
  if (!tier) return {attack:0,dice:weapon.damageDice};
  // Existing imported/builder weapons encode potency in the display label.
  const potency = Number(weapon.name.trim().match(/^\+([1-3])\b/)?.[1] ?? 0);
  return { attack: Math.max(0, tier - potency), dice: Math.max(weapon.damageDice, tier + 1) };
}

export function magicShieldHardness(rank: number): number {
  return 5 + 5 * Math.floor((Math.max(1, rank) - 1) / 2);
}

export function shieldBlockReduction(damage: number, hardness: number): number {
  return Math.max(0, damage - Math.max(0, hardness));
}
