import assert from 'node:assert/strict';
export type ScopedCheck={id:string;scope:string;test:string;sourceFile:string;ruleIds?:string[];variants?:number[]};
export type BlockedScope={id:string;scope:string;test:string;sourceFile:string;reason:string;variants?:number[]};
export async function collectBuilderJourneys(docs:ReadonlyMap<string,{file:string}>,scopedChecks:ScopedCheck[],blockedScopes:BlockedScope[]){
 // Independent real-builder journeys only export after every assertion passes.
 // Keep scope distinct from the synthetic caster/outcome fixtures above.
 const {publishedPreparedSpellChecks}=await import('./integration-published-prepared-spells');
 const {publishedStrikeChecks,publishedStrikeBlockers}=await import('./integration-published-strikes');
 const {overlapSpellCheck}=await import('./integration-overlapping-spells');
 const {wornOverlapChecks,wornOverlapBlockers}=await import('./integration-worn-statistic-ownership');
 const {cantripChecks,cantripBlockers}=await import('./integration-published-cantrips');
 for(const check of [...publishedPreparedSpellChecks,...publishedStrikeChecks,overlapSpellCheck,...wornOverlapChecks,...cantripChecks]){
  assert.equal(docs.get(check.id)?.file,check.sourceFile);
  scopedChecks.push(check);
 }
 for(const blocker of [...publishedStrikeBlockers,...wornOverlapBlockers,...cantripBlockers]){
  assert.equal(docs.get(blocker.id)?.file,blocker.sourceFile);
  blockedScopes.push(blocker);
 }
 
}
