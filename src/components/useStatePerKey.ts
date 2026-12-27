import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';

/** State kept apart for each key (usually a character id), so one character's search or filters never apply to another. */
export function useStatePerKey<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [byKey, setByKey] = useState<Readonly<Record<string, T>>>({});
  const read = (all: Readonly<Record<string, T>>) => (Object.hasOwn(all, key) ? all[key] : initial);
  const set = useCallback<Dispatch<SetStateAction<T>>>((next) => setByKey((all) => ({
    ...all, [key]: typeof next === 'function' ? (next as (previous: T) => T)(read(all)) : next,
  })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [read(byKey), set];
}
