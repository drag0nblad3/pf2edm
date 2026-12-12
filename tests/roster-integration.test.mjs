import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const roster = readFileSync(new URL('../src/components/RosterManager.tsx', import.meta.url),'utf8');
assert.match(roster, /sheetTab === 'inventory' && <RosterInventoryPanel/);
assert.match(roster, /sheetTab === 'build' && <RosterBuildHistoryPanel/);
assert.doesNotMatch(roster, /<RosterInventory character=/);
// Roster facts are persisted snapshots, not encounter-authoritative results.
const facts = readFileSync(new URL('../src/components/RosterCharacterFacts.tsx', import.meta.url),'utf8');
assert.match(facts, /selector \+ ' recorded total'/);
assert.doesNotMatch(facts, /selector \+ ' live total'/);
assert.match(facts, /may be stale/);
const companions = readFileSync(new URL('../src/components/RosterCompanionsPanel.tsx', import.meta.url),'utf8');
assert.match(companions, /<CompanionSheetFields companion=\{comp\} owner=\{selected\}/);
console.log('Roster integration wiring passed');
