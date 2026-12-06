/** Standalone feat-type documents supported by the independently reviewed
 * intrinsic acquisition contract. This is identity validation, not a grant,
 * class-level eligibility decision, or proof of runtime ownership. */
export function isStandaloneFeatSourceId(id:unknown):id is string {
 return typeof id==='string'&&/^(?:feats|class-features|ancestry-features):[A-Za-z0-9_-]+$/.test(id);
}
