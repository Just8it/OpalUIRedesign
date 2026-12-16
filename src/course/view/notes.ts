import { t } from '../../i18n/messages/course.ts';
import { store } from '../../storage/store.ts';
import { families } from '../../storage/registry.ts';

/** Per-course local notes dialog, auto-saved to storage on input/blur. */
export function bindCourseNotes(root: HTMLElement, courseId: string): () => void {
    const trigger = root.querySelector<HTMLButtonElement>('#opal-course-notes');
    if (!trigger) return () => undefined;

    const refreshBadge = async () => {
        const text = await store.get(families.courseNotes(courseId));
        trigger.classList.toggle('is-on', text.trim().length > 0);
    };
    void refreshBadge();

    const open = async () => {
        root.querySelector('#opal-course-notes-dialog')?.remove();
        const current = await store.get(families.courseNotes(courseId));
        const dialog = document.createElement('dialog');
        dialog.id = 'opal-course-notes-dialog';
        dialog.className = 'opal-actions opal-notes-dialog';
        dialog.setAttribute('aria-label', t('courseNotes'));
        dialog.innerHTML = `
            <header>
                <strong>${t('courseNotes')}</strong>
                <div class="flex items-center gap-2">
                    <output class="text-xs text-opal-text-muted" aria-live="polite"></output>
                    <button type="button" data-close>${t('close')}</button>
                </div>
            </header>
            <textarea rows="10" maxlength="10000" placeholder="${t('courseNotesPlaceholder')}"></textarea>
        `;
        const textarea = dialog.querySelector<HTMLTextAreaElement>('textarea');
        const status = dialog.querySelector<HTMLOutputElement>('output');
        if (!textarea || !status) return;
        textarea.value = current;

        let timer = 0;
        const save = () => {
            clearTimeout(timer);
            const value = textarea.value;
            void store.set(families.courseNotes(courseId), value).then(() => {
                trigger.classList.toggle('is-on', value.trim().length > 0);
                status.textContent = t('courseNotesSaved');
            });
        };
        textarea.addEventListener('input', () => {
            status.textContent = '';
            clearTimeout(timer);
            timer = window.setTimeout(save, 400);
        });
        dialog.querySelector('[data-close]')?.addEventListener('click', () => { save(); dialog.close(); });
        dialog.addEventListener('click', (e) => { if (e.target === dialog) { save(); dialog.close(); } });
        dialog.onclose = () => { save(); dialog.remove(); };
        root.append(dialog);
        dialog.showModal();
        textarea.focus();
    };

    const onClick = () => { void open(); };
    trigger.addEventListener('click', onClick);
    return () => { trigger.removeEventListener('click', onClick); };
}
