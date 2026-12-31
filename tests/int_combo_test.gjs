'use strict';

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import {addIntCombo} from 'file:///tmp/magicbook-prefs-testable.mjs';

Adw.init();
const settings = new Gio.Settings({schema_id: 'org.gnome.shell.extensions.magicbook-kbd'});
settings.set_int('ac-refresh-rate', 120);
const group = new Adw.PreferencesGroup();
const combo = addIntCombo(group, settings, 'ac-refresh-rate', 'AC', [
    [0, 'Auto'], [60, '60 Hz'], [120, '120 Hz'],
]);
combo.setOptions([
    [0, 'Auto'], [60, '60 Hz'], [120, '120 Hz'], [165, '165 Hz'],
]);
const selected = settings.get_int('ac-refresh-rate');
if (selected !== 120)
    throw new Error(`Saved rate changed to ${selected}`);
if (combo.row.selected !== 2)
    throw new Error(`Selected row changed to ${combo.row.selected}`);
print('INT_COMBO_TEST: selected rate preserved at 120 Hz');
