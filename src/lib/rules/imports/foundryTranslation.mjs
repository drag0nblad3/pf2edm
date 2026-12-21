// Shared source translator; candidates require explicit runtime selector and option bindings.
// No expression evaluation or implicit activation.
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const literal = x => typeof x === 'string' && x.trim() === x && x.length > 0 && !/[{}@]/.test(x);
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };

// Explicit mapping is required even for negation. Unknown roll options cannot be
// treated as false and then accidentally become true in NOT/NOR/implication.
export function translatePredicate(raw, options = new Map(), numericFacts = new Map()) {
  try {
    if (!Array.isArray(raw)) fail('malformed-predicate','Expected a predicate array');
    if (!(options instanceof Map) || !(numericFacts instanceof Map)) fail('malformed-context','Expected explicit option and numeric fact maps');
    const decimal = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;
    const numericOperand = value => {
      if (typeof value === 'number' && Number.isFinite(value)) return {constant:value};
      if (typeof value === 'string' && decimal.test(value) && Number.isFinite(Number(value))) return {constant:Number(value)};
      if (!literal(value) || !/^[a-z][a-z0-9:_-]*$/.test(value)) fail('unsupported-comparison-operand','Nonliteral numeric operand');
      const fact=numericFacts.get(value);
      if (!literal(fact)) fail('unmapped-numeric-domain','No verified numeric fact binding for '+value);
      return {fact};
    };
    let count = 0;
    const option = key => {
      if (!literal(key)) fail('dynamic-option','Nonliteral roll option: '+String(key));
      const mapped = options.get(key);
      if (!literal(mapped)) fail('unmapped-option','No verified context mapping for '+key);
      return {option:mapped};
    };
    const walk = (s, depth = 0) => {
      if (++count > 128 || depth > 16) fail('predicate-budget','Predicate nesting/size exceeds adapter limit');
      if (typeof s === 'string') return option(s);
      if (!object(s)) fail('malformed-predicate','Expected a predicate statement');
      const keys = Object.keys(s);
      if (keys.length === 2 && Object.hasOwn(s,'if') && Object.hasOwn(s,'then')) {
        return {any:[{not:walk(s.if,depth+1)},walk(s.then,depth+1)]};
      }
      if (keys.length !== 1) fail('malformed-predicate','Expected one predicate operator');
      const [op] = keys, operand = s[op];
      if (op === 'not') return {not:walk(operand,depth+1)};
      if (op === 'eq') {
        if (!Array.isArray(operand) || operand.length !== 2 || !literal(operand[0]))
          fail('malformed-predicate','Invalid eq operands');
        const [left,right] = operand;
        // Foundry eq(string,string) compares literals; eq(string,number) tests a roll option.
        if (typeof right === 'string' && literal(right)) return left === right ? {all:[]} : {any:[]};
        if (typeof right === 'number' && Number.isFinite(right)) return option(left+':'+right);
        fail('unsupported-comparison','Dynamic or invalid eq operand');
      }
      if (['gt','gte','lt','lte'].includes(op)) {
        if (!numericFacts.size) fail('unsupported-comparison','Numeric option comparisons require explicit authoritative bindings: '+op);
        if (!Array.isArray(operand) || operand.length!==2 || typeof operand[0]!=='string') fail('malformed-predicate','Invalid numeric comparison operands');
        return {numeric:{operator:op,left:numericOperand(operand[0]),right:numericOperand(operand[1])}};
      }
      if (!['and','or','nand','nor','xor','iff'].includes(op))
        fail('unknown-predicate-operator','Unsupported predicate operator: '+op);
      if (!Array.isArray(operand)) fail('malformed-predicate','Expected array for '+op);
      if (op === 'xor' && operand.length > 8) fail('predicate-budget','Too many xor terms');
      const children = operand.map(x=>walk(x,depth+1));
      if (op === 'and') return {all:children};
      if (op === 'or') return {any:children};
      if (op === 'nand') return {not:{all:children}};
      if (op === 'nor') return {not:{any:children}};
      if (op === 'iff') return {any:[{all:children},{all:children.map(x=>({not:x}))}]};
      return {any:children.map((x,i)=>({all:[x,...children.filter((_,j)=>i!==j).map(y=>({not:y}))]}))};
    };
    const predicate = {all:raw.map(x=>walk(x))};
    // XOR/IFF lower to repeated subtrees: cap the serialized expansion too.
    let expanded = 0;
    const checkSize = p => {
      if (++expanded > 4096) fail('predicate-budget','Expanded predicate exceeds adapter limit');
      if (p.all) p.all.forEach(checkSize);
      if (p.any) p.any.forEach(checkSize);
      if (p.not) checkSize(p.not);
    };
    checkSize(predicate);
    return {status:'candidate',predicate};
  } catch(e) {
    if (!e.code) throw e;
    return {status:'unsupported',code:e.code,message:e.message};
  }
}

const flatFields = new Set(['key','selector','type','value','predicate','ignored']);
const types = new Set(['circumstance','status','item','untyped']);
export function translateRule(record, rule, index, context = {}) {
  const id = record.id+'/rule:'+index;
  const key = object(rule) && typeof rule.key === 'string' ? rule.key : null;
  const reject = (code,message) => ({id,key,status:'unsupported',code,message});
  if (!key) return reject('malformed-rule','Rule element has no key');
  if (rule.ignored === true) return {id,key,status:'disabled',code:'source-ignored'};
  if (key === 'RollOption') {
    if(record.type!=='feat'||record.parentId) return reject('unverified-source-lifecycle','Only acquired standalone feat options supported');
    const fields=new Set(['key','option','toggleable','label','ignored']);
    if(Object.keys(rule).some(k=>!fields.has(k))||!literal(rule.option)||rule.toggleable!==true||rule.ignored!==undefined&&rule.ignored!==false||rule.label!==undefined&&typeof rule.label!=='string')
      return reject('unsupported-roll-option','Only literal, explicitly scoped toggleable options supported');
    const mapped=context.scopedOptions?.get(rule.option);
    if(!literal(mapped))return reject('unmapped-option','No authoritative activation binding for '+rule.option);
    return {id,key,status:'candidate',option:mapped,requirements:['Activation must come from the exact executing action or accepted reaction']};
  }
  if (key !== 'FlatModifier') return reject('unhandled-key','No preflight translator for '+key);
  // Physical items, embedded NPC items, effects and active feats have additional
  // activation/lifecycle gates; do not infer those from a FlatModifier alone.
  if (record.type !== 'feat' || record.parentId || (record.system?.actionType?.value !== 'passive' && !context.authorizedSourceIds?.has(record.id)))
    return reject('unverified-source-lifecycle','Only standalone passive feats are eligible in this slice');
  // A literal slug is inert only when no sibling rule references it. Never
  // discard linked adjustment semantics (e.g. AdjustModifier).
  const inertSlug = literal(rule.slug) && /^[a-z0-9-]+$/.test(rule.slug) && Array.isArray(record.system?.rules) && !record.system.rules.some((s,i)=>i!==index && JSON.stringify(s).includes(rule.slug));
  const linkedSlug = context.allowLinkedSlug === true && literal(rule.slug) && /^[a-z0-9-]+$/.test(rule.slug);
  const extra = Object.keys(rule).filter(k=>!flatFields.has(k)&&!(k==='label'&&context.allowDisplayLabel===true&&typeof rule.label==='string')&&!(k==='slug'&&(inertSlug||linkedSlug)));
  if (extra.length) return reject('unhandled-field','Additional rule fields: '+extra.sort().join(', '));
  if (rule.ignored !== undefined && rule.ignored !== false)
    return reject('malformed-rule','Invalid ignored flag');
  // Formula values pass through unevaluated; the registry resolves them
  // against roll-local facts and the TS admitter checks their fact domain.
  const formula = context.allowFormulaValue === true && (typeof rule.value === 'string' && rule.value.length <= 1024 ||
    object(rule.value) && Array.isArray(rule.value.brackets));
  if (!formula && (typeof rule.value !== 'number' || !Number.isFinite(rule.value)))
    return reject('dynamic-value','Only finite literal numbers are translated');
  const type = rule.type ?? 'untyped';
  if (!types.has(type)) return reject('unsupported-modifier-type','Unsupported type: '+String(type));
  const selectors = Array.isArray(rule.selector) ? rule.selector : [rule.selector];
  if (!selectors.length || selectors.length>32 || !selectors.every(literal) || new Set(selectors).size!==selectors.length)
    return reject('unsupported-selector','Expected distinct literal selectors');
  // An explicit check binding may authorize a single output selector from
  // several source domains. Other domains are not activated or assumed false.
  // Multiple matching aliases still produce one contribution per occurrence.
  if(selectors.length!==1&&!literal(context.selectedSelector))
    return reject('unsupported-selector','Multiple selectors require an explicit check binding');
  const selector=literal(context.selectedSelector)
    ? selectors.some(s=>context.selectors?.get(s)===context.selectedSelector)?context.selectedSelector:undefined
    : context.selectors?.get(selectors[0]);
  if (!literal(selector)) return reject('unmapped-selector','No verified mapping for '+selectors[0]);
  const translated = translatePredicate(Object.hasOwn(rule,'predicate')?rule.predicate:[],context.options,context.numericFacts);
  if (translated.status !== 'candidate') return reject(translated.code,translated.message);
  const source = {id:record.id,kind:'feat',name:record.name,
    edition:record.publication?.remaster===true?'remaster':'legacy',
    origin:'foundryvtt/pf2e:'+record.file};
  return {id,key,status:'candidate',modifier:{id,source,selector,type,value:rule.value,predicate:translated.predicate,...(linkedSlug?{slug:rule.slug}:{})},
    requirements:['Verify owner-instance identity and acquired-feat lifecycle','Verify canonical selector and complete roll-option domain','Verify modifier identity/deduplication and resolver parity']};
}

export function preflightSnapshot(snapshot, context = {}) {
  const elements = [], documents = [];
  const visit = record => {
    const rules = record.system?.rules;
    const results = Array.isArray(rules) ? rules.map((r,i)=>translateRule(record,r,i,context)) : [];
    elements.push(...results);
    documents.push({id:record.id,status:!Array.isArray(rules)&&rules!==undefined?'malformed-rule-list':
      results.length?'requires-review':'no-rule-elements',candidateCount:results.filter(r=>r.status==='candidate').length});
    for(const item of record.items??[]) visit(item);
  };
  for(const record of snapshot.records) visit(record);
  const counts = {candidate:0,unsupported:0,disabled:0};
  for(const e of elements) counts[e.status]++;
  return {counts,elements,documents};
}
