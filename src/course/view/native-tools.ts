/* ━━ Course view: OPAL's own course toolbar ━━━━━━━━━━━━━━━━━━━━━
 * The view hides OPAL's course page, and with it the toolbar that
 * stars the course and opens "Kurs-Abonnements". Our header shows
 * the two as icon buttons that click the hidden originals, so OPAL
 * keeps doing the work (Wicket ajax, its own subscriptions dialog,
 * which main.css lifts above the overlay).
 *
 * The star's state is read from OPAL's button (icon-star-filled).
 * Wicket replaces that button after a click, so a MutationObserver
 * re-reads it; each button stays hidden while OPAL has no original
 * (guests, courses without the toolbar).
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

import { t } from '../../i18n/messages/course.ts';
import { offerUndo } from '../../undo';
import { safeClick } from '../../settings';

const TOOLBAR_BUTTONS = '.btn-toolbar button';
/** Give up waiting for OPAL's answer after this long and show its state as it is. */
const PENDING_MS = 6000;

function nativeFavorite(): HTMLButtonElement | null {
    return Array.from(document.querySelectorAll<HTMLButtonElement>(TOOLBAR_BUTTONS))
        .find(b => b.querySelector('[class*="icon-star"]') && !b.closest('#opal-modern-ui')) ?? null;
}

function nativeSubscriptions(): HTMLButtonElement | null {
    return Array.from(document.querySelectorAll<HTMLButtonElement>(TOOLBAR_BUTTONS))
        .find(b => !b.closest('#opal-modern-ui') && (b.querySelector('.icon-bell-admin') || /abonnement/i.test(b.title))) ?? null;
}

function isStarred(button: HTMLElement): boolean {
    return !!button.querySelector('.icon-star-filled');
}

export function bindNativeCourseTools(root: HTMLElement, announce: (message: string) => void): () => void {
    const favorite = root.querySelector<HTMLButtonElement>('#opal-course-favorite');
    const subscriptions = root.querySelector<HTMLButtonElement>('#opal-course-subscriptions');
    if (!favorite || !subscriptions) return () => { };

    let pending: { from: boolean; timer: number } | null = null;
    let frame = 0;

    const sync = () => {
        frame = 0;
        const star = nativeFavorite();
        favorite.hidden = !star;
        if (star && location.hash === '#opal-course-favorite') {
            favorite.focus();
            history.replaceState(history.state, '', location.pathname + location.search);
        }
        subscriptions.hidden = !nativeSubscriptions();
        if (!star) return;
        const on = isStarred(star);
        if (pending && on === pending.from) return;
        if (pending) {
            window.clearTimeout(pending.timer);
            pending = null;
            if (!on) offerUndo(root, t('favoriteRemoved'), () => {
                if (favorite.getAttribute('aria-pressed') === 'false') favorite.click();
            });
            announce(on ? t('favoriteAdded') : t('favoriteRemoved'));
        }
        const label = on ? t('favoriteRemove') : t('favoriteAdd');
        favorite.setAttribute('aria-pressed', String(on));
        favorite.setAttribute('aria-label', label);
        favorite.title = label;
        favorite.classList.toggle('is-on', on);
        favorite.removeAttribute('aria-busy');
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };

    const onFavorite = () => {
        const star = nativeFavorite();
        if (!star || pending) return;
        pending = {
            from: isStarred(star),
            timer: window.setTimeout(() => { pending = null; sync(); }, PENDING_MS),
        };
        // aria-busy, not disabled: disabling would drop keyboard focus.
        favorite.setAttribute('aria-busy', 'true');
        safeClick(star);
    };
    const onSubscriptions = () => {
        const native = nativeSubscriptions();
        if (native) safeClick(native);
    };

    favorite.addEventListener('click', onFavorite);
    subscriptions.addEventListener('click', onSubscriptions);
    // OPAL's page lives in #wrap; the overlay is outside it, so our own renders do not wake this.
    const observer = new MutationObserver(schedule);
    observer.observe(document.getElementById('wrap') ?? document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
    sync();

    return () => {
        observer.disconnect();
        if (frame) cancelAnimationFrame(frame);
        if (pending) window.clearTimeout(pending.timer);
        favorite.removeEventListener('click', onFavorite);
        subscriptions.removeEventListener('click', onSubscriptions);
    };
}
