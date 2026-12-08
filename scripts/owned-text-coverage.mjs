// Description coverage for default-on owned sources. Foundry rule elements are
// often a partial encoding: the rest of a feat can live only in its text (or in
// Notes players apply by hand). A source counts as fully automated only when
// every mechanical sentence of its published description is claimed by one of
// its rule elements. Unclaimed mechanical sentences hold it at partial.
// Conservative by design: a false alarm keeps a source at partial; it never
// promotes one.

const CONDITIONS='blinded|clumsy|concealed|confused|controlled|dazzled|deafened|doomed|drained|dying|encumbered|enfeebled|fascinated|fatigued|fleeing|frightened|grabbed|hidden|immobilized|invisible|observed|off-guard|paralyzed|persistent damage|petrified|prone|quickened|restrained|sickened|slowed|stunned|stupefied|unconscious|undetected|unnoticed|wounded';
const MECHANICAL=new RegExp('\\b('+CONDITIONS+'|bonus|penalty|damage|resistance|weakness|immun\\w*|DC|checks?|saves?|saving throws?|Strikes?|attacks?|actions?|reactions?|trained|untrained|expert|master|legendary|proficien\\w*|Speed|feet|reduce\\w*|increase\\w*|instead|gain\\w*|cannot|roll\\w*|once per|per day|hours?|minutes?|rounds?|turns?|spells?|cast\\w*|Hit Points|HP|flank\\w*|step\\w*|stride\\w*|terrain|interact\\w*|reload\\w*|craft\\w*|speak\\w*|languages?|senses?|darkvision|stances?|shields?|weapons?|armor|all(y|ies)|enem(y|ies)|creatures?|targets?|adjacent|reach|range|move\\w*|stands? up|drop\\w*|ignore\\w*|treat\\w*|automatically|additional|extra|benefit\\w*|effects?|level|resist\\w*|healing|recover\\w*|activit(y|ies)|Recall Knowledge|initiative|Perception|skills?|lore|items?|\\d+d\\d+|d\\d+s?)\\b|can\'t','i');

export function descriptionText(html){
  return String(html??'')
    .replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'$1')
    .replace(/@UUID\[[^\]]*?([^.\]]+)\]/g,'$1')
    .replace(/@(Check|Damage|Template|Localize)\[[^\]]*\](\{([^}]*)\})?/g,(_,k,__,label)=>label??('['+k.toLowerCase()+']'))
    .replace(/<hr\s*\/?>/gi,'\n').replace(/<\/(p|li|h\d)>/gi,'\n').replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ');
}
/** Sentences are split into coordinated clauses: one sentence often carries
 * two mechanics ("a +1 bonus to fire saves, and you treat cold as ..."), and
 * each must be encoded on its own. */
export function mechanicalSentences(html){
  return descriptionText(html).split(/\n+|(?<=[.!?])\s+(?=[A-Z@(])/)
    .flatMap(s=>s.split(/;\s+|,\s+(?:and|but|while)\s+|\s+and\s+(?=(?:you|your|they|their|creatures|allies|gain|take|treat|roll|grant|can)\b)/i))
    .map(s=>s.trim()).filter(s=>s&&MECHANICAL.test(s));
}

const tail=uuid=>String(uuid??'').split('.').pop()?.trim().toLowerCase();
/** Which sentences each supported element encodes. Patterns are narrow on
 * purpose: they describe what the element actually does. */
function claims(rule,source){
  const k=rule.key;
  // These vitality consumers bind exact source shapes. Claim only the
  // corresponding self-only numeric clause; a sibling extra effect must
  // remain uncovered even when the source also modifies HP or recovery.
  if(k==='FlatModifier'&&rule.selector==='hp'&&rule.value==='@actor.level'&&
     (rule.type===undefined||rule.type==='untyped')&&
     (rule.ignored===undefined||rule.ignored===false)&&
     Object.keys(rule).every(key=>['key','selector','value','type','ignored'].includes(key)))
    return [/^(?:you )?increase your maximum hit points by your level[.!]?$/i];
  if(k==='ActiveEffectLike'&&rule.path==='system.attributes.dying.recoveryDC'&&rule.mode==='subtract'&&
     Number.isSafeInteger(rule.value)&&rule.value>=1&&rule.value<=10&&
     (rule.ignored===undefined||rule.ignored===false)&&
     Object.keys(rule).every(key=>['key','path','mode','value','ignored'].includes(key)))
    return [new RegExp('^(?:you )?reduce the DC of (?:your )?recovery checks by '+rule.value+'[.!]?
  if(k==='FlatModifier')return [c=>/\b(bonus|penalty)\b/i.test(c)&&!/\ball(y|ies)\b/i.test(c)];
  if(k==='AdjustDegreeOfSuccess'){
    // Only the encoded one-step improvements, e.g. success -> critical success.
    const from={success:/\broll a success\b[^.]*\bcritical success instead/i,failure:/\broll a failure\b[^.]*\bsuccess instead/i,criticalFailure:/\broll a critical failure\b[^.]*\bfailure instead/i};
    return Object.keys(rule.adjustment??{}).map(d=>from[d]).filter(Boolean);
  }
  if(k==='DamageDice')return [/\bd\d+s? instead of d\d+s?\b/i];
  if(k==='Resistance')return [/\bresistance\b/i];
  if(k==='Weakness')return [/\bweakness\b/i];
  if(k==='EphemeralEffect'||k==='ActiveEffectLike'&&String(rule.path).includes('offGuardable'))return [/\boff-guard\b/i,/\bflank\w*\b/i];
  if(k==='GrantItem'){const name=tail(rule.uuid);return name?[new RegExp('\\bgain\\w*\\b.*\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i')]:[];}
  return [];
}
/** Class-feature proficiency increases are applied by native level-up
 * progression on the sheet, not by rule elements. */
const PROGRESSION=/proficiency ranks? (for|in) .* increases? to (trained|expert|master|legendary)/i;

export function textCoverage(source){
  const html=source?.system?.description?.value;
  if(typeof html!=='string')return {status:'source-unavailable',uncovered:[]};
  const patterns=(source.system.rules??[]).filter(r=>r.ignored!==true).flatMap(r=>claims(r,source));
  const progression=source.pack==='class-features';
  const claimed=s=>patterns.some(p=>typeof p==='function'?p(s):p.test(s));
  const uncovered=mechanicalSentences(html).filter(s=>!claimed(s)&&!(progression&&PROGRESSION.test(s)));
  return {status:uncovered.length?'uncovered':'covered',uncovered};
}
,'i')];
  // Self modifiers only: a clause granting allies a bonus is a different effect.
  if(k==='FlatModifier')return [c=>/\b(bonus|penalty)\b/i.test(c)&&!/\ball(y|ies)\b/i.test(c)];
  if(k==='AdjustDegreeOfSuccess'){
    // Only the encoded one-step improvements, e.g. success -> critical success.
    const from={success:/\broll a success\b[^.]*\bcritical success instead/i,failure:/\broll a failure\b[^.]*\bsuccess instead/i,criticalFailure:/\broll a critical failure\b[^.]*\bfailure instead/i};
    return Object.keys(rule.adjustment??{}).map(d=>from[d]).filter(Boolean);
  }
  if(k==='DamageDice')return [/\bd\d+s? instead of d\d+s?\b/i];
  if(k==='Resistance')return [/\bresistance\b/i];
  if(k==='Weakness')return [/\bweakness\b/i];
  if(k==='EphemeralEffect'||k==='ActiveEffectLike'&&String(rule.path).includes('offGuardable'))return [/\boff-guard\b/i,/\bflank\w*\b/i];
  if(k==='GrantItem'){const name=tail(rule.uuid);return name?[new RegExp('\\bgain\\w*\\b.*\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i')]:[];}
  return [];
}
/** Class-feature proficiency increases are applied by native level-up
 * progression on the sheet, not by rule elements. */
const PROGRESSION=/proficiency ranks? (for|in) .* increases? to (trained|expert|master|legendary)/i;

export function textCoverage(source){
  const html=source?.system?.description?.value;
  if(typeof html!=='string')return {status:'source-unavailable',uncovered:[]};
  const patterns=(source.system.rules??[]).filter(r=>r.ignored!==true).flatMap(r=>claims(r,source));
  const progression=source.pack==='class-features';
  const claimed=s=>patterns.some(p=>typeof p==='function'?p(s):p.test(s));
  const uncovered=mechanicalSentences(html).filter(s=>!claimed(s)&&!(progression&&PROGRESSION.test(s)));
  return {status:uncovered.length?'uncovered':'covered',uncovered};
}
