import {liveCode} from './live-code';
import {buildOptionSupport} from './rules';

export const optionSupport = (root: string, bundles: readonly string[]) => buildOptionSupport(root, liveCode(bundles));
