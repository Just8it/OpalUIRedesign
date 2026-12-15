import { t } from './i18n/messages/course';

export function offerUndo(root: HTMLElement, label: string, undo: () => void) {
    root.querySelector('.opal-undo')?.remove();
    const bar = document.createElement('div');
    bar.className = 'opal-undo';
    bar.setAttribute('role', 'status');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t('fileUndo');
    button.onclick = () => {
        bar.remove();
        undo();
    };
    bar.append(label, button);
    root.append(bar);
    window.setTimeout(() => bar.remove(), 8000);
}
