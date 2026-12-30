import { aiText } from './ai.ts';
import { assetsText } from './assets.ts';
import { coreText } from './core.ts';
import { areasText } from './areas.ts';
import { accessText } from './access.ts';
import { approvalsText } from './approvals.ts';
import { auditText } from './audit.ts';
import { filesText, incidentsText } from './incidents.ts';
import { pasteText } from './paste.ts';
import { peopleText } from './people.ts';
import { policiesText } from './policies.ts';
import { recoveryText, reviewsText } from './recovery.ts';
import { risksText } from './risks.ts';
import { sourcesText } from './sources.ts';
import { tasksText } from './tasks.ts';
import { vendorsText } from './vendors.ts';
import { workText } from './work.ts';

/** Every text of the interface. */
export const text = { ...coreText, ...areasText, assets: assetsText, vendors: vendorsText, ...workText, ...sourcesText, ...peopleText, ...auditText, ...risksText, ...tasksText, ...recoveryText, ...reviewsText, ...filesText, ...incidentsText, ...policiesText, ...pasteText, ...approvalsText, ...accessText, ...aiText };

export type Dictionary = typeof text;
