/* ━━ Links from OPAL's hidden header and footer ━━━━━━━━━━━━━━━━━
 * The overlay hides OPAL's header and footer, so the things only
 * they offer are read here and shown in the top bar: the "Neuigkeiten"
 * link with its unread count, the user guide, and the footer's legal
 * pages (Impressum, Datenschutz, Barrierefreiheit, ...).
 * Read-only: nothing here changes OPAL's DOM.
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

export const MANUAL_FALLBACK_URL = 'https://help.bps-system.de/wiki/bin/view/LMS/Benutzerhandbuch%20OPAL/?language=de';

/** OPAL's "Neuigkeiten" navigation link (bell icon) and its unread count. */
export function nativeNotifications(): { href: string; count: number } | null {
    const link = document.querySelector<HTMLAnchorElement>('a[href*="notificationsLink"]');
    const href = link?.getAttribute('href') ?? '';
    if (!link || !href.startsWith('/opal/')) return null;
    const count = Number.parseInt(link.querySelector('.badge')?.textContent?.trim() ?? '', 10);
    return { href, count: Number.isFinite(count) && count > 0 ? count : 0 };
}

/** The user guide link from OPAL's help menu, or a stable fallback. */
export function nativeManualUrl(): string {
    const link = Array.from(document.querySelectorAll<HTMLAnchorElement>('.page-header-container a[href^="https://help.bps-system.de/"]'))
        .find(a => /benutzerhandbuch/i.test(`${a.textContent ?? ''} ${a.title}`));
    return link?.href ?? MANUAL_FALLBACK_URL;
}

export interface FooterLink {
    label: string;
    /** https url, or null when OPAL opens the page with a script (Wicket dialog). */
    url: string | null;
    /** Position among the footer's anchors, used to click the native one. */
    index: number;
}

function footerAnchors(): HTMLAnchorElement[] {
    return Array.from(document.querySelectorAll<HTMLAnchorElement>('footer.page-footer a, footer a'))
        .filter((a, i, all) => all.indexOf(a) === i);
}

/** Legal and status links from OPAL's footer, without the vendor credit. */
export function nativeFooterLinks(): FooterLink[] {
    return footerAnchors().flatMap((a, index) => {
        const label = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!label || /^powered by/i.test(label)) return [];
        const raw = a.getAttribute('href') ?? '';
        const url = /^https:\/\//i.test(raw) ? a.href : null;
        if (!url && !/^javascript:/i.test(raw)) return [];
        return [{ label, url, index }];
    });
}

/** The native footer anchor behind a FooterLink, if it is still there. */
export function nativeFooterAnchor(index: number, label: string): HTMLAnchorElement | null {
    const a = footerAnchors()[index];
    return a && (a.textContent ?? '').replace(/\s+/g, ' ').trim() === label ? a : null;
}
