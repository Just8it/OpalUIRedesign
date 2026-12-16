import { t } from '../../i18n/messages/course';
import { isStableFileUrl } from '../../core/index-messages';
import { openFile } from '../../core/file-opening';
import { isPdfFile } from '../../core/goodtype-link';
import { goodtypeActive, sendToGoodtype } from '../../goodtype';
import { families } from '../../storage/registry';
import { store } from '../../storage/store';
import type { Located, OpenedMap } from '../find/index';
import type { ListModel } from '../browse/types';
import { materialTitle } from '../material-title';
import { esc } from '../render/format';

interface Source {
    items: Located[];
    list: ListModel | null;
    title: string;
    opened: OpenedMap;
    done: Map<string, number>;
    pinned: string[];
}

export function bindFileTools(root: HTMLElement, courseId: string, source: () => Source, pin: (url: string) => void) {
    const trigger = root.querySelector<HTMLButtonElement>('#opal-file-tools');
    if (!trigger) return () => {};
    const dialog = document.createElement('dialog');
    dialog.className = 'opal-actions';
    dialog.setAttribute('aria-label', t('fileTools'));
    root.append(dialog);
    dialog.addEventListener('keydown', (event) => event.stopPropagation());
    const show = async (target?: string) => {
        if (dialog.open) return;
        const { items, list, title, opened, done, pinned } = source();
        const scope =
            list &&
            new Set(
                list.groups.flatMap((g) =>
                    g.folders.flatMap((f) => f.entries.flatMap((e) => [e.entry.url, e.solution?.url])),
                ),
            );
        const files = [
            ...new Map(
                items
                    .filter(
                        ({ entry: e }) =>
                            e.kind === 'file' &&
                            isStableFileUrl(e.url) &&
                            (target ? e.url === target : !scope || scope.has(e.url)),
                    )
                    .map((i) => [i.entry.url, i]),
            ).values(),
        ];
        const downloads = await store.get(families.downloads(courseId));
        if (!dialog.isConnected || dialog.open) return;
        const filters = [
            'fileAll',
            'fileChanged',
            'fileUnread',
            'fileUpdated',
            'fileDownloaded',
            'fileSent',
            'fileDone',
        ] as const;
        dialog.innerHTML = `<header><strong>${esc(target ? (files[0]?.entry.title ?? title) : (list?.title ?? title))}</strong>
            <button data-close>${t('close')}</button></header>
            <div class="file-options" ${target ? 'hidden' : ''}><select aria-label="${t('fileTools')}">${filters.map((k) => `<option value="${k}">${t(k)}</option>`).join('')}</select>
            <label><input type="checkbox" data-all> ${t('fileSelect')}</label></div>
            <div class="file-items"></div>
            <output aria-live="polite"></output><footer>
            <button data-download>${t('fileDownload')}</button>
            <button data-send>${t('sendToGoodtype')}</button>
            <button data-unread>${t('fileReset')}</button>
            <button data-copy>${t('fileCopy')}</button>
            <button data-pin>${t(target && pinned.includes(target) ? 'unpin' : 'pin')}</button></footer>`;
        const control = <T extends HTMLElement>(selector: string) => {
            const element = dialog.querySelector<T>(selector);
            if (!element) throw new Error('Missing file control ' + selector);
            return element;
        };
        const button = (key: string) => control<HTMLButtonElement>('[data-' + key + ']');
        const box = control<HTMLElement>('.file-items');
        const filter = control<HTMLSelectElement>('select');
        const all = control<HTMLInputElement>('[data-all]');
        const status = control<HTMLOutputElement>('output');
        const selected = new Set<Located>();
        let visible: Located[] = [];
        const sync = () => {
            all.checked = !!visible.length && selected.size === visible.length;
            all.indeterminate = !!selected.size && !all.checked;
            status.textContent = visible.length ? t('fileStatus', { count: selected.size }) : t('fileEmpty');
            button('download').disabled = button('unread').disabled = !selected.size;
            button('send').hidden = !goodtypeActive();
            const hasNonPdf = [...selected].some((i) => !isPdfFile(undefined, i.entry.url));
            button('send').disabled = !selected.size || hasNonPdf;
            button('send').title = hasNonPdf ? 'PDF only' : '';
            button('copy').hidden = button('pin').hidden = selected.size !== 1;
            const first = [...selected][0];
            if (first) button('pin').textContent = t(pinned.includes(first.entry.url) ? 'unpin' : 'pin');
        };
        const draw = () => {
            selected.clear();
            box.replaceChildren();
            visible = files.filter((item) => {
                const e = item.entry,
                    at = opened[e.url],
                    download = downloads[e.url];
                const updated = !!at && (e.modified ?? 0) > at;
                const current = download && download.at >= (e.modified ?? 0);
                const flags = {
                    fileAll: true,
                    fileChanged: updated || (e.isNew && !at),
                    fileUnread: !at || updated,
                    fileUpdated: updated,
                    fileDownloaded: !!current,
                    fileSent: !!current && download.sent,
                    fileDone: done.has(e.url),
                };
                if (!flags[filter.value as (typeof filters)[number]]) return false;
                const label = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox';
                if (target) {
                    input.checked = true;
                    selected.add(item);
                }
                input.onchange = () => {
                    if (input.checked) selected.add(item);
                    else selected.delete(item);
                    sync();
                };
                const states = [
                    updated ? t('fileUpdated') : flags.fileChanged ? t('fileNew') : '',
                    flags.fileSent ? t('fileSent') : current ? t('fileDownloaded') : '',
                    flags.fileDone ? t('fileDone') : '',
                ];
                const display = materialTitle(e.title, item.category, item.number, e.folderPath);
                const filename = e.fileName || e.title;
                label.append(
                    input,
                    document.createTextNode([display, filename === display ? '' : filename, ...states].filter(Boolean).join(' · ')),
                );
                label.title = [item.section.title, ...e.folderPath, e.title].join(' / ');
                box.append(label);
                return true;
            });
            sync();
        };
        filter.onchange = draw;
        all.onchange = () => {
            selected.clear();
            if (all.checked) visible.forEach((i) => selected.add(i));
            box.querySelectorAll('input').forEach((input) => {
                input.checked = all.checked;
            });
            sync();
        };
        button('close').onclick = () => dialog.close();
        button('copy').onclick = () =>
            void navigator.clipboard.writeText([...selected][0].entry.url).then(
                () => {
                    status.textContent = t('fileCopied');
                },
                () => {
                    status.textContent = t('fileFailure');
                },
            );
        button('pin').onclick = () => {
            pin([...selected][0].entry.url);
            dialog.close();
        };
        button('unread').onclick = async () => {
            const urls = [...selected].map((i) => i.entry.url);
            await store.update(families.opened(courseId), (map) => {
                for (const url of urls) delete map[url];
                return map;
            });
            dialog.close();
        };
        const run = async (send: boolean) => {
            const queue = [...selected];
            let count = 0;
            dialog.querySelectorAll('button:not([data-close]),input,select').forEach((el) => el.setAttribute('disabled', ''));
            try {
                for (let idx = 0; idx < queue.length; idx++) {
                    if (!dialog.open) break;
                    const { entry, category, number } = queue[idx];
                    status.textContent = `${idx + 1} / ${queue.length} · ${entry.fileName || entry.title}`;
                    const ok = send
                        ? (
                              await sendToGoodtype({
                                  url: entry.url,
                                  courseId,
                                  courseTitle: title,
                                  title: entry.title,
                                  folderPath: entry.folderPath,
                                  category,
                                  item: number,
                              })
                          ).ok
                        : await openFile(entry.url, { courseId, download: true, folder: false });
                    if (ok) count++;
                }
            } finally {
                dialog.querySelectorAll('button,input,select').forEach((el) => el.removeAttribute('disabled'));
                sync();
                status.textContent = t('fileResult', { count, failed: queue.length - count });
            }
        };
        button('download').onclick = () => void run(false);
        button('send').onclick = () => void run(true);
        draw();
        dialog.showModal();
    };
    trigger.onclick = () => void show();
    const menu = (event: MouseEvent) => {
        const url = (event.target as Element).closest<HTMLElement>('[data-url]')?.dataset.url;
        if (
            event.shiftKey ||
            !url ||
            !isStableFileUrl(url) ||
            !source().items.some((i) => i.entry.url === url && i.entry.kind === 'file')
        )
            return;
        event.preventDefault();
        void show(url);
    };
    const key = (event: KeyboardEvent) => {
        if (dialog.open || document.querySelector('dialog[open],#opal-cmd-overlay')) return;
        if (event.altKey && event.shiftKey && event.code === 'KeyF') {
            event.preventDefault();
            void show();
        }
    };
    root.addEventListener('contextmenu', menu);
    document.addEventListener('keydown', key, true);
    return () => {
        root.removeEventListener('contextmenu', menu);
        document.removeEventListener('keydown', key, true);
        dialog.remove();
        trigger.onclick = null;
    };
}
