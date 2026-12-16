import { t } from '../i18n/messages/widgets.ts';
import { store } from '../storage/store.ts';
import { families, keys } from '../storage/registry.ts';
import type { Widget } from '../types.ts';
import { escapeAttr, escapeHtml, safeHref } from '../utils';
import { favoritesWidget } from './favorites';

export interface CourseProgressRow {
    courseId: string;
    title: string;
    href: string;
    done: number;
    total: number;
    nextTitle?: string;
    nextUrl?: string;
}

let cachedRows: CourseProgressRow[] = [];
let loaded = false;

function courseIdOf(href: string): string | null {
    return /RepositoryEntry\/(\d+)/i.exec(href)?.[1] ?? null;
}

function rerenderProgress(): void {
    const el = document.querySelector<HTMLElement>('#opal-modern-ui [data-widget-id="progress"] .widget-content');
    if (el) el.innerHTML = progressWidget.render(cachedRows);
}

async function refreshProgress(): Promise<void> {
    const favs = favoritesWidget.scrape();
    const cards = await store.get(keys.courseCards);
    const rows: CourseProgressRow[] = [];
    for (const fav of favs) {
        const id = courseIdOf(fav.href);
        if (!id || cards[id]?.archived) continue;
        const [snapshot, progress] = await Promise.all([
            store.get(families.snapshot(id)),
            store.get(families.courseProgress(id)),
        ]);
        if (!snapshot) continue;
        const files = snapshot.sections.flatMap(s => s.entries.filter(e => e.kind === 'file'));
        if (!files.length) continue;
        const doneMap = progress.done;
        const doneCount = files.filter(e => !!doneMap[e.url]).length;
        const next = files.find(e => !doneMap[e.url]);
        rows.push({
            courseId: id,
            title: cards[id]?.name || fav.title,
            href: fav.href,
            done: doneCount,
            total: files.length,
            nextTitle: next?.title,
            nextUrl: next?.url,
        });
    }
    cachedRows = rows.sort((a, b) => (b.done / b.total) - (a.done / a.total));
    loaded = true;
    rerenderProgress();
}

export const progressWidget: Widget<CourseProgressRow[]> = {
    id: 'progress',
    opalPortletOrder: '',
    get title() { return t('progressTitle'); },
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    defaultW: 4,
    defaultH: 4,
    hasNativeConfig: false,

    scrape() {
        if (!loaded) void refreshProgress();
        return cachedRows;
    },

    render(data: CourseProgressRow[]): string {
        if (!data.length) {
            return `<div class="opal-empty"><p class="opal-empty-hint">${t('progressEmpty')}</p></div>`;
        }
        return `<div class="flex flex-col gap-3">${data.map(row => {
            const pct = Math.round((row.done / Math.max(1, row.total)) * 100);
            const nextLink = row.nextUrl && row.nextTitle
                ? `<a class="block text-xs text-opal-accent truncate hover:underline mt-0.5" href="${safeHref(row.nextUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeAttr(row.nextTitle)}">${escapeHtml(t('progressNext', { title: row.nextTitle }))}</a>`
                : '';
            return `
              <div class="opal-progress-row">
                <div class="flex items-baseline justify-between gap-2">
                  <a class="text-[13px] font-medium text-opal-text truncate hover:underline" href="${safeHref(row.href)}" title="${escapeAttr(row.title)}">${escapeHtml(row.title)}</a>
                  <span class="text-xs text-opal-text-muted shrink-0">${escapeHtml(t('progressDoneCount', { done: row.done, total: row.total }))}</span>
                </div>
                <div class="h-1.5 rounded-full bg-opal-surface-hover overflow-hidden mt-1" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                  <div class="h-full rounded-full bg-opal-accent" style="width:${pct}%"></div>
                </div>
                ${nextLink}
              </div>`;
        }).join('')}</div>`;
    },
};
