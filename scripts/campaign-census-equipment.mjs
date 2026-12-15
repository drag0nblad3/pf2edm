// Campaign equipment occurrence evidence. No runtime admission is performed here.
import {nameKey} from './campaign-census-source-review.mjs';
const arr=value=>Array.isArray(value)?value:[];

// Gear whose exact published source states no rule: no rule elements, no
// inline @Check/@Damage/@UUID links and no mechanical wording (checks,
// bonuses, Bulk, actions, durations, distances, requirements). Such items
// have nothing for the engine to run, so the census lists them separately
// instead of counting them as automated or as manual gaps. Anything that
// mentions a rule (Backpack Bulk, toolkits, Caltrops, Rope length) stays.
const MECHANICAL_WORDING=/@\w+\[|\b(?:checks?|DC|bonus|penalty|attack|damage|Bulk|actions?|Strikes?|Climb\w*|Interact|Activate|necessary|requires?|required|need|hours?|minutes?|rounds?|feet|scrolls?|fire|flame|light|spell|heal\w*)\b/i;
export function noCombatMechanics(source){
  if(!source||!['equipment','consumable'].includes(source.type))return false;
  if(arr(source.system?.rules).length)return false;
  if(source.type==='consumable'&&(source.system?.damage||arr(source.system?.traits?.value).some(t=>['ammunition','bomb','potion','elixir','scroll','talisman','oil','poison','drug','snare'].includes(t))))return false;
  const text=String(source.system?.description?.value??'').replace(/<[^>]+>/g,' ');
  return !MECHANICAL_WORDING.test(text);
}

export function addPartyEquipment({pc,where,weaponProbes,defense,equipmentSources,identity,sourceReview,add,noMechanics=()=>{},standaloneInventory}){
  // Prefer structured inventory records. The equipment array is a display
  // inventory; retain unmatched labels without pretending they have IDs.
  const structured=[...arr(pc.weapons).filter(w=>w.weaponCategory!=='unarmed'&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack),...arr(pc.consumables)];
  const structuredNames=new Set(structured.map(i=>i.name));
  for (const [i,item] of structured.entries()) {
    const isWeapon=typeof item.damageDie==='number';
    const source=equipmentSources.get(item.equipmentSourceId);
    const consumableMatches=arr(defense?.consumables).filter(p=>p.itemId===item.id&&p.sourceId===item.equipmentSourceId);
    const consumable=!isWeapon&&consumableMatches.length===1?consumableMatches[0]:undefined;
    // Authored healing doses may use tier-prefix labels (Minor Healing
    // Potion vs Healing Potion (Minor)). Accept that spelling only with
    // matching published category and healing payload, not by name alone.
    const tier=/^(Minor|Lesser|Moderate|Greater|Major|True) (.+)$/i.exec(item.name.trim());
    const damage=source?.system?.damage;
    const tierExact=!!tier&&['potion','elixir'].includes(item.category)&&source?.system?.category===item.category&&
      nameKey(source.name)===nameKey(tier[2]+' ('+tier[1]+')')&&damage?.kind==='healing'&&
      typeof damage.formula==='string'&&typeof item.healFormula==='string'&&
      damage.formula.replace(/\s/g,'')===item.healFormula.replace(/\s/g,'')&&source.system?.uses?.max===1;
    const bombExact=item.category==='bomb'&&source?.type==='weapon'&&source.system?.group==='bomb'&&arr(source.system?.traits?.value).includes('consumable')&&arr(source.system?.traits?.value).includes('bomb')&&(nameKey(source.name)===nameKey(item.name)||!!tier&&nameKey(source.name)===nameKey(tier[2]+' ('+tier[1]+')'));
    // A spell scroll binds to the pinned generic scroll of its rank; its
    // inscription (spell and rank) is part of the owned item's identity.
    const inscription=item.category==='scroll'?item.scrollSpell:undefined;
    const scrollExact=!!inscription&&source?.type==='consumable'&&source.system?.category==='scroll'&&Number.isSafeInteger(inscription.rank)&&
      source.system?.level?.value===2*inscription.rank-1&&item.name==='Scroll of '+inscription.name+' (Rank '+inscription.rank+')';
    // Fuel stock (Torch) is equipment in the archive; its own probe binds the exact source.
    const fuelExact=consumable?.route==='native-torch-illumination'&&source?.type==='equipment'&&nameKey(source.name)===nameKey(item.name);
    const consumableExact=!!item.equipmentSourceId&&(bombExact||scrollExact||fuelExact||source?.type==='consumable'&&(nameKey(source.name)===nameKey(item.name)||tierExact));
    // A consumable probe with no remaining issue executed the published
    // activation end to end (the probe itself withholds that only when the
    // native route is bound to the exact source), so it alone may be automated.
    const consumableComplete=!!consumable&&consumableExact&&consumable.activationVerified===true&&!consumable.issues.length;
    const consumableIssues=consumable?consumableComplete?[]:[...new Set([...consumable.issues,'bind:published-consumable-activation-not-fully-verified',...(!consumableExact?['bind:consumable-source-not-exact']:[])])]:!isWeapon&&consumableMatches.length>1?['bind:ambiguous-consumable-evidence']:undefined;
    const matching=arr(weaponProbes?.[pc.id]).filter(p=>p.weaponId===item.id&&p.sourceId===item.equipmentSourceId);
    const probe=isWeapon&&weaponProbes?matching.length===1?matching[0]:{issues:['bind:missing-or-ambiguous-weapon-probe']}:undefined;
    // A passing Strike alone cannot certify an unrelated or activated
    // item. Match the exact archive weapon and reject extra rule/link
    // mechanics rather than silently ignoring them.
    const sourceIssues=probe?[
      ...(!item.equipmentSourceId||source?.type!=='weapon'||nameKey(source.name)!==nameKey(item.name)?['bind:weapon-source-not-exact']:[]),
      ...(arr(source?.system?.rules).length||/@(?:UUID|Check|Damage|Template)\[|<hr\b/i.test(source?.system?.description?.value??'')?['bind:additional-equipment-mechanics-unverified']:[]),
    ]:[];
    const strikeExact=!!item.equipmentSourceId&&source?.type==='weapon'&&nameKey(source.name)===nameKey(item.name);
    const blockers=probe?[...probe.issues,...sourceIssues]:consumableIssues??
      [item.equipmentSourceId?'equipment-runtime-verification-required':'missing-exact-source-identity','equipment-evidence-not-yet-indexed'];
    add(where,'item','structured:'+i,item.name,item.equipmentSourceId,(probe||consumableComplete)&&!blockers.length?'automated':(strikeExact&&probe?.strikeVerified===true||consumableExact&&consumable?.activationVerified===true)?'partial':'manual',blockers,
      {...(item.equipmentSourceId?{}:{sourceReview:sourceReview('item',item,isWeapon?'weapon':item.quantity!==undefined?'consumable':undefined)}),...(probe?{equipmentRoute:'weapon-strike',equipmentProbe:probe.issues,strikeVerified:strikeExact&&probe.strikeVerified===true,verifiedModes:strikeExact?arr(probe.verifiedModes):[]}:consumable?{equipmentRoute:consumable.route,equipmentProbe:consumableIssues,activationVerified:consumableExact&&consumable.activationVerified===true}:{})});
    for (const [j,rune] of arr(item.propertyRunes).entries()) add(where,'item','rune:'+i+':'+j,rune.name,null,'manual',['rune-source-and-runtime-verification-required'],{sourceReview:sourceReview('item',rune)});
  }
  function shieldEvidence(sourceId,label){
    const probe=defense?.shield;
    if(!probe||!sourceId||probe.sourceId!==sourceId||pc.shield?.equipmentSourceId!==sourceId||pc.shield?.name!==label)return undefined;
    const source=equipmentSources.get(sourceId);
    const issues=[...probe.issues,
      ...(!source||!(source.type==='shield'||source.type==='armor'&&source.system?.category==='shield')||nameKey(source.name)!==nameKey(label)?['bind:shield-source-not-exact']:[]),
      ...(arr(source?.system?.rules).length||/@(?:UUID|Check|Damage|Template)\[|<hr\b/i.test(source?.system?.description?.value??'')?['bind:additional-equipment-mechanics-unverified']:[])];
    return {issues};
  }
  function armorEvidence(sourceId,label){
    const source=equipmentSources.get(sourceId);
    if(!sourceId||source?.type!=='armor'||nameKey(source.name)!==nameKey(label))return undefined;
    const matches=arr(defense?.armor).filter(p=>p.sourceId===sourceId&&p.name===label);
    if(matches.length!==1)return matches.length?{issues:['bind:ambiguous-armor-evidence'],acVerified:false}:undefined;
    const probe=matches[0];
    const issues=[...probe.issues];
    return {issues:[...new Set(issues)],acVerified:probe.acVerified===true};
  }
  // A worn item whose reviewed spell activation settled through the native
  // cast route. Only the exact owned source and label count.
  function activationEvidence(sourceId,label){
    const source=equipmentSources.get(sourceId);
    if(!sourceId||!source||nameKey(source.name)!==nameKey(label))return undefined;
    const matches=arr(defense?.activations).filter(p=>p.sourceId===sourceId&&p.name===label);
    if(matches.length!==1)return matches.length?{issues:['bind:ambiguous-item-activation-evidence'],verified:false}:undefined;
    return {issues:[...new Set(matches[0].issues)],verified:matches[0].verified===true};
  }
  for (const [i,name] of arr(pc.equipment).entries()) {
    const label=name.replace(/\s*\(×\d+\)\s*$/,'');
    const exactSource=(pc.shield?.name===label?pc.shield.equipmentSourceId:undefined)??identity.equipment(pc,label);
    const proof=shieldEvidence(exactSource,label),armor=armorEvidence(exactSource,label),activation=!proof&&!armor?activationEvidence(exactSource,label):undefined;
    if (!structuredNames.has(label)&&activation) { add(where,'item','label:'+i,name,exactSource,activation.verified&&!activation.issues.length?'automated':'manual',activation.verified&&!activation.issues.length?[]:[...activation.issues,...(activation.issues.length?[]:['probe:item-activation-unverified'])],{equipmentRoute:'item-spell-activation',equipmentProbe:activation.issues}); continue; }
    if (!structuredNames.has(label)&&!proof&&!armor&&exactSource&&noCombatMechanics(equipmentSources.get(exactSource))) { noMechanics(where,'item','label:'+i,name,exactSource); continue; }
    if (!structuredNames.has(label)) add(where,'item','label:'+i,name,exactSource??null,proof&&!proof.issues.length||armor?.acVerified&&!armor.issues.length?'automated':armor?.acVerified?'partial':'manual',proof?.issues??armor?.issues??[exactSource?'equipment-runtime-verification-required':'missing-exact-source-identity','equipment-evidence-not-yet-indexed'],
      {...(exactSource?{}:{sourceReview:sourceReview('item',{name:label})}),...(proof?{equipmentRoute:'shield-defense',equipmentProbe:proof.issues}:armor?{equipmentRoute:'armor-ac',equipmentProbe:armor.issues,armorAcVerified:armor.acVerified}:{})});
  }
  // The reconciler has already excluded every linked weapon, shield,
  // consumable and represented legacy label. These are distinct durable
  // owned instances, including separate stacks with the same display name.
  for(const item of arr(standaloneInventory)){
    const id=item.equipmentSourceId,source=equipmentSources.get(id);
    if(id&&noCombatMechanics(source)){noMechanics(where,'item','inventory:'+item.id,item.name,id);continue;}
    add(where,'item','inventory:'+item.id,item.name,id??null,'manual',
      ['equipment-runtime-verification-required',...(!id?['missing-exact-source-identity']:[])],
      {inventoryItemId:item.id,quantity:item.quantity,carryState:item.carryState,invested:item.invested===true,
        ...(!id?{sourceReview:sourceReview('item',item)}:{})});
  }
  if (pc.shield && !arr(pc.equipment).includes(pc.shield.name) && !structuredNames.has(pc.shield.name)) {
    const sourceId=pc.shield.equipmentSourceId,proof=shieldEvidence(sourceId,pc.shield.name);
    add(where,'item','shield',pc.shield.name,sourceId??null,proof&&!proof.issues.length?'automated':'manual',proof?proof.issues:[sourceId?'equipment-runtime-verification-required':'missing-exact-source-identity'],{...(sourceId?{}:{sourceReview:sourceReview('item',pc.shield,'shield')}),...(proof?{equipmentRoute:'shield-defense',equipmentProbe:proof.issues}:{})});
  }
}
