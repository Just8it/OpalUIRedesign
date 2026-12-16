import { t } from '../i18n/messages/course';
import { escapeHtml, safeHref } from '../utils';
import { deadlineWidget, ensureLoaded } from './deadline';
import { neuigkeitenWidget } from './neuigkeiten';
import { splitNewsTitle } from './news-model';
import { whatsNewWidget } from './whats-new';
import { newFiles } from './whats-new-store';

export function refreshInboxFiles() {
    const box = document.querySelector('#opal-inbox [data-files]');
    if (box) box.innerHTML = whatsNewWidget.render(newFiles);
}

export function openInbox(root: HTMLElement) {
    const dialog = document.createElement('dialog');
    dialog.className = 'opal-actions';
    dialog.id = 'opal-inbox';
    dialog.setAttribute('aria-label', t('fileInbox'));
    const news = neuigkeitenWidget
        .scrape()
        .map((item) => {
            const { subject, author } = splitNewsTitle(item.title);
            const meta = [item.dateRaw, author, item.source].filter(Boolean).join(' · ');
            const label = meta ? `${escapeHtml(subject)} <small>(${escapeHtml(meta)})</small>` : escapeHtml(subject);
            return item.link ? `<a href="${safeHref(item.link)}">${label}</a>` : `<p>${label}</p>`;
        })
        .join('');
    dialog.innerHTML = `<header><strong>${t('fileInbox')}</strong><button>${t('close')}</button></header>
        <h3>${deadlineWidget.title}</h3><section data-dates></section>
        <h3>${neuigkeitenWidget.title}</h3>${news || neuigkeitenWidget.render([])}
        <h3>${whatsNewWidget.title}</h3><section data-files></section>`;
    dialog.querySelector('button')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
        if ((event.target as Element).closest('.deadline-dismiss')) queueMicrotask(renderDates);
    });
    dialog.onclose = () => dialog.remove();
    root.append(dialog);
    dialog.showModal();
    whatsNewWidget.scrape();
    refreshInboxFiles();
    const dates = dialog.querySelector('[data-dates]');
    const renderDates = () => {
        if (dates && dialog.open) dates.innerHTML = deadlineWidget.render(deadlineWidget.scrape());
    };
    void ensureLoaded().then(renderDates);
}
