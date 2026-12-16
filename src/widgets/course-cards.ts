import { t } from '../i18n/messages/course';
import { families, keys, type CardPrefs } from '../storage/registry';
import { store } from '../storage/store';
import { escapeAttr, escapeHtml, safeHref } from '../utils';
import { goodtypeCourseId } from '../core/goodtype-link';
import { isStableFileUrl } from '../core/index-messages';
import type { CourseItem } from '../types';
import { offerUndo } from '../undo';
import { recordOpened } from '../course/find/history';
import { safeClick } from '../settings';

let prefs: Record<string, CardPrefs> = {};
const summary = new Map<
    string,
    { count: number; areas: { title: string; url: string }[]; last?: { url: string; title: string } }
>();
export const cardId = (item: CourseItem) => goodtypeCourseId(item.href) ?? '';
export const cardPrefs = (item: CourseItem) => prefs[cardId(item)] ?? {};
export const cardCount = (item: CourseItem) => summary.get(cardId(item))?.count ?? 0;
export function cardMenu(item: CourseItem, content: string, favorite: boolean) {
    const id = cardId(item);
    if (!id) return content;
    const label = escapeAttr(t('fileManage') + ' · ' + item.title);
    return `<div class="opal-card-wrap" data-card="${id}" draggable="${favorite}">
        ${content}<button class="opal-card-more" type="button" data-manage="${id}" aria-label="${label}" title="${label}" aria-haspopup="dialog">…</button></div>`;
}

function starButton(id: string) {
    for (const a of document.querySelectorAll<HTMLAnchorElement>(
        '[data-portlet-order="Bookmarks"] li a[href], [data-portlet-order="RepositoryPortletStudent"] li a[href]',
    )) {
        if (goodtypeCourseId(a.href) !== id) continue;
        const star = a.closest('li')?.querySelector<HTMLButtonElement>('button.list-group-fav');
        if (star) return star;
    }
    return null;
}

export async function initCourseCards(refresh: () => void) {
    prefs = await store.get(keys.courseCards);
    store.watch(keys.courseCards, (next) => {
        prefs = next;
        refresh();
    });
    const load = async (id: string) => {
        const [snapshot, opened] = await Promise.all([
            store.get(families.snapshot(id)),
            store.get(families.opened(id)),
        ]);
        const files = [
            ...new Map(
                snapshot?.sections
                    .flatMap((s) => s.entries)
                    .filter((e) => e.kind === 'file' && isStableFileUrl(e.url))
                    .map((e) => [e.url, e]),
            ).values(),
        ];
        const count = files.filter((e) => (opened[e.url] ? (e.modified ?? 0) > opened[e.url] : e.isNew)).length;
        const last = files.filter((e) => opened[e.url]).sort((a, b) => opened[b.url] - opened[a.url])[0];
        const areas = (snapshot?.sections ?? []).filter(
            (s) =>
                /einschreib|anmeld|registr|enrol|forum|test\b/i.test(s.title + ' ' + s.rawType) &&
                goodtypeCourseId(s.url) === id &&
                /^https:\/\/bildungsportal\.sachsen\.de\/opal\/(?:auth|url)\/RepositoryEntry\/\d+\/CourseNode\/\d+\/?$/i.test(
                    s.url,
                ),
        );
        summary.set(id, { count, last, areas: areas.map(({ title, url }) => ({ title, url })) });
    };
    const watched = new Set<string>();
    const scan = () => {
        const jobs: Promise<void>[] = [];
        for (const a of document.querySelectorAll<HTMLAnchorElement>(
            '[data-portlet-order="Bookmarks"] a[href], [data-portlet-order="RepositoryPortletStudent"] a[href]',
        )) {
            const id = goodtypeCourseId(a.href);
            if (!id || watched.has(id)) continue;
            watched.add(id);
            jobs.push(load(id));
            const update = () => void load(id).then(refresh);
            store.watch(families.snapshot(id), update);
            store.watch(families.opened(id), update);
        }
        if (jobs.length) void Promise.all(jobs).then(refresh);
    };
    scan();
    document.addEventListener('opal-dashboard-ready', scan);
    const order = () =>
        Array.from(
            document.querySelectorAll<HTMLElement>('#opal-modern-ui .fav-grid [data-card]'),
            (el) => el.dataset.card ?? '',
        );
    const move = (id: string, to: number) => {
        const ids = order(),
            from = ids.indexOf(id);
        if (from < 0 || to < 0 || to >= ids.length || from === to) return;
        ids.splice(from, 1);
        ids.splice(to, 0, id);
        void store.update(keys.courseCards, (map) => {
            ids.forEach((key, rank) => {
                map[key] = { ...map[key], rank };
            });
            return map;
        });
    };
    let dragged = '';
    const find = (e: Event) =>
        (e.target as Element).closest<HTMLElement>('#opal-modern-ui .fav-grid [data-card]')?.dataset.card;
    document.addEventListener('dragstart', (e) => {
        dragged = find(e) ?? '';
        if (dragged) e.dataTransfer?.setData('text/plain', dragged);
    });
    document.addEventListener('dragend', () => {
        dragged = '';
    });
    document.addEventListener('dragover', (e) => {
        if (dragged && find(e)) e.preventDefault();
    });
    document.addEventListener('drop', (e) => {
        const target = find(e);
        if (!dragged || !target) return;
        e.preventDefault();
        move(dragged, order().indexOf(target));
        dragged = '';
    });
    document.addEventListener('click', (e) => {
        const btn = (e.target as Element).closest<HTMLElement>('#opal-modern-ui [data-manage]');
        const id = btn?.dataset.manage;
        const anchor = btn?.parentElement?.querySelector('a');
        if (!btn || !id || !anchor || goodtypeCourseId(anchor.href) !== id) return;
        const card = prefs[id] ?? {},
            last = summary.get(id)?.last;
        const star = starButton(id),
            on = !!star?.querySelector('.icon-star-filled');
        const ids = order(),
            pos = ids.indexOf(id);
        const dialog = document.createElement('dialog');
        dialog.className = 'opal-actions';
        dialog.setAttribute('aria-label', t('fileManage'));
        dialog.innerHTML = `<form method="dialog"><header><strong>${escapeHtml(anchor.title)}</strong><button value="close">${t('close')}</button></header>
            ${last ? `<a href="${safeHref(last.url)}" data-resume target="_blank" rel="noopener">${t('fileResume')} · ${escapeHtml(last.title)}</a>` : ''}
            ${
                summary
                    .get(id)
                    ?.areas.map((area) => `<a href="${safeHref(area.url)}">${escapeHtml(area.title)} ↗</a>`)
                    .join('') ?? ''
            }
            <div class="file-options"><label>${t('fileName')} <input maxlength="80" name="alias" value="${escapeAttr(card.name ?? '')}"></label>
            <label>${t('fileColor')} <input type="color" value="${card.color ?? '#2f6fe4'}"></label>${card.color ? `<button value="reset-color">${t('fileRestore')}</button>` : ''}<button value="save">${t('fileSave')}</button></div>
            <footer>${star ? `<button value="star">${t(on ? 'favoriteRemove' : 'favoriteAdd')}</button>` : `<a href="${safeHref(anchor.href.split('#')[0] + '#opal-course-favorite')}">${t('fileStar')}</a>`}
            <button value="archive">${t(card.archived ? 'fileRestore' : 'fileArchive')}</button>
            ${pos >= 0 ? `<button value="earlier" ${pos === 0 ? 'disabled' : ''}>${t('fileEarlier')}</button><button value="later" ${pos === ids.length - 1 ? 'disabled' : ''}>${t('fileLater')}</button>` : ''}</footer></form>`;
        btn.closest('#opal-modern-ui')?.append(dialog);
        dialog.querySelector('[data-resume]')?.addEventListener('click', () => {
            if (last) void recordOpened(id, last.url);
        });
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
        dialog.onclose = () => {
            dialog.remove();
            const action = dialog.returnValue;
            if (action === 'star' && star && star.isConnected) {
                if (!on) safeClick(star);
                else {
                    // OPAL removes the native row after the click, so allow cancellation first.
                    const timer = window.setTimeout(() => {
                        const native = starButton(id);
                        if (native?.querySelector('.icon-star-filled')) safeClick(native);
                    }, 8000);
                    offerUndo(
                        document.getElementById('opal-modern-ui') ?? document.body,
                        t('favoriteRemove') + ' · ' + anchor.title,
                        () => clearTimeout(timer),
                    );
                }
            }
            if (action === 'earlier' || action === 'later') move(id, pos + (action === 'earlier' ? -1 : 1));
            if (action === 'save' || action === 'archive' || action === 'reset-color') {
                const color = dialog.querySelector<HTMLInputElement>('input[type=color]')?.value;
                const patch =
                    action === 'archive'
                        ? { archived: !card.archived }
                        : action === 'reset-color'
                          ? { color: undefined }
                          : {
                                name: dialog.querySelector<HTMLInputElement>('[name=alias]')?.value,
                                color: color === '#2f6fe4' && !card.color ? undefined : color,
                            };
                void store.update(keys.courseCards, (map) => ({ ...map, [id]: { ...map[id], ...patch } }));
            }
        };
        dialog.showModal();
    });
}
