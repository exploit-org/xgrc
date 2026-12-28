import { API } from '../constant/api.ts';
import { method as methodSchema, type Method, type MethodChange } from '../model/api.gen.ts';
import { amend } from './amend.ts';

export function toMethodChange({ risksToRateAgain: _again, waiting: _waiting, decider, classes, ...change }: Method): MethodChange {
  return { ...change, classes: classes.map(({ id, name, importance }) => ({ id, name, importance })), replacedClasses: [], decider: decider && { personId: decider.personId, name: decider.name } };
}

export function changeMethod(method: Method, change: Partial<MethodChange>): Promise<Method | null> {
  return amend({ path: API.method, schema: methodSchema, current: toMethodChange(method), change, toChange: toMethodChange });
}
