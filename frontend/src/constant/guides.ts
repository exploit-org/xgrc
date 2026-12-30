/**
 * The guides that come with the server: every file in `docs`, and the README of every folder in `deploy`. A test compares the
 * list with the files.
 */
export const GUIDES = [
  'ai', 'applications', 'audit', 'audit-preparation', 'catalog', 'evidence-format', 'findings', 'getting-started', 'incidents', 'installation', 'people', 'personal-data', 'policies', 'risks', 'roles', 'security', 'systems', 'tasks', 'vendors',
  'app', 'aws', 'azure', 'devices', 'directory', 'gcp', 'github', 'gitlab', 'linux', 'oci', 'tickets-github', 'tickets-gitlab'
] as const;
export type GuideName = (typeof GUIDES)[number];
/** Where one of them helps: the part of it, by the name that its heading has in a link. */
export type GuidePlace = { readonly name: GuideName; readonly part?: string };

export const AI_GUIDE: GuidePlace = { name: 'ai', part: 'turn-it-on' };
/** For whoever connects an application. */
export const APPLICATION_GUIDE: GuidePlace = { name: 'app', part: 'check-and-connect' };
/** For whoever develops one. */
export const DEVELOPER_GUIDE: GuidePlace = { name: 'applications' };

const GUIDE_FILES = '/guides';

export const guideFile = (name: string) => `${GUIDE_FILES}/${name}.md`;
export const moduleFile = (cloud: string) => `${GUIDE_FILES}/xgrc-collector-${cloud}.zip`;
