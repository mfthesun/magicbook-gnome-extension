'use strict';

import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/**
 * Vertical St.BoxLayout compatible with GNOME 45–51:
 * GNOME 48 introduced `orientation` and GNOME 50 removed `vertical`.
 */
export function vbox(params = {}) {
    const box = new St.BoxLayout(params);
    if ('orientation' in box)
        box.orientation = Clutter.Orientation.VERTICAL;
    else
        box.vertical = true;
    return box;
}

/**
 * Compact single-line row of pill buttons with a dynamic caption label on the right.
 * Hovering or focusing a pill updates the caption with `hint || name`; clicking runs
 * `onClick()` and keeps the menu open when `stay` is true.
 */
export function buildPillRow(buttons = [], {caption = '', stay = true, label = '', onActivate = null} = {}) {
    const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
    item.add_style_class_name?.('magicbook-pill-row');
    if (label)
        item.accessible_name = label;

    const box = new St.BoxLayout({
        style_class: 'magicbook-pill-box',
        y_align: Clutter.ActorAlign?.CENTER,
    });
    item.add_child?.(box);

    const captionLabel = new St.Label({
        style_class: 'magicbook-pill-caption',
        text: caption,
        x_expand: true,
        y_align: Clutter.ActorAlign?.CENTER,
    });
    if (captionLabel.clutter_text)
        captionLabel.clutter_text.ellipsize = Pango.EllipsizeMode?.END;
    captionLabel.opacity = 190;
    item.add_child?.(captionLabel);

    let defaultCaption = caption;
    let activeId = null;
    const entries = new Map();
    const order = [];

    const setCaption = text => {
        defaultCaption = text ?? '';
        captionLabel.text = defaultCaption;
    };

    const setActive = id => {
        activeId = id ?? null;
        for (const [key, entry] of entries)
            entry.button.checked = key === activeId;
    };

    const setButtonVisible = (id, vis) => {
        const entry = entries.get(id);
        if (entry)
            entry.button.visible = Boolean(vis);
    };

    const getButton = id => entries.get(id)?.button ?? null;

    const focusStep = (idx, dir) => {
        const len = order.length;
        for (let step = 1; step <= len; step++) {
            const candidate = order[(idx + dir * step + len) % len];
            if (candidate.visible) {
                candidate.grab_key_focus?.();
                return Clutter.EVENT_STOP;
            }
        }
        return Clutter.EVENT_PROPAGATE;
    };

    const setButtons = list => {
        for (const entry of entries.values())
            entry.button.destroy?.();
        entries.clear();
        order.length = 0;

        list.forEach((b, idx) => {
            const btn = new St.Button({
                style_class: 'button magicbook-pill',
                label: b.short,
                can_focus: true,
                toggle_mode: true,
                checked: b.id === activeId,
                accessible_name: b.name || b.short,
            });
            const over = () => {
                captionLabel.text = b.hint || b.name || defaultCaption;
            };
            const back = () => {
                captionLabel.text = defaultCaption;
            };
            btn.connect('notify::hover', () => {
                if (btn.hover)
                    over();
                else if (!btn.has_key_focus?.())
                    back();
            });
            btn.connect('key-focus-in', over);
            btn.connect('key-focus-out', back);
            btn.connect('key-press-event', (_actor, event) => {
                const sym = event?.get_key_symbol?.();
                if (sym === Clutter.KEY_Right)
                    return focusStep(idx, 1);
                if (sym === Clutter.KEY_Left)
                    return focusStep(idx, -1);
                return Clutter.EVENT_PROPAGATE;
            });
            btn.connect('clicked', () => {
                btn.checked = b.id === activeId;
                b.onClick?.();
                if (!stay)
                    onActivate?.();
            });
            box.add_child?.(btn);
            entries.set(b.id, {spec: b, button: btn});
            order.push(btn);
        });
    };

    setButtons(buttons);

    return {
        item,
        captionLabel,
        setButtons,
        setActive,
        setCaption,
        setButtonVisible,
        getButton,
    };
}
