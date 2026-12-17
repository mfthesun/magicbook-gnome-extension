'use strict';

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const IS_RU = GLib.get_language_names().some(l => l.startsWith('ru'));

const T = IS_RU ? {
    pageUi: 'Интерфейс',
    pageClicks: 'Нажатия',
    pageBehavior: 'Поведение',
    groupTiles: 'Плитки быстрых настроек',
    showKbdTile: 'Плитка «Клавиатура»',
    showLaptopTile: 'Плитка «Ноутбук»',
    swapTiles: 'Поменять плитки местами',
    swapTilesSub: 'Показывать «Ноутбук» перед «Клавиатурой»',
    hideBuiltinKbd: 'Скрыть встроенную плитку клавиатуры GNOME',
    groupSections: 'Секции в меню',
    showKbdTimers: 'Таймеры автовыключения подсветки',
    showFnLock: 'Переключатель Fn-Lock',
    showRefreshRate: 'Частота обновления экрана',
    showScreenAuto: 'Переключатель автояркости экрана',
    showBatteryPresets: 'Пресеты защиты батареи',
    showFanSpeeds: 'Обороты вентиляторов в меню',
    showFansSub: 'Показывать RPM в подзаголовке плитки',
    showBatHealth: 'Состояние и циклы батареи',
    groupOsd: 'Уведомления (OSD)',
    osdEnabled: 'Показывать OSD-уведомления расширения',
    suppressBuiltinOsd: 'Подавлять дублирующий OSD подсветки GNOME',
    osdAcPower: 'Подключение / отключение зарядки',
    osdWeakCharger: 'Предупреждение о слабой зарядке',
    osdWeakChargerSub: 'Если батарея разряжается при подключённом питании',
    groupKbdClicks: 'Плитка «Клавиатура»',
    groupLaptopClicks: 'Плитка «Ноутбук»',
    lmb: 'Левая кнопка (1 палец)',
    rmb: 'Правая кнопка (2 пальца)',
    mmb: 'Средняя кнопка (3 пальца)',
    actCycleMode: 'Цикл подсветки',
    actTogglePower: 'Вкл / выкл подсветку',
    actCycleTimeout: 'Цикл таймера автовыключения',
    actToggleFnLock: 'Переключить Fn-Lock',
    actCycleBattery: 'Цикл защиты батареи',
    actCycleRate: 'Цикл частоты экрана',
    actToggleTopOff: 'Зарядить до 100% один раз',
    actToggleAutoBright: 'Автояркость экрана',
    actOpenMenu: 'Открыть меню',
    actNone: 'Ничего не делать',
    groupKbdRestore: 'Клавиатура и восстановление',
    skipAutoCycle: 'Пропускать «Авто» в цикле подсветки',
    restoreRate: 'Восстанавливать частоту экрана при входе',
    restoreBattery: 'Восстанавливать пороги зарядки при входе',
    groupScreenAls: 'Автояркость экрана',
    screenAutoEnable: 'Включить автояркость экрана',
    screenAutoMin: 'Минимальная яркость (%)',
    screenAutoSpeed: 'Скорость реакции',
    speedFast: 'Быстрая (1 с)',
    speedNormal: 'Обычная (2 с)',
    speedSmooth: 'Плавная (3 с)',
    groupCustomBat: 'Свой пресет батареи',
    customBatEnable: 'Добавить свой пресет в меню и цикл',
    customBatStart: 'Порог начала зарядки (%)',
    customBatEnd: 'Порог остановки зарядки (%)',
    groupReset: 'Сброс',
    resetRow: 'Сбросить настройки по умолчанию',
    resetBtn: 'Сбросить',
    resetToast: 'Настройки сброшены по умолчанию',
} : {
    pageUi: 'Interface',
    pageClicks: 'Clicks',
    pageBehavior: 'Behavior',
    groupTiles: 'Quick Settings tiles',
    showKbdTile: 'Keyboard tile',
    showLaptopTile: 'Laptop tile',
    swapTiles: 'Swap tiles order',
    swapTilesSub: 'Show Laptop tile before Keyboard tile',
    hideBuiltinKbd: 'Hide built-in GNOME keyboard toggle',
    groupSections: 'Menu sections',
    showKbdTimers: 'Keyboard auto-off timers',
    showFnLock: 'Fn-Lock switch',
    showRefreshRate: 'Display refresh rate',
    showScreenAuto: 'Screen auto-brightness switch',
    showBatteryPresets: 'Battery protection presets',
    showFanSpeeds: 'Fan speeds in menu',
    showFansSub: 'Show RPM in tile subtitle',
    showBatHealth: 'Battery health and cycle count',
    groupOsd: 'On-screen notifications (OSD)',
    osdEnabled: 'Show extension OSD notifications',
    suppressBuiltinOsd: 'Suppress duplicate GNOME keyboard OSD',
    osdAcPower: 'Charger connected / disconnected',
    osdWeakCharger: 'Weak charger warning',
    osdWeakChargerSub: 'When battery discharges while plugged in',
    groupKbdClicks: 'Keyboard tile',
    groupLaptopClicks: 'Laptop tile',
    lmb: 'Left click (1 finger)',
    rmb: 'Right click (2 fingers)',
    mmb: 'Middle click (3 fingers)',
    actCycleMode: 'Cycle backlight mode',
    actTogglePower: 'Toggle backlight on/off',
    actCycleTimeout: 'Cycle auto-off timer',
    actToggleFnLock: 'Toggle Fn-Lock',
    actCycleBattery: 'Cycle battery preset',
    actCycleRate: 'Cycle refresh rate',
    actToggleTopOff: 'Top off to 100% once',
    actToggleAutoBright: 'Screen auto-brightness',
    actOpenMenu: 'Open menu',
    actNone: 'Do nothing',
    groupKbdRestore: 'Keyboard & startup restore',
    skipAutoCycle: 'Skip Auto mode when cycling backlight',
    restoreRate: 'Restore refresh rate on login',
    restoreBattery: 'Restore battery thresholds on login',
    groupScreenAls: 'Screen auto-brightness',
    screenAutoEnable: 'Enable screen auto-brightness',
    screenAutoMin: 'Minimum brightness (%)',
    screenAutoSpeed: 'Response speed',
    speedFast: 'Fast (1 s)',
    speedNormal: 'Normal (2 s)',
    speedSmooth: 'Smooth (3 s)',
    groupCustomBat: 'Custom battery preset',
    customBatEnable: 'Add custom preset to menu and cycle',
    customBatStart: 'Start charging threshold (%)',
    customBatEnd: 'Stop charging threshold (%)',
    groupReset: 'Reset',
    resetRow: 'Reset all preferences to defaults',
    resetBtn: 'Reset',
    resetToast: 'Preferences reset to defaults',
};

const KBD_ACTIONS = [
    ['cycle-mode', T.actCycleMode],
    ['toggle-power', T.actTogglePower],
    ['cycle-timeout', T.actCycleTimeout],
    ['toggle-fn-lock', T.actToggleFnLock],
    ['open-menu', T.actOpenMenu],
    ['none', T.actNone],
];

const LAPTOP_ACTIONS = [
    ['cycle-battery', T.actCycleBattery],
    ['cycle-rate', T.actCycleRate],
    ['toggle-top-off', T.actToggleTopOff],
    ['toggle-auto-brightness', T.actToggleAutoBright],
    ['open-menu', T.actOpenMenu],
    ['none', T.actNone],
];

const SPEED_OPTIONS = [
    ['fast', T.speedFast],
    ['normal', T.speedNormal],
    ['smooth', T.speedSmooth],
];

const RESET_KEYS = [
    'show-kbd-tile', 'show-laptop-tile', 'swap-tiles', 'hide-builtin-kbd-toggle',
    'osd-enabled', 'suppress-builtin-kbd-osd', 'osd-ac-power', 'osd-weak-charger',
    'show-kbd-timers', 'show-fn-lock', 'show-refresh-rate', 'show-screen-auto-brightness',
    'show-battery-presets', 'show-fan-speeds', 'show-fans-in-subtitle', 'show-battery-health',
    'kbd-lmb-action', 'kbd-rmb-action', 'kbd-mmb-action',
    'laptop-lmb-action', 'laptop-rmb-action', 'laptop-mmb-action',
    'kbd-skip-auto-in-cycle', 'restore-refresh-rate', 'restore-charge-thresholds',
    'screen-auto-brightness', 'screen-auto-min-brightness', 'screen-auto-speed',
    'custom-battery-enabled', 'custom-battery-start', 'custom-battery-end',
];

function addSwitch(group, settings, key, title, subtitle = null) {
    const row = new Adw.SwitchRow({title});
    if (subtitle)
        row.subtitle = subtitle;
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
    return row;
}

function addCombo(group, settings, key, title, options) {
    const model = new Gtk.StringList();
    for (const [, label] of options)
        model.append(label);

    const row = new Adw.ComboRow({title, model});
    let syncing = false;

    const syncFromSettings = () => {
        syncing = true;
        try {
            const val = settings.get_string(key);
            const idx = options.findIndex(([id]) => id === val);
            row.selected = idx >= 0 ? idx : 0;
        } finally {
            syncing = false;
        }
    };

    syncFromSettings();
    row.connect('notify::selected', () => {
        if (syncing)
            return;
        const entry = options[row.selected];
        if (entry && settings.get_string(key) !== entry[0])
            settings.set_string(key, entry[0]);
    });
    const sigId = settings.connect(`changed::${key}`, syncFromSettings);
    row.connect('destroy', () => settings.disconnect(sigId));
    group.add(row);
    return row;
}

function addSpin(group, settings, key, title, min, max, step = 1) {
    const adj = new Gtk.Adjustment({
        lower: min,
        upper: max,
        step_increment: step,
        page_increment: 5,
        value: settings.get_int(key),
    });
    const row = new Adw.SpinRow({title, adjustment: adj});
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
    return row;
}

export default class MagicBookPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(560, 640);

        // Page 1: Interface
        const uiPage = new Adw.PreferencesPage({
            title: T.pageUi,
            icon_name: 'preferences-desktop-display-symbolic',
        });

        const tilesGroup = new Adw.PreferencesGroup({title: T.groupTiles});
        addSwitch(tilesGroup, settings, 'show-kbd-tile', T.showKbdTile);
        addSwitch(tilesGroup, settings, 'show-laptop-tile', T.showLaptopTile);
        addSwitch(tilesGroup, settings, 'swap-tiles', T.swapTiles, T.swapTilesSub);
        addSwitch(tilesGroup, settings, 'hide-builtin-kbd-toggle', T.hideBuiltinKbd);
        uiPage.add(tilesGroup);

        const sectionsGroup = new Adw.PreferencesGroup({title: T.groupSections});
        const kbdTimersRow = addSwitch(sectionsGroup, settings, 'show-kbd-timers', T.showKbdTimers);
        const fnLockRow = addSwitch(sectionsGroup, settings, 'show-fn-lock', T.showFnLock);
        const refreshRateRow = addSwitch(sectionsGroup, settings, 'show-refresh-rate', T.showRefreshRate);
        const screenAutoRow = addSwitch(sectionsGroup, settings, 'show-screen-auto-brightness', T.showScreenAuto);
        const batPresetsRow = addSwitch(sectionsGroup, settings, 'show-battery-presets', T.showBatteryPresets);
        const fanSpeedsRow = addSwitch(sectionsGroup, settings, 'show-fan-speeds', T.showFanSpeeds);
        const fansSubRow = addSwitch(sectionsGroup, settings, 'show-fans-in-subtitle', T.showFansSub);
        const batHealthRow = addSwitch(sectionsGroup, settings, 'show-battery-health', T.showBatHealth);
        for (const row of [kbdTimersRow, fnLockRow])
            settings.bind('show-kbd-tile', row, 'sensitive', Gio.SettingsBindFlags.GET);
        for (const row of [refreshRateRow, screenAutoRow, batPresetsRow, fanSpeedsRow, fansSubRow, batHealthRow])
            settings.bind('show-laptop-tile', row, 'sensitive', Gio.SettingsBindFlags.GET);
        uiPage.add(sectionsGroup);

        const osdGroup = new Adw.PreferencesGroup({title: T.groupOsd});
        addSwitch(osdGroup, settings, 'osd-enabled', T.osdEnabled);
        addSwitch(osdGroup, settings, 'suppress-builtin-kbd-osd', T.suppressBuiltinOsd);
        const acOsdRow = addSwitch(osdGroup, settings, 'osd-ac-power', T.osdAcPower);
        const weakOsdRow = addSwitch(osdGroup, settings, 'osd-weak-charger', T.osdWeakCharger, T.osdWeakChargerSub);
        settings.bind('osd-enabled', acOsdRow, 'sensitive', Gio.SettingsBindFlags.GET);
        settings.bind('osd-enabled', weakOsdRow, 'sensitive', Gio.SettingsBindFlags.GET);
        uiPage.add(osdGroup);
        window.add(uiPage);

        // Page 2: Clicks
        const clicksPage = new Adw.PreferencesPage({
            title: T.pageClicks,
            icon_name: 'input-mouse-symbolic',
        });

        const kbdClicksGroup = new Adw.PreferencesGroup({title: T.groupKbdClicks});
        addCombo(kbdClicksGroup, settings, 'kbd-lmb-action', T.lmb, KBD_ACTIONS);
        addCombo(kbdClicksGroup, settings, 'kbd-rmb-action', T.rmb, KBD_ACTIONS);
        addCombo(kbdClicksGroup, settings, 'kbd-mmb-action', T.mmb, KBD_ACTIONS);
        clicksPage.add(kbdClicksGroup);

        const laptopClicksGroup = new Adw.PreferencesGroup({title: T.groupLaptopClicks});
        addCombo(laptopClicksGroup, settings, 'laptop-lmb-action', T.lmb, LAPTOP_ACTIONS);
        addCombo(laptopClicksGroup, settings, 'laptop-rmb-action', T.rmb, LAPTOP_ACTIONS);
        addCombo(laptopClicksGroup, settings, 'laptop-mmb-action', T.mmb, LAPTOP_ACTIONS);
        clicksPage.add(laptopClicksGroup);
        window.add(clicksPage);

        // Page 3: Behavior
        const behaviorPage = new Adw.PreferencesPage({
            title: T.pageBehavior,
            icon_name: 'preferences-system-symbolic',
        });

        const restoreGroup = new Adw.PreferencesGroup({title: T.groupKbdRestore});
        addSwitch(restoreGroup, settings, 'kbd-skip-auto-in-cycle', T.skipAutoCycle);
        addSwitch(restoreGroup, settings, 'restore-refresh-rate', T.restoreRate);
        addSwitch(restoreGroup, settings, 'restore-charge-thresholds', T.restoreBattery);
        behaviorPage.add(restoreGroup);

        const alsGroup = new Adw.PreferencesGroup({title: T.groupScreenAls});
        addSwitch(alsGroup, settings, 'screen-auto-brightness', T.screenAutoEnable);
        const minRow = addSpin(alsGroup, settings, 'screen-auto-min-brightness', T.screenAutoMin, 5, 40);
        const speedRow = addCombo(alsGroup, settings, 'screen-auto-speed', T.screenAutoSpeed, SPEED_OPTIONS);
        settings.bind('screen-auto-brightness', minRow, 'sensitive', Gio.SettingsBindFlags.GET);
        settings.bind('screen-auto-brightness', speedRow, 'sensitive', Gio.SettingsBindFlags.GET);
        behaviorPage.add(alsGroup);

        const customBatGroup = new Adw.PreferencesGroup({title: T.groupCustomBat});
        addSwitch(customBatGroup, settings, 'custom-battery-enabled', T.customBatEnable);
        const startSpin = addSpin(customBatGroup, settings, 'custom-battery-start', T.customBatStart, 10, 95, 5);
        const endSpin = addSpin(customBatGroup, settings, 'custom-battery-end', T.customBatEnd, 20, 100, 5);
        settings.bind('custom-battery-enabled', startSpin, 'sensitive', Gio.SettingsBindFlags.GET);
        settings.bind('custom-battery-enabled', endSpin, 'sensitive', Gio.SettingsBindFlags.GET);
        startSpin.connect('notify::value', () => {
            if (startSpin.value >= endSpin.value)
                endSpin.value = Math.min(100, startSpin.value + 5);
        });
        endSpin.connect('notify::value', () => {
            if (endSpin.value <= startSpin.value)
                startSpin.value = Math.max(10, endSpin.value - 5);
        });
        behaviorPage.add(customBatGroup);

        const resetGroup = new Adw.PreferencesGroup({title: T.groupReset});
        const resetRow = new Adw.ActionRow({title: T.resetRow});
        const resetBtn = new Gtk.Button({
            label: T.resetBtn,
            valign: Gtk.Align.CENTER,
        });
        resetBtn.add_css_class('destructive-action');
        resetBtn.connect('clicked', () => {
            for (const key of RESET_KEYS)
                settings.reset(key);
            window.add_toast(new Adw.Toast({title: T.resetToast, timeout: 3}));
        });
        resetRow.add_suffix(resetBtn);
        resetRow.activatable_widget = resetBtn;
        resetGroup.add(resetRow);
        behaviorPage.add(resetGroup);

        window.add(behaviorPage);
    }
}
