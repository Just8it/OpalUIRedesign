/* ━━ "An Goodtype senden": content-script half ━━━━━━━━━━━━━━━━━━
 * One click sends one PDF: the background downloads it into
 * Downloads/Goodtype/<id>.pdf, and once that download has started this
 * script fires the goodtype:// link, still inside the click's user
 * activation. Goodtype waits for the file itself. The browser downloads
 * the file from OPAL with the existing session; the handoff itself is
 * local, without upload to a server, and the link carries only the
 * fields of contract v1 (src/core/goodtype-link.ts). Off unless switched
 * on with consent (and, on Firefox, the data-collection permission,
 * which the background enforces: content scripts cannot check it).
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

import { store } from './storage/store';
import { keys } from './storage/registry';
import { goodtypeEnabled } from './i18n/messages/pages';
import { materialTitle } from './course/material-title';
import { buildGoodtypeLink, goodtypeCourseId, newHandoffId, type GoodtypeLinkInput } from './core/goodtype-link';
import { isStableFileUrl } from './core/index-messages';

let active = false;
let watching = false;
const listeners = new Set<() => void>();

async function refresh(): Promise<void> {
    const [on, consent] = await Promise.all([store.get(keys.goodtypeHandoff), store.get(keys.goodtypeConsent)]);
    const next = goodtypeEnabled(on, consent);
    if (next === active) return;
    active = next;
    listeners.forEach(fn => fn());
}

/** Current state, kept in sync from storage; false until the first read finishes. */
export function goodtypeActive(): boolean {
    if (!watching) {
        watching = true;
        try {
            void refresh().catch(() => undefined);
            store.watch(keys.goodtypeHandoff, () => { void refresh().catch(() => undefined); });
            store.watch(keys.goodtypeConsent, () => { void refresh().catch(() => undefined); });
        } catch { /* extension context gone */ }
    }
    return active;
}

/** Calls `fn` whenever the feature turns on or off. Returns the unsubscribe. */
export function onGoodtypeChange(fn: () => void): () => void {
    goodtypeActive();
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

export interface GoodtypeSend extends Omit<GoodtypeLinkInput, 'id' | 'courseId'> {
    /** Stable OPAL file URL; used only for the browser's own download, never put in the link. */
    url: string;
    folderPath?: string[];
    /** RepositoryEntry id, or an IndexNode courseId path it is read from. */
    courseId: string;
}

/** Must be called from a click handler. Resolves once the link was fired, or with the error. */
export function sendToGoodtype(item: GoodtypeSend): Promise<{ ok: true } | { ok: false; error: string }> {
    return new Promise(resolve => {
        const courseId = goodtypeCourseId(item.courseId);
        if (!active || !courseId || !isStableFileUrl(item.url)) { resolve({ ok: false, error: 'not available' }); return; }
        const id = newHandoffId();
        let link: string;
        try { link = buildGoodtypeLink({ id, courseId, courseTitle: item.courseTitle, title: materialTitle(item.title, item.category, item.item, item.folderPath), category: item.category, item: item.item }); }
        catch (error) { resolve({ ok: false, error: String(error) }); return; }
        try {
            chrome.runtime.sendMessage({ type: 'opal-goodtype-download', url: item.url, id, courseId }, reply => {
                const error = chrome.runtime.lastError;
                if (error || !reply?.ok) { resolve({ ok: false, error: error?.message || reply?.error || 'download failed' }); return; }
                // Fired as soon as the download has started: Goodtype waits for the file to finish.
                const a = document.createElement('a');
                a.href = link;
                a.hidden = true;
                document.body.append(a);
                a.click();
                a.remove();
                resolve({ ok: true });
            });
        } catch (error) {
            resolve({ ok: false, error: String(error) });
        }
    });
}
