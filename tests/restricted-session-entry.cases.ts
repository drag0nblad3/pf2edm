import assert from 'node:assert/strict';
import type {CharacterSheet,SpellcasterProfile} from '../src/types/pf2e';
import type {RestrictedSpellCampaignState} from '../src/lib/rules/integration/restrictedSpellJournal';
import {restoreRestrictedSessionCasters} from '../src/lib/rules/integration/restrictedSpellSession';

export function checkFreshRestrictedSession(campaign:RestrictedSpellCampaignState,wizard:CharacterSheet,spent:SpellcasterProfile[]){
 const fresh=restoreRestrictedSessionCasters(campaign,[wizard],undefined,'new-session');
 assert.ok(fresh.ok);
 assert.equal(fresh.party[0].spellcasters[0].slotsUsed[1],wizard.spellcasters[0].slotsUsed[1]);
 // A chapter entry inherits the committed resource expenditure.
 const sheet={...wizard,spellcasters:spent};
 const nextCampaign={...campaign,roster:campaign.roster.map(p=>p.id===sheet.id?sheet:p)};
 const next=restoreRestrictedSessionCasters(nextCampaign,[sheet],undefined,'new-session');
 assert.ok(next.ok);
 assert.equal(next.party[0].spellcasters[0].slotsUsed[1],1);
 assert.deepEqual(next.party[0].spellcasters[0].preparedSlots,sheet.spellcasters[0].preparedSlots);
}
