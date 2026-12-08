import test from 'node:test';
import assert from 'node:assert/strict';
import {readFrontierSeed} from '../tools/validate-frontier-seed.mjs';
import {auditFrontierProgression} from '../tools/audit-progression.mjs';
const [,,,o]=readFrontierSeed();
test('draft primary and shorter-quest paths reach level 20',()=>{const p=auditFrontierProgression([...o.opening,...o.sideOpportunities]);assert.ok(p.routes.every(r=>r.level===20));assert.ok(p.band.filter(b=>b.level<20).every(b=>b.afterSkippingLargest>=1000))});
