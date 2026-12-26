import type {CombatCompletionPayload} from '../rules/integration/encounterSettlement';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** What a fight leaves behind for the party alone. Guests go home, so nothing
 * keyed by one of them reaches the session. */
export function withoutGuests(payload:CombatCompletionPayload,guestIds:readonly string[]):CombatCompletionPayload{
 if(!guestIds.length)return payload;
 const gone=new Set(guestIds);
 return Object.fromEntries(Object.entries(payload).map(([key,value])=>[key,record(value)?Object.fromEntries(Object.entries(value).filter(([id])=>!gone.has(id))):value])) as unknown as CombatCompletionPayload;
}

/** Is this fighter a friend the game runs, rather than one of the players' heroes? */
export const isEncounterGuest = (
  encounter: { guests?: readonly { id: string }[] },
  fighter: { sourceCharacterId?: string } | undefined,
): boolean => !!fighter?.sourceCharacterId && !!encounter.guests?.some((guest) => guest.id === fighter.sourceCharacterId);
