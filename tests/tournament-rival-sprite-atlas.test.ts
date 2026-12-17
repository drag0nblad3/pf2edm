import assert from 'node:assert/strict';
import test from 'node:test';
import rivalsSpec from '../src/data/campaigns/fightin-round-the-world/rivals.json';
import {
  TOURNAMENT_RIVAL_SHEET_METADATA,
  TOURNAMENT_RIVAL_SHEET_ORDER,
  TOURNAMENT_RIVAL_SPRITE_LIST,
  TOURNAMENT_RIVAL_SPRITES,
  getRivalTeamSprites,
  isTournamentRivalSpriteId,
  parseTournamentRivalSpriteUri,
  tournamentRivalSpriteUri,
} from '../src/data/tournamentRivalSpriteMetadata';

test('tournament rival sprite atlas maps all 12 rival squads and all 48 fighters with zero overlap', () => {
  assert.equal(TOURNAMENT_RIVAL_SHEET_ORDER.length, 6);
  assert.equal(rivalsSpec.length, 12);
  assert.equal(TOURNAMENT_RIVAL_SPRITE_LIST.length, 48);

  const occupied = new Set<string>();
  for (const entry of TOURNAMENT_RIVAL_SPRITE_LIST) {
    assert.ok(isTournamentRivalSpriteId(entry.id), entry.id);
    assert.equal(TOURNAMENT_RIVAL_SPRITES[entry.id], entry);
    const sheet = TOURNAMENT_RIVAL_SHEET_METADATA[entry.sheetId];
    assert.ok(entry.col >= 0 && entry.col < sheet.cols, `col out of bounds for ${entry.id}`);
    assert.ok(entry.row >= 0 && entry.row < sheet.rows, `row out of bounds for ${entry.id}`);
    assert.ok(sheet.teamIds.includes(entry.teamId), `${entry.teamId} not listed on ${entry.sheetId}`);

    const key = `${entry.sheetId}:${entry.col},${entry.row}`;
    assert.ok(!occupied.has(key), `duplicate sheet cell ${key}`);
    occupied.add(key);

    const uri = tournamentRivalSpriteUri(entry.id);
    assert.equal(parseTournamentRivalSpriteUri(uri), entry.id);
  }
  assert.equal(occupied.size, 48);

  for (const team of rivalsSpec) {
    const teamSprites = getRivalTeamSprites(team.id);
    assert.equal(teamSprites.length, team.members.length, `member count mismatch for ${team.id}`);
    for (const member of team.members) {
      assert.ok(isTournamentRivalSpriteId(member.id), `missing sprite for ${team.id}/${member.id}`);
      const sprite = TOURNAMENT_RIVAL_SPRITES[member.id];
      assert.equal(sprite.teamId, team.id);
      assert.equal(sprite.name, member.name);
    }
  }

  for (const invalid of ['', 'sprite://rival/nope', 'sprite://rival/__proto__', 'sprite://companion/comp_med_wolf']) {
    assert.equal(parseTournamentRivalSpriteUri(invalid), undefined);
  }
});
