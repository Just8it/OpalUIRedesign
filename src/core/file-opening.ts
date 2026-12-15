import { isStableFileUrl } from './index-messages';
import { store } from '../storage/store';
import { recordOpened } from '../course/find/history';
import { families, keys } from '../storage/registry';
import type { IndexNode } from './search/types';
import { goodtypeEnabled } from '../i18n/messages/pages';
import { goodtypeCourseId, isPdfFile } from './goodtype-link';
import { hasGoodtypePermission, onGoodtypePermissionRemoved } from './goodtype-permission';

let downloadPreferred = false;
let downloadWatched = false;
/** "Dateien direkt herunterladen", kept in sync so a click handler can decide without waiting:
 *  a link that opens a tab must do so inside the click, or the popup blocker stops it. */
export function prefersDownload(): boolean {
    if (!downloadWatched) {
        downloadWatched = true;
        void store.get(keys.downloadFiles).then(value => { downloadPreferred = value; }).catch(() => undefined);
        store.watch(keys.downloadFiles, value => { downloadPreferred = value; });
    }
    return downloadPreferred;
}

/** False leaves external links and session-dependent OPAL links to their existing handlers.
 *  `folder: false` (course view: the file is already shown in its place) only ever downloads;
 *  without "Dateien direkt herunterladen" it answers false and the caller opens the file itself.
 *  Opening the folder from there would land on the course view again, one new tab per click. */
export async function openFile(url: string, options: { folder?: boolean; courseId?: string; download?: boolean } = {}): Promise<boolean> {
    if (!isStableFileUrl(url)) return false;
    const folder = options.folder ?? true;
    return new Promise(resolve => {
        try {
            chrome.runtime.sendMessage({ type: 'opal-open-file', url, folder, courseId: options.courseId, download: options.download }, reply => {
                const error = chrome.runtime.lastError;
                if (error || (!reply?.ok && !reply?.direct)) console.warn('[OPAL] Datei konnte nicht geöffnet werden:', error?.message || reply?.error);
                resolve(!error && reply?.ok === true);
            });
        } catch {
            resolve(false);
        }
    });
}

// A popup or service worker can disappear before the download completes.
async function finishDownload(id: number, complete: boolean) {
    const file = (await store.get(keys.pendingFiles))[id];
    if (!file) return;
    if (complete) {
        const at = Date.now();
        await store.update(families.downloads(file.course), map => Object.fromEntries(
            Object.entries({ ...map, [file.url]: { at, sent: file.sent } }).sort((a,b) => b[1].at - a[1].at).slice(0, 300)));
        await recordOpened(file.course, file.url);
    }
    await store.update(keys.pendingFiles, map => { delete map[id]; return map; });
}

async function reconcileDownload(id: number) {
    const [item] = await chrome.downloads.search({ id });
    if (!item || item.state !== 'in_progress') await finishDownload(id, item?.state === 'complete');
}

async function trackDownload(id: number, courseId: unknown, url: string, sent: boolean) {
    const course = typeof courseId === 'string' && goodtypeCourseId(courseId);
    if (!course || !chrome.downloads?.onChanged) return;
    await store.update(keys.pendingFiles, map => ({ ...map, [id]: { course, url, sent } }));
    // A cached PDF may have finished before the storage write.
    await reconcileDownload(id);
}

export function installFileOpening(findParent: (url: string) => Promise<IndexNode | undefined>): void {
    chrome.downloads?.onChanged?.addListener(({ id, state }) => {
        if (state && (state.current === 'complete' || state.current === 'interrupted')) void finishDownload(id, state.current === 'complete');
    });
    if (chrome.downloads?.onChanged) void store.get(keys.pendingFiles).then(map => Promise.all(Object.keys(map).map(id => reconcileDownload(Number(id)))));
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
        if (message?.type !== 'opal-open-file') return false;
        if (sender.id !== chrome.runtime.id || !isStableFileUrl(message.url)) return false;
        const url = new URL(message.url, 'https://bildungsportal.sachsen.de').href;
        void store.get(keys.downloadFiles).then(async download => {
            const done = () => {
                const error = chrome.runtime.lastError;
                respond(error ? { ok: false, error: error.message } : { ok: true });
            };
            if (download || message.download === true) chrome.downloads.download({ url }, id => {
                if (chrome.runtime.lastError || id === undefined) { respond({ ok: false, error: chrome.runtime.lastError?.message ?? 'download failed' }); return; }
                void trackDownload(id, message.courseId, url, false);
                done();
            });
            else if (message.folder === false) respond({ ok: false, direct: true });
            else {
                const parent = await findParent(url);
                if (!parent) { respond({ ok: false, error: 'Ordner nicht im Suchindex gefunden' }); return; }
                const name = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
                await store.set(keys.highlight, { title: name, url });
                chrome.tabs.create({ url: parent.url }, done);
            }
        }).catch(error => respond({ ok: false, error: String(error) }));
        return true;
    });
}

/* ── "An Goodtype senden" ──────────────────────────────────────
 * Background half: downloads one PDF into Downloads/Goodtype/<id>.pdf and answers once the
 * download has started. The content script fires the goodtype:// link itself, inside the click.
 * Same checks as opal-open-file (this extension only, stable OPAL file URL), plus: PDF only,
 * a well-formed id, and only while the feature is on with current consent. */
export function installGoodtypeDownload(): void {
    // Firefox: a revoked data-collection permission (about:addons) switches the feature off for every page,
    // also when it was revoked while the background was asleep.
    const switchOff = () => { void store.set(keys.goodtypeHandoff, false).catch(() => undefined); };
    onGoodtypePermissionRemoved(switchOff);
    void Promise.all([store.get(keys.goodtypeHandoff), hasGoodtypePermission()]).then(([on, permitted]) => { if (on && !permitted) switchOff(); }).catch(() => undefined);
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
        if (message?.type !== 'opal-goodtype-download') return false;
        if (sender.id !== chrome.runtime.id || !isStableFileUrl(message.url) || !/^[0-9a-f]{16}$/.test(message.id ?? '')) return false;
        const url = new URL(message.url, 'https://bildungsportal.sachsen.de').href;
        if (!isPdfFile(undefined, url)) { respond({ ok: false, error: 'not a PDF' }); return false; }
        void Promise.all([store.get(keys.goodtypeHandoff), store.get(keys.goodtypeConsent), hasGoodtypePermission()]).then(([on, consent, permitted]) => {
            if (!goodtypeEnabled(on, consent) || !permitted) { respond({ ok: false, error: 'Goodtype hand-off is off' }); return; }
            chrome.downloads.download({ url, filename: `Goodtype/${message.id}.pdf`, saveAs: false, conflictAction: 'uniquify' }, downloadId => {
                const error = chrome.runtime.lastError;
                if (!error && downloadId !== undefined) void trackDownload(downloadId, message.courseId, url, true);
                respond(error || downloadId === undefined ? { ok: false, error: error?.message ?? 'download failed' } : { ok: true, downloadId });
            });
        }).catch(error => respond({ ok: false, error: String(error) }));
        return true;
    });
}
