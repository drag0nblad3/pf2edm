import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export const suite = JSON.parse(readFileSync(new URL('./fixtures/rules/agent-e-events.json', import.meta.url), 'utf8'));

// Adapter takes input only, never the answer key. Every expected field must be observed.
export async function runAgentEFixtures(resolve, register = test) {
  for (const {id, scenario, input, expect} of suite.fixtures) {
    register(id + ': ' + scenario, async () => {
      const actual = await resolve(structuredClone(input), id);
      assert.ok(actual && typeof actual === 'object', 'adapter must return observed state');
      for (const [field, value] of Object.entries(expect)) {
        assert.ok(Object.hasOwn(actual, field), id + ' missing observation: ' + field);
        assert.deepStrictEqual(actual[field], value, id + ' ' + field);
      }
    });
  }
}

test('Agent E fixture integrity (not resolver verification)', () => {
  assert.equal(suite.version, 1);
  const ids = new Set();
  for (const fixture of suite.fixtures) {
    assert.match(fixture.id, /^E[0-9]{2}$/);
    assert.ok(!ids.has(fixture.id), 'duplicate ' + fixture.id);
    ids.add(fixture.id);
    assert.ok(suite.sources[fixture.source]?.startsWith('https://'));
    assert.ok(fixture.scenario.length > 0);
    assert.ok(Object.keys(fixture.input).length > 0);
    assert.ok(Object.keys(fixture.expect).length > 0);
  }
  assert.ok(ids.size >= 30);
});

test('fixture harness rejects missing and wrong observations', async () => {
  const cases = [];
  await runAgentEFixtures(async () => ({}), (_, callback) => cases.push(callback));
  assert.equal(cases.length, suite.fixtures.length);
  await assert.rejects(cases[0](), /missing observation/);
  const wrong = [];
  await runAgentEFixtures(async () => ({actionsRemaining: 999}), (_, callback) => wrong.push(callback));
  await assert.rejects(wrong[0](), /actionsRemaining/);
});
