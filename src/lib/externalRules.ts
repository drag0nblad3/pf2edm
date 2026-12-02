import type { CharacterSheet, ExternalRuleRequest, ImportedFeat, SpellEntry } from '../types/pf2e';

const key = (s: string) => s.trim().toLowerCase();
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const spellMatches = (s: SpellEntry, r: ExternalRuleRequest) => key(s.name) === key(r.name) && s.rank === r.rankOrLevel && s.tradition === r.tradition;
const featMatches = (f: ImportedFeat, r: ExternalRuleRequest) => key(f.name) === key(r.name) && f.level === r.rankOrLevel;
const allSpells = (pc: CharacterSheet) => [...pc.spellcasters.flatMap(c => c.spells), ...pc.focusSpells];
export function pendingExternalRules(pc: CharacterSheet): ExternalRuleRequest[] {
  return (pc.externalRuleRequests ?? []).filter(r => r.kind === 'spell'
    ? allSpells(pc).some(s => spellMatches(s, r) && s.ruleStatus === 'custom')
    : pc.feats.some(f => featMatches(f, r) && f.ruleStatus === 'custom'));
}

export function queueExternalRule(pc: CharacterSheet, kind: 'spell' | 'feat', item: SpellEntry | ImportedFeat): CharacterSheet {
  const request: ExternalRuleRequest = {
    requestId: crypto.randomUUID(), kind, name: item.name,
    rankOrLevel: kind === 'spell' ? (item as SpellEntry).rank : (item as ImportedFeat).level,
    tradition: kind === 'spell' ? (item as SpellEntry).tradition : undefined,
    requestedAt: new Date().toISOString(),
  };
  const pending = pendingExternalRules(pc);
  const exists = pending.find(r => r.kind === request.kind && key(r.name) === key(request.name) && r.rankOrLevel === request.rankOrLevel && r.tradition === request.tradition);
  return { ...pc, externalRuleRequests: exists ? pending.filter(r => r.requestId !== exists.requestId) : [...pending, request] };
}

export function buildExternalRulesExport(roster: CharacterSheet[]) {
  return {
    format: 'wayfinder-rule-requests-v1',
    instructions: 'Use verified PF2e Remaster rules and cite a source per result. Never invent damage or effects. Return JSON {format:"wayfinder-rule-results-v1",results:[{requestId,characterId,source,patch}]} with exact IDs. Spell patch fields: actions (1,2,3,variable,reaction,free), targetType, rangeFt, areaRadiusFt, saveType, isSpellAttack, damageFormula, healFormula, damageType, description. Feat patch fields: actions (1,2,3,reaction,free,passive), summary. Unsupported effects remain manual; omit any guessed fields and explain the limitation in description/summary. Return only verified requests.',
    requests: roster.flatMap(pc => pendingExternalRules(pc).map(r => ({ ...r, characterId: pc.id, characterName: pc.name, className: pc.className, sourceContext: r.kind === 'spell' ? allSpells(pc).find(s => spellMatches(s,r))?.sourceBook : pc.feats.find(f => featMatches(f,r))?.sourceBook }))),
  };
}

export function externalRulesHandoff(roster: CharacterSheet[]) {
  return ['## External Rules Adjudication Requests', '~~~json', JSON.stringify(buildExternalRulesExport(roster), null, 2), '~~~', ''];
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 4000) throw new Error('Invalid '+field);
  return value.trim();
}
function numberField(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 10000) throw new Error('Invalid '+name);
  return v;
}
function formula(v: unknown): string | undefined {
  if (v === undefined || v === '') return undefined;
  if (typeof v !== 'string' || !/^(?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4})(?:\s*[+-]\s*\d{1,4})?$/i.test(v)) throw new Error('Unsupported dice formula; adjudicate manually.');
  return v;
}
export function applyExternalRuleResults(pc: CharacterSheet, raw: string, allowNoMatch = false): {character: CharacterSheet; applied: number} {
  const data: unknown = JSON.parse(raw.trim().replace(/^~~~json\s*|^```json\s*/i,'').replace(/(?:~~~|```)$/,'').trim());
  if (!isRecord(data) || data.format !== 'wayfinder-rule-results-v1' || !Array.isArray(data.results) || data.results.length > 500) throw new Error('Expected a wayfinder-rule-results-v1 JSON packet.');
  let character = pc, applied = 0;
  const pending = pendingExternalRules(pc);
  const done = new Set<string>();
  for (const result of data.results) {
    if (!isRecord(result) || result.characterId !== pc.id) continue;
    const req = pending.find(r => r.requestId === result.requestId);
    if (!req || done.has(req.requestId)) continue;
    const source = requiredText(result.source, 'source');
    if (!isRecord(result.patch)) throw new Error('Missing rule patch for '+req.name);
    const p = result.patch;
    if (req.kind === 'spell') {
      const actions = p.actions;
      if (actions !== 1 && actions !== 2 && actions !== 3 && actions !== 'variable' && actions !== 'reaction' && actions !== 'free') throw new Error('Invalid spell actions');
      const targets = ['singleEnemy','singleAlly','self','aoeBurst','aoeCone','aoeLine','multiEnemy','emanation','utility'];
      if (typeof p.targetType !== 'string' || !targets.includes(p.targetType)) throw new Error('Invalid target type');
      if (p.saveType !== undefined && !['fortitude','reflex','will'].includes(String(p.saveType))) throw new Error('Invalid save type');
      if (p.isSpellAttack !== undefined && typeof p.isSpellAttack !== 'boolean') throw new Error('Invalid spell attack flag');
      const damageFormula = formula(p.damageFormula), healFormula = formula(p.healFormula);
      if (damageFormula && !p.damageType) throw new Error('Damage requires a type');
      const patch: Partial<SpellEntry> = {
        actions, targetType: p.targetType as SpellEntry['targetType'], rangeFt: numberField(p.rangeFt,'range'),
        areaRadiusFt: p.areaRadiusFt === undefined ? undefined : numberField(p.areaRadiusFt,'area'),
        saveType: p.saveType as SpellEntry['saveType'], isSpellAttack: p.isSpellAttack === true,
        damageFormula, healFormula, damageType: p.damageType === undefined ? undefined : requiredText(p.damageType,'damage type'),
        description: requiredText(p.description,'description')+' [Source: '+source+']', ruleStatus: 'resolved', manualOnly: false,
      };
      const update = (s: SpellEntry) => spellMatches(s, req) && s.ruleStatus === 'custom' ? { ...s, ...patch } : s;
      character = { ...character, spellcasters: character.spellcasters.map(c => ({ ...c, spells: c.spells.map(update) })), focusSpells: character.focusSpells.map(update) };
    } else {
      const actions = p.actions;
      if (actions !== 1 && actions !== 2 && actions !== 3 && actions !== 'reaction' && actions !== 'free' && actions !== 'passive') throw new Error('Invalid feat actions');
      const summary = requiredText(p.summary,'summary')+' [Source: '+source+']';
      // Feats are deliberately manual unless supported by a built-in rules implementation.
      character = { ...character, feats: character.feats.map(f => featMatches(f,req) && f.ruleStatus === 'custom' ? { ...f, actions, summary, ruleStatus: 'resolved' as const, combatActionKey: actions === 'passive' ? undefined : 'custom_active' as const, customRule: actions === 'passive' ? undefined : { actions, rollType: 'none' as const, notes: summary } } : f) };
    }
    done.add(req.requestId); applied++;
  }
  if (!applied) {
    if (allowNoMatch) return {character:pc,applied:0};
    throw new Error('No matching pending requests for this character.');
  }
  return {character: {...character, externalRuleRequests: pending.filter(r=>!done.has(r.requestId))}, applied};
}
