# Grouped effect lifecycle contract

A group is one activated effect occurrence, not a spell definition. Use a unique durable group ID, caster/owner ID and reviewed source ID. The group has one shared duration and a list of exact member references, each keyed by subsystem kind, affected entity and occurrence ID. No component can belong to two groups.

- Register the group and its actual applied members atomically in the action transaction.
- Append later members (e.g. new sustained or aura recipients) without changing the duration.
- Detach an independently removed member from the group.
- Advance the shared duration using authoritative turn, elapsed time, preparation or encounter events; expired groups emit exact cleanup intents.
- Sustain and Dismiss use the previously merged action settlement contract. On removal the group emits cleanup intents for remaining members only. Unrelated applications of the same spell or condition are unaffected.
- Manual removal requires exact group and owner identity. A source name/ID is never enough.

Each cleanup intent includes group ID, owner, source, reason and copied exact member references. The receiving transaction must resolve references against its own authoritative state, apply cleanup and persist the updated groups atomically. Do not interpret a condition name or entire actor as an occurrence. An already-ended member must be safe to remove without side effects. Invalid, duplicated or multiply-owned references fail closed. Keep registration and cleanup under the same checkpoint/replay contract as the originating action.

This batch adds the pure group registry, duration sweep and Sustain/Dismiss integration, not a live Combatant schema or automatic condition removal. Live condition occurrence IDs, linked actor creation/removal, shared game-time dispatch, and transactional integration remain prerequisites. Do not claim source-independent live condition expiry, summon cleanup or aura departure from these functions alone. Temporary immunity is separate: dismissal must not erase immunity already acquired by another creature.

Regression cases: tests/rules-effects-lifecycle.test.ts. Require rules and app CI before merge.
