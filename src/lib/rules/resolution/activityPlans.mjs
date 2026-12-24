/** Authored baseline composition plans. The resolver selects/validates actual
 * weapons, targets, movement modes, prerequisites, costs, traits and exceptions.
 * A plan is not an ActionDefinition, availability decision or alternate executor.
 * The IDs passed to resolveActionId must be the registered basic action IDs.
 */
const moveCharge=new Set(['stride','burrow','climb','fly','swim']);
const moveReload=new Set(['stride','step','sneak']);
const strike=(weaponRole,targetPolicy,extra={})=>({action:'strike',binding:{weaponRole,targetPolicy,...extra}});
const grouped=(weaponRole,targetPolicy,extra={})=>({...strike(weaponRole,targetPolicy,extra),damageGroup:'paired-hits'});
const movement=(action)=>({action,binding:{intent:'move'}});
const interact=(intent,weaponRole)=>({action:'interact',binding:{intent,weaponRole}});
const profile=(mapTiming,steps,extra={})=>({mapTiming,steps,...extra});
const combine={scope:'same-target-within-activity',purpose:['resistance','weakness']};
export const baselineActivityIds=Object.freeze(['sudden-charge','double-slice','flurry-of-blows','hunted-shot','twin-takedown','twin-feint','quick-draw','running-reload']);
/** options are already validated selections from the parent action resolver, not
 * assertions of movement capability. Child legality is checked at execution.
 * A distinct registered definition is required for nonstandard variants.
 */
export function buildBaselineActivityPlan(id,resolveActionId,options={}) {
  if(typeof resolveActionId!=='function') throw Error('Registered basic-action lookup required');
  let p;
  switch(id){
    case 'sudden-charge': {
      const mode=options.movement ?? 'stride';
      if(!moveCharge.has(mode)) throw Error('Unsupported Sudden Charge movement');
      p=profile('sequential',[movement(mode),movement(mode),{...strike('selected-melee','enemy-in-reach-after-movement'),optional:true}]);
      break;
    }
    case 'stride-strike':
      p=profile('sequential',[movement('stride'),options.optionalStrike?{...strike('selected-melee','enemy-in-reach-after-movement'),optional:true}:strike('selected-melee','enemy-in-reach-after-movement')]);
      break;
    case 'step-strike':
      p=profile('sequential',[movement('step'),strike('selected-ranged','selected')]);
      break;
    case 'astral-pounce': {
      const mode=options.movement;
      if(mode!=='blink'&&mode!=='stride')throw Error('Unsupported Astral Pounce movement');
      p=profile('sequential',[movement(mode),strike('reviewed-stalker-melee','selected'),movement(mode==='blink'?'stride':'blink')]);
      break;
    }
    case 'pike-and-strike':
      p=options.followup==='fist'?profile('deferred',[strike('reviewed-naval-pike','selected'),{...strike('reviewed-fist','same-as-first'),optional:true}]):profile('sequential',[strike('reviewed-naval-pike','selected')]);
      break;
    case 'double-slice':
      p=profile('deferred',[grouped('first-melee','selected'),grouped('second-distinct-melee','same-as-first',{nonAgilePenalty:-2})],
        {requirements:['two-melee-weapons-in-distinct-hands'],combine:{...combine,precision:'once-on-chosen-hit-if-both-hit'}});
      break;
    case 'overwhelming-combination':
      p=profile('sequential',[grouped('weapon-or-fist','selected'),grouped('remaining-weapon-or-fist','same-as-first')],{combine});
      break;
    case 'flurry-of-blows':
      p=profile('sequential',[grouped('unarmed','selected'),grouped('unarmed','selected')],{combine});
      break;
    case 'hunted-shot':
      p=profile('sequential',[grouped('selected-reload-zero-ranged','hunted-prey'),grouped('same-as-first','hunted-prey')],
        {requirements:['wielding-ranged-weapon-reload-zero'],combine});
      break;
    case 'twin-takedown':
      p=profile('sequential',[grouped('first-melee','hunted-prey'),grouped('second-distinct-melee','hunted-prey')],
        {requirements:['two-melee-weapons-in-distinct-hands'],combine});
      break;
    case 'paired-shots':
      p=profile('deferred',[grouped('first-ranged','selected'),grouped('second-distinct-ranged','same-as-first')],
        {requirements:['loaded-one-handed-ranged-weapon-in-each-hand'],combine:{...combine,precision:'once-on-chosen-hit-if-both-hit'}});
      break;
    case 'recharging-flurry':
      p=profile('sequential',[strike('first-melee','selected'),strike('second-distinct-melee','selected')],
        {requirements:['two-melee-weapons-in-distinct-hands']});
      break;
    case 'twin-feint':
      p=profile('sequential',[strike('first-melee','selected'),strike('second-distinct-melee','same-as-first',{offGuard:true})],
        {requirements:['two-melee-weapons-in-distinct-hands']});
      break;
    case 'quick-draw':
      p=profile('sequential',[interact('draw','selected-weapon'),strike('drawn-by-first-step','selected')]);
      break;
    case 'running-reload': {
      const mode=options.movement ?? 'stride';
      if(!moveReload.has(mode)) throw Error('Unsupported Running Reload movement');
      p=profile('sequential',[movement(mode),interact('reload','selected-weapon')]);
      break;
    }
    default: throw Error('Unsupported baseline activity: '+id);
  }
  const {steps,...metadata}=p;
  return {id,...structuredClone(metadata),steps:steps.map(({action,...step})=>{
    const actionId=resolveActionId(action);
    if(typeof actionId!=='string'||!actionId) throw Error('Missing registered basic action: '+action);
    return {actionId,...structuredClone(step)};
  })};
}
