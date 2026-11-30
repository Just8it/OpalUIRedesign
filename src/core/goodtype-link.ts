/* ━━ Goodtype hand-off link, contract v1 ━━━━━━━━━━━━━━━━━━━━━━━━
 * Shared with Goodtype (local notebook app):
 *   goodtype://import?v=1&file=<id>.pdf&course=<courseId>&courseTitle=<text>
 *                    &title=<text>&category=<cat>&item=<n>
 * Pure: no browser APIs except the random source handed to newHandoffId.
 * Only these fields leave the extension; no OPAL URL, session or index data.
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

import type { EntryCategory } from '../course/find/types.ts';

export const GOODTYPE_LINK_VERSION = 1;
export const GOODTYPE_MAX_LINK = 2000;
export const GOODTYPE_MAX_TEXT = 200;
const ID = /^[0-9a-f]{16}$/;

export type GoodtypeCategory = 'lecture' | 'exercise' | 'solution' | 'exam' | 'other';

export interface GoodtypeLinkInput {
    /** 16 lowercase hex chars from newHandoffId(). */
    id: string;
    /** OPAL course id (digits of RepositoryEntry/<n>). */
    courseId: string;
    courseTitle: string;
    title: string;
    category?: EntryCategory;
    item?: number;
}

/** 16 random lowercase hex chars, new for every send. */
export function newHandoffId(random: (bytes: Uint8Array) => Uint8Array = b => crypto.getRandomValues(b)): string {
    return Array.from(random(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
}

/** EntryCategory as Goodtype knows it; video and unknown values are left out. */
export function goodtypeCategory(category: EntryCategory | undefined): GoodtypeCategory | undefined {
    return category === 'lecture' || category === 'exercise' || category === 'solution' || category === 'exam' || category === 'other' ? category : undefined;
}

/** Truncate by code point so a surrogate pair is never split. */
function clip(text: string, max = GOODTYPE_MAX_TEXT): string {
    const chars = Array.from(text.trim());
    return chars.length > max ? chars.slice(0, max).join('') : chars.join('');
}

/** Builds the v1 link. Throws on an invalid id or course id; optional params are dropped when empty.
 *  Titles are shortened further (never below 1 char) if the whole link would exceed 2000 chars. */
export function buildGoodtypeLink(input: GoodtypeLinkInput): string {
    if (!ID.test(input.id)) throw new Error('Goodtype: invalid hand-off id');
    if (!/^\d+$/.test(input.courseId)) throw new Error('Goodtype: invalid course id');
    const category = goodtypeCategory(input.category);
    const item = typeof input.item === 'number' && Number.isInteger(input.item) && input.item >= 0 && input.item <= 9999 ? input.item : undefined;
    const build = (courseTitle: string, title: string) => {
        const params: [string, string | number | undefined][] = [
            ['v', GOODTYPE_LINK_VERSION],
            ['file', `${input.id}.pdf`],
            ['course', input.courseId],
            ['courseTitle', courseTitle],
            ['title', title],
            ['category', category],
            ['item', item],
        ];
        return 'goodtype://import?' + params
            .filter((p): p is [string, string | number] => p[1] !== undefined && p[1] !== '')
            .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
            .join('&');
    };
    let courseTitle = clip(input.courseTitle);
    let title = clip(input.title);
    let link = build(courseTitle, title);
    // Heavily encoded text (umlauts become 6 chars) can pass the cap even at 200 chars each.
    while (link.length > GOODTYPE_MAX_LINK && (courseTitle.length > 1 || title.length > 1)) {
        const chars = (s: string) => Array.from(s);
        if (chars(courseTitle).length >= chars(title).length) courseTitle = chars(courseTitle).slice(0, -1).join('');
        else title = chars(title).slice(0, -1).join('');
        link = build(courseTitle, title);
    }
    return link;
}

/** True for a PDF: by extension, or by the URL's path ending in .pdf. */
export function isPdfFile(extension: string | undefined, url: string): boolean {
    if (extension?.toLowerCase() === 'pdf') return true;
    try { return /\.pdf$/i.test(new URL(url, 'https://bildungsportal.sachsen.de').pathname); } catch { return false; }
}

/** Digits of RepositoryEntry/<n> from an IndexNode courseId (a path) or a bare id. */
export function goodtypeCourseId(value: string): string | null {
    if (/^\d+$/.test(value)) return value;
    return /\/RepositoryEntry\/(\d+)(?:\/|$)/i.exec(value)?.[1] ?? null;
}
