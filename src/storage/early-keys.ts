import { key } from './store.ts';

const bool = (name: string, fallback: boolean) =>
    key(name, () => fallback, v => typeof v === 'boolean' ? v : fallback);

/** Minimal key subset for document_start (early.ts) so it stays tiny and avoids pulling in domain normalizers. */
export const earlyKeys = {
    enabled: bool('opalRedesignEnabled', true),
    courseView: bool('opalCourseViewEnabled', false),
};
