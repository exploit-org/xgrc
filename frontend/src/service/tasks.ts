import { API } from '../constant/api.ts';
import { taskDetail, type Task, type TaskChange, type TaskDetail } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';

function toTaskChange({ revision, title, ownOwner, intervalMonths, dueBy, closed }: Task): TaskChange {
  return { revision, title, owner: ownOwner && { personId: ownOwner.personId, name: ownOwner.name }, intervalMonths, dueBy, closed };
}

export function changeTask(task: Task, change: Partial<TaskChange>): Promise<TaskDetail | null> {
  return amend({ path: itemPath(API.tasks, task.id), schema: taskDetail, current: toTaskChange(task), change, toChange: ({ task: latest }) => toTaskChange(latest) });
}
