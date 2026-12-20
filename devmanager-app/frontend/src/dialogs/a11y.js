// Shared modal accessibility helpers: focusable discovery, focus trap and
// focus restoration. Traps are stacked so nested dialogs (e.g. message dialog
// opened above a form dialog) only trap inside the topmost one.

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'area[href]',
    'button',
    'input',
    'select',
    'textarea',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

const activeTraps = [];
let listening = false;

function pruneTraps() {
    while (activeTraps.length && !activeTraps[activeTraps.length - 1].isActive()) {
        activeTraps.pop();
    }
}

function isVisible(el, root) {
    if (!el || el.hidden) return false;
    if (el.closest('[hidden]')) return false;
    let node = el;
    while (node && node !== root.parentElement) {
        const style = window.getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
            return false;
        }
        node = node.parentElement;
    }
    return true;
}

export function getFocusable(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
        if (el.disabled) return false;
        if (el.type === 'hidden') return false;
        if (el.getAttribute('tabindex') === '-1') return false;
        if (el.matches(':disabled')) return false;
        return isVisible(el, root);
    });
}

function focusCard(card) {
    if (!card) return;
    if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
    card.focus();
}

function onTabKeyDown(event) {
    if (event.key !== 'Tab') return;
    pruneTraps();
    const trap = activeTraps[activeTraps.length - 1];
    if (!trap) return;

    const card = trap.card;
    const focusable = getFocusable(card);
    if (!focusable.length) {
        event.preventDefault();
        focusCard(card);
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const index = focusable.indexOf(document.activeElement);
    if (index === -1) {
        // Focus was outside (or on a non-tabbable node such as the card):
        // pull it back into the dialog.
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
    }
    if (event.shiftKey && index === 0) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && index === focusable.length - 1) {
        event.preventDefault();
        first.focus();
    }
}

export function createFocusTrap(card) {
    let active = false;
    const trap = {
        card,
        isActive: () => active,
        activate() {
            if (active) {
                const idx = activeTraps.indexOf(trap);
                if (idx !== -1) activeTraps.splice(idx, 1);
            }
            active = true;
            activeTraps.push(trap);
            if (!listening) {
                document.addEventListener('keydown', onTabKeyDown, true);
                listening = true;
            }
        },
        deactivate() {
            if (!active) return;
            active = false;
            const idx = activeTraps.indexOf(trap);
            if (idx !== -1) activeTraps.splice(idx, 1);
        },
    };
    return trap;
}

// True when `card` belongs to the topmost open trapped dialog (or no trap is
// active). Used by Escape handlers so a nested message dialog closes alone.
export function isTopmostDialog(card) {
    pruneTraps();
    const top = activeTraps[activeTraps.length - 1];
    return !top || top.card === card;
}

export function restoreFocus(trigger) {
    if (trigger && trigger.isConnected && typeof trigger.focus === 'function') trigger.focus();
}
