import { store } from './storage/store.ts';
import { earlyKeys } from './storage/early-keys.ts';
// First-paint gate for top-level OPAL pages; frames are never hidden.
import { isCourseStartPath, isHomePath, parseCoursePath, prefersOriginal, readEnabledMirror, storedRootId, writeEnabledMirror } from './course/route';

(() => {
    if (window.self !== window.top) return;
    const path = location.pathname;
    const home = isHomePath(path);
    // Course start page: only when the mirrored switch is on and the user did
    // not pick OPAL's own page for this course in this tab.
    const course = home ? null : parseCoursePath(path);
    const courseView = !!course && readEnabledMirror() && !prefersOriginal(course.courseId)
        && isCourseStartPath(path, storedRootId);
    if (!home && !courseView) return;

    const html = document.documentElement;
    html.classList.add('opal-modern-pending');
    if (courseView) {
        html.classList.add('opal-course-pending');
        html.setAttribute('data-opal-course-active', '');
    }
    const restore = () => {
        html.classList.remove('opal-modern-pending', 'opal-course-pending');
        html.removeAttribute('data-opal-course-active');
    };
    const timer = window.setTimeout(restore, 5000);
    document.addEventListener('opal-dashboard-ready', () => window.clearTimeout(timer), { once: true });
    // Read the authoritative switches asynchronously; hiding must not wait for storage.
    try {
        void Promise.all([store.get(earlyKeys.enabled), store.get(earlyKeys.courseView)]).then(([enabled, courseEnabled]) => {
            if (!enabled) { restore(); return; }
            if (courseView && !courseEnabled) {
                writeEnabledMirror(false);
                restore();
            }
        }).catch(restore);
    } catch { restore(); }
})();
