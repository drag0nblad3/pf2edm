import { evaluateNumericFacts, type ContextualNumber, type ContextualNumberResult } from './contextualNumbers';

type Expression = ContextualNumber;
type Test = Extract<Expression, {op:'ternary'}>['test'];
type Facts = Readonly<Record<string, unknown>>;
const comparisons = new Map<string, Test['operator']>([
  ['>=','gte'], ['>','gt'], ['<=','lte'], ['<','lt'], ['==','eq'], ['=','eq'],
]);
const functions = new Set(comparisons.values());
const abilities = /^@actor\.abilities\.(str|dex|con|int|wis|cha)\.mod$/;
const defenseRank = /^@actor\.system\.proficiencies\.defenses\.(unarmored|light|medium|heavy)\.rank$/;
const skillRank = /^@actor\.system\.skills\.([a-z]+)\.rank$/;
const skillNames = new Set(['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine',
  'nature','occultism','performance','religion','society','stealth','survival','thievery']);

// Translate only exact paths into flat snapshot keys. Never walk object properties.
function factName(path: string): string {
  switch (path) {
    case '@actor.level': case 'actor|level': case 'actor|system.details.level.value': return 'self:level';
    case '@item.level': case 'item|level': case 'item|system.level.value': return 'item:level';
    case '@item.rank': case 'item|rank': return 'item:rank';
    case '@item.timesTaken': return 'item:times-taken';
  }
  if (path === '@actor.system.perception.rank') return 'self:perception:rank';
  const defense = defenseRank.exec(path);
  if (defense) return 'self:defense:' + defense[1] + ':rank';
  const skill = skillRank.exec(path);
  if (skill && skillNames.has(skill[1])) return 'self:skill:' + skill[1] + ':rank';
  const ability = abilities.exec(path);
  if (ability) return 'self:ability:' + ability[1] + ':mod';
  throw Error('unsupported-formula-path');
}

/** Fact keys a compiled formula reads, for admission against a consumer's
 * guaranteed fact domain. Throws on unsupported syntax or paths. */
export function formulaFacts(input: unknown): string[] {
  const keys = new Set<string>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as Record<string, unknown>;
    if (typeof n.fact === 'string') keys.add(n.fact);
    for (const child of [...(Array.isArray(n.args) ? n.args : []), ...(n.test && typeof n.test === 'object' ? (n.test as {args?:unknown[]}).args ?? [] : [])]) walk(child);
  };
  if (typeof input === 'number' || typeof input === 'string') walk(compileFoundryFormula(input));
  else if (input && typeof input === 'object' && !Array.isArray(input) && Array.isArray((input as {brackets?:unknown}).brackets)) {
    const {field, brackets} = input as {field?: unknown; brackets: unknown[]};
    keys.add(factName(typeof field === 'string' ? field : '@actor.level'));
    for (const row of brackets) {
      const value = row && typeof row === 'object' ? (row as {value?: unknown}).value : undefined;
      if (typeof value !== 'number' && typeof value !== 'string') throw Error('invalid-bracket');
      walk(compileFoundryFormula(value));
    }
  } else throw Error('invalid-formula');
  return [...keys].sort();
}

/** Parse the pinned arithmetic subset into the same serializable AST used by
 * owned modifiers. Compilation never evaluates source code or reads live state. */
export function compileFoundryFormula(input: string | number): Expression {
  if (typeof input === 'number' && Number.isSafeInteger(input)) return {constant:input};
  if (typeof input !== 'string' || input.length > 1024) throw Error('invalid-formula');
  const source = input.trim();
  const token = /\s*(@[a-zA-Z0-9_.]+|[a-z]+|\d+(?:\.\d+)?|>=|<=|==|[-+*/(),?:<>=])/y;
  const tokens: string[] = [];
  while (token.lastIndex < source.length) {
    const match = token.exec(source);
    if (!match || tokens.length >= 128) throw Error('invalid-formula-token');
    tokens.push(match[1]);
  }
  let pos = 0;
  function take(t: string) {
    if (tokens[pos] !== t) return false;
    pos++;
    return true;
  }
  function expect(t: string) {
    if (!take(t)) throw Error('invalid-formula-syntax');
  }
  function condition(): Test[] {
    const name = tokens[pos++];
    if (name !== 'btwn' && !functions.has(name as Test['operator'])) throw Error('unsupported-comparison');
    expect('(');
    const left = expression();
    expect(',');
    const right = expression();
    if (name !== 'btwn') {
      expect(')');
      return [{operator:name as Test['operator'],args:[left,right]}];
    }
    expect(',');
    const high = expression();
    expect(')');
    return [{operator:'gte',args:[left,right]},{operator:'lte',args:[left,high]}];
  }
  function atom(): Expression {
    if (take('-')) return {op:'negate',args:[atom()]};
    if (take('+')) return atom();
    if (take('(')) {
      const result = expression();
      expect(')');
      return result;
    }
    const name = tokens[pos++];
    if (!name) throw Error('missing-operand');
    if (name.startsWith('@')) return {fact:factName(name)};
    if (/^\d/.test(name)) {
      const constant = Number(name);
      if (!Number.isFinite(constant) || constant > Number.MAX_SAFE_INTEGER) throw Error('invalid-constant');
      return {constant};
    }
    expect('(');
    if (name === 'ternary') {
      const operator = tokens[pos++] as Test['operator'];
      if (!functions.has(operator)) throw Error('unsupported-comparison');
      expect('(');
      const left = expression();
      expect(',');
      const right = expression();
      expect(')');
      expect(',');
      const yes = expression();
      expect(',');
      const no = expression();
      expect(')');
      return {op:'ternary',test:{operator,args:[left,right]},args:[yes,no]};
    }
    if (name === 'match') {
      // The first case that holds gives the value; a last plain value is the
      // default. With no default and no match the formula adds nothing.
      const cases: {tests:Test[];value:Expression}[] = [];
      let fallback: Expression = {constant:0};
      do {
        if (tokens[pos] !== 'when') {
          fallback = expression();
          break;
        }
        pos++;
        expect('(');
        const tests = condition();
        expect(',');
        cases.push({tests,value:expression()});
        expect(')');
      } while (take(','));
      expect(')');
      if (!cases.length) throw Error('invalid-formula-syntax');
      return cases.reduceRight<Expression>((rest,c)=>
        c.tests.reduceRight<Expression>((yes,test)=>({op:'ternary',test,args:[yes,rest]}),c.value),fallback);
    }
    const first = expression();
    if (name === 'floor' || name === 'ceil' || name === 'abs') {
      expect(')');
      return {op:name,args:[first]};
    }
    if (name === 'clamp') {
      // Foundry Math.clamp(num, min, max) = min(max(num, min), max).
      expect(',');
      const low = expression();
      expect(',');
      const high = expression();
      expect(')');
      return {op:'min',args:[{op:'max',args:[first,low]},high]};
    }
    if (name !== 'min' && name !== 'max') throw Error('unsupported-function');
    expect(',');
    let result: Expression = {op:name,args:[first,expression()]};
    while (take(',')) result = {op:name,args:[result,expression()]};
    expect(')');
    return result;
  }
  function product(): Expression {
    let left = atom();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      left = {op:tokens[pos++] === '*' ? 'multiply' : 'divide',args:[left,atom()]};
    }
    return left;
  }
  function sum(): Expression {
    let left = product();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      left = {op:tokens[pos++] === '+' ? 'add' : 'subtract',args:[left,product()]};
    }
    return left;
  }
  function expression(): Expression {
    const left = sum();
    const operator = comparisons.get(tokens[pos]);
    if (!operator) return left;
    pos++;
    const right = sum();
    expect('?');
    const yes = expression();
    expect(':');
    return {op:'ternary',test:{operator,args:[left,right]},args:[yes,expression()]};
  }
  const result = expression();
  if (pos !== tokens.length) throw Error('trailing-formula-input');
  return result;
}

function record(value:unknown, allowed:readonly string[]): value is Record<string,unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(key=>allowed.includes(key));
}

/** Inclusive Foundry brackets. Preflight every value even when its range
 * is inactive. Gaps, overlapping ranges and missing inputs never default to 0. */
export function resolveFoundryFormula(input:unknown, facts:Facts): ContextualNumberResult {
  function scalar(value:unknown):number {
    if (typeof value !== 'string' && typeof value !== 'number') throw Error('invalid-formula');
    const result = evaluateNumericFacts(compileFoundryFormula(value),facts);
    if (!result.ok) throw Error(result.reason);
    return result.value;
  }
  try {
    if (typeof input === 'number' || typeof input === 'string') return {ok:true,value:scalar(input)};
    if (!record(input,['field','brackets']) || !Array.isArray(input.brackets) ||
        !input.brackets.length || input.brackets.length > 64) throw Error('invalid-brackets');
    const field = Object.hasOwn(input,'field') ? input.field : '@actor.level';
    if (typeof field !== 'string') throw Error('invalid-bracket-field');
    const key = factName(field);
    const index = Object.hasOwn(facts,key) ? facts[key] : undefined;
    if (typeof index !== 'number' || !Number.isSafeInteger(index)) throw Error('missing-bracket-fact');
    let previous: number | undefined, selected: number | undefined;
    for (const row of input.brackets) {
      if (!record(row,['start','end','value']) || !Object.hasOwn(row,'value')) throw Error('invalid-bracket');
      const start = Object.hasOwn(row,'start') ? row.start : Number.MIN_SAFE_INTEGER;
      const end = Object.hasOwn(row,'end') ? row.end : Number.MAX_SAFE_INTEGER;
      if (typeof start !== 'number' || typeof end !== 'number' || !Number.isSafeInteger(start) ||
          !Number.isSafeInteger(end) || start > end || (previous !== undefined && start <= previous))
        throw Error('invalid-bracket-range');
      previous = end;
      const value = scalar(row.value);
      if (index >= start && index <= end) selected = value;
    }
    if (selected === undefined) throw Error('unmatched-bracket');
    return {ok:true,value:selected};
  } catch (error) {
    return {ok:false,reason:error instanceof Error ? error.message : 'invalid-formula'};
  }
}
