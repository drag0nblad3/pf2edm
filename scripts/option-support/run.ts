import {liveCode} from './live-code';
import {buildOptionSupport} from './rules';
import {BUILDER_CLASSES} from '../../src/lib/pf2eBuilderData';

export const optionSupport = (root: string, bundles: readonly string[]) => buildOptionSupport(root, liveCode(bundles));
/** Each class and the subclasses the builder offers for it, for scripts/query-classes.mjs. */
export const classOptions = () => Object.fromEntries(BUILDER_CLASSES.map((c) => [c.name, c.subclasses.filter(Boolean)]));
