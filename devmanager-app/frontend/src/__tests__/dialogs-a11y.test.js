import { describe, it, expect, afterEach } from 'vitest';
import { getFocusable, createFocusTrap, isTopmostDialog, restoreFocus } from '../dialogs/a11y.js';
import { mountMessageDialog } from '../dialogs/message.js';

// Valida los helpers de accesibilidad compartidos por los dialogs (a11y.js)
// y el contrato modal del message dialog: role/aria + focus trap + Escape.

describe('dialogs/a11y helpers', () => {
    let trap = null;

    afterEach(() => {
        if (trap) { trap.deactivate(); trap = null; }
        document.body.innerHTML = '';
    });

    it('getFocusable filtra disabled, hidden, type=hidden y tabindex=-1', () => {
        document.body.innerHTML = `
            <div id="root">
                <button id="a">A</button>
                <button id="b" disabled>B</button>
                <button id="c" hidden>C</button>
                <input id="d" type="hidden">
                <div id="e" tabindex="-1">E</div>
                <a id="f" href="#x">F</a>
            </div>`;
        const ids = getFocusable(document.getElementById('root')).map((el) => el.id);
        expect(ids).toEqual(['a', 'f']);
    });

    it('el focus trap cicla Tab del último al primero y Shift+Tab al revés', () => {
        document.body.innerHTML = `
            <div id="card"><button id="first">1</button><button id="last">2</button></div>`;
        const card = document.getElementById('card');
        trap = createFocusTrap(card);
        trap.activate();
        const first = document.getElementById('first');
        const last = document.getElementById('last');

        last.focus();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
        expect(document.activeElement).toBe(first);

        first.focus();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
        expect(document.activeElement).toBe(last);
    });

    it('isTopmostDialog refleja el stacking de traps anidados', () => {
        document.body.innerHTML = '<div id="c1"></div><div id="c2"></div>';
        const c1 = document.getElementById('c1');
        const c2 = document.getElementById('c2');
        const t1 = createFocusTrap(c1);
        trap = t1;
        t1.activate();
        expect(isTopmostDialog(c1)).toBe(true);
        expect(isTopmostDialog(c2)).toBe(false);

        const t2 = createFocusTrap(c2);
        t2.activate();
        expect(isTopmostDialog(c1)).toBe(false);
        expect(isTopmostDialog(c2)).toBe(true);

        t2.deactivate();
        expect(isTopmostDialog(c1)).toBe(true);
    });

    it('restoreFocus devuelve el foco al trigger conectado y no rompe con uno desconectado', () => {
        const btn = document.createElement('button');
        document.body.appendChild(btn);
        expect(() => restoreFocus(null)).not.toThrow();
        expect(() => restoreFocus(btn)).not.toThrow();
        expect(document.activeElement).toBe(btn);

        btn.remove();
        expect(() => restoreFocus(btn)).not.toThrow();
    });
});

describe('message dialog (integración a11y)', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('expone role=dialog, aria-modal, aria-labelledby resuelto y foco inicial dentro', async () => {
        const dlg = mountMessageDialog();
        const overlay = dlg.getElement();
        document.body.appendChild(overlay);

        const card = overlay.querySelector('.message-card');
        expect(card.getAttribute('role')).toBe('dialog');
        expect(card.getAttribute('aria-modal')).toBe('true');
        const labelled = card.getAttribute('aria-labelledby');
        expect(document.getElementById(labelled)).not.toBeNull();

        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();

        const p = dlg.confirm({ title: 'Título', message: 'Mensaje', confirmLabel: 'OK' });
        expect(overlay.hidden).toBe(false);
        expect(card.contains(document.activeElement)).toBe(true);

        card.querySelector('.message-actions .btn-accent').click();
        const val = await p;
        expect(val).toBe(true);
        expect(overlay.hidden).toBe(true);
        expect(document.activeElement).toBe(trigger);
    });

    it('Escape cierra con false y restaura el foco al trigger', async () => {
        const dlg = mountMessageDialog();
        document.body.appendChild(dlg.getElement());
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();

        const p = dlg.confirm({ title: 'T', message: 'M', confirmLabel: 'OK' });
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

        expect(await p).toBe(false);
        expect(dlg.getElement().hidden).toBe(true);
        expect(document.activeElement).toBe(trigger);
    });
});
