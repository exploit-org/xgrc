import type { RecoveryResult, SystemRecovery, SystemRestorePoint, RestoreTarget, SystemImpact, SystemSummary } from '../../../src/model/api.gen.ts';
import { minutesBetween } from '../../../src/util/moment.ts';
import type { States } from './states.ts';

const MINUTE = 60_000;
const YEAR_DAYS = 365;
const DAY = 86_400_000;
const RESTORE_TEST = 'restore-test';

/** Answers count for a year. */
export function isCurrent(answeredAt: string, now: number): boolean {
  return now - Date.parse(answeredAt) < YEAR_DAYS * DAY;
}

const fits = (value: number | null, limit: number | null | undefined) => (value === null || limit === null || limit === undefined ? null : value <= limit);

/** What was measured for a system: the last restore test, the last outage, and the age of its worst database. */
export function recoveryOf(states: States, id: string): SystemRecovery {
  const { impact, needs } = states.company.systems.get(id);

  return {
    lastTest: lastTestOf(states, id, impact),
    lastOutage: lastOutageOf(states, id, impact),
    restorePoint: restorePointOf(states, id, impact),
    needs: needs.map((other) => {
      const { name, impact: own } = states.company.systems.get(other);

      return { id: other, name, rtoMinutes: own?.rtoMinutes ?? null, fits: own && impact ? own.rtoMinutes <= impact.rtoMinutes : null };
    })
  };
}

function lastTestOf({ company, now }: States, id: string, impact: SystemImpact | null): RecoveryResult | null {
  for (const { doneAt, restores } of company.tasks.get(RESTORE_TEST)?.completions ?? []) {
    const own = restores.find(({ systemId }) => systemId === id);

    if (own) return { at: doneAt, current: isCurrent(doneAt, now), recoveryMinutes: own.recoveryMinutes, lossMinutes: own.lossMinutes, recoveryFits: fits(own.recoveryMinutes, impact?.rtoMinutes), lossFits: fits(own.lossMinutes, impact?.rpoMinutes), taskId: RESTORE_TEST, incidentId: null };
  }

  return null;
}

function lastOutageOf({ company, now }: States, id: string, impact: SystemImpact | null): RecoveryResult | null {
  const outages = [...company.incidents.incidents.values()].filter(({ systems, times }) => systems.includes(id) && times.stopped !== null && times.restored !== null);
  const last = outages.toSorted((a, b) => b.times.restored!.localeCompare(a.times.restored!))[0];

  if (!last) return null;

  const { stopped, restored, dataLostSince } = last.times;
  const recoveryMinutes = minutesBetween(stopped!, restored!);
  const lossMinutes = dataLostSince ? minutesBetween(dataLostSince, stopped!) : null;

  return { at: restored!, current: isCurrent(restored!, now), recoveryMinutes, lossMinutes, recoveryFits: fits(recoveryMinutes, impact?.rtoMinutes), lossFits: fits(lossMinutes, impact?.rpoMinutes), taskId: null, incidentId: last.id };
}

/** A database without a working backup has no restore point at all. The others were read a few minutes ago. */
function restorePointOf(states: States, id: string, impact: SystemImpact | null): SystemRestorePoint | null {
  const databases = (states.assetsBySystem().get(id) ?? []).filter(({ types, state, retired }) => types.includes('DATABASE') && state !== 'GONE' && !retired);

  if (databases.length === 0) return null;

  const broken = databases.find(({ controls }) => controls['operations.backups']?.status === 'BROKEN');
  const unseen = databases.filter(({ controls }) => !['PROVEN', 'BROKEN'].includes(controls['operations.backups']?.status ?? 'UNKNOWN'));
  const { id: assetId, name: assetName } = broken ?? unseen[0] ?? databases[0]!;

  if (broken) return { state: 'NONE', at: null, stopped: false, assetId, assetName, fits: impact?.rebuildable ? null : false, unknown: unseen.length };
  if (unseen.length > 0) return { state: 'UNKNOWN', at: null, stopped: false, assetId, assetName, fits: null, unknown: unseen.length - 1 };

  return { state: 'KNOWN', at: new Date(states.now - 7 * MINUTE).toISOString(), stopped: false, assetId, assetName, fits: fits(7, impact?.rpoMinutes), unknown: 0 };
}

/** What is missing or too slow, the worst first. Outside of the audit scope nobody asks. */
export function gapsOf(states: States, id: string): SystemSummary['recoveryGaps'] {
  const { impact, audited } = states.company.systems.get(id);

  if (!audited) return [];
  if (!impact) return ['NOT_ANSWERED'];

  const { lastTest, lastOutage, restorePoint, needs } = recoveryOf(states, id);
  const latest = [lastTest, lastOutage].filter((item) => item !== null).toSorted((a, b) => b.at.localeCompare(a.at))[0];
  // An outage alone says nothing about backups. One in which data was restored does.
  const isProven = [lastTest, lastOutage?.lossMinutes === null ? null : lastOutage].some((item) => item?.current);
  const isCritical = states.systemImportance(id).importance === 'CRITICAL';
  const gaps = [
    ['OUTDATED', !isCurrent(impact.answeredAt, states.now)],
    ['NOT_TESTED', isCritical && !impact.rebuildable && !isProven],
    ['TOO_SLOW', latest?.recoveryFits === false],
    ['LOSS_TOO_LARGE', !impact.rebuildable && (latest?.lossFits === false || restorePoint?.fits === false)],
    ['NEED_TOO_SLOW', needs.some((item) => item.fits === false)]
  ] as const;

  return gaps.filter(([, holds]) => holds).map(([code]) => code);
}

const LEVELS = ['CRITICAL', 'IMPORTANT', 'BASIC', 'NOT_RATED'];

export function restoreTargets(states: States, taskId: string): readonly RestoreTarget[] {
  if (taskId !== RESTORE_TEST) return [];

  return states.company.systems
    .all()
    .filter(({ state }) => !state.closed && state.audited && state.impact !== null && !state.impact.rebuildable)
    .map(({ id, state }) => ({ systemId: id, systemName: state.name, importance: states.systemImportance(id).importance, rtoMinutes: state.impact!.rtoMinutes, rpoMinutes: state.impact!.rpoMinutes, testedAt: lastTestOf(states, id, state.impact)?.at ?? null }))
    .toSorted((a, b) => LEVELS.indexOf(a.importance) - LEVELS.indexOf(b.importance));
}
