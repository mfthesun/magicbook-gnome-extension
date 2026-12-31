'use strict';

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {collectRefreshRates, parseColormgrDisplayProfile} from './logic.js';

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
    showNumLock: 'Переключатель Num Lock',
    showRefreshRate: 'Частота обновления экрана',
    showVrr: 'Переключатель VRR (переменная частота)',
    showColorMode: 'Цветовой режим дисплея (Стандарт / Vivid / HDR)',
    showColorModeSub: 'В стандартном режиме применяется системный ICC-профиль',
    showScreenAuto: 'Переключатель автояркости экрана',
    showAudioPresets: 'Пресеты звука EasyEffects',
    showCameraToggle: 'Переключатель веб-камеры',
    showBatteryPresets: 'Пресеты защиты батареи',
    showFanSpeeds: 'Обороты вентиляторов в меню',
    showFansSub: 'Показывать RPM в подзаголовке плитки',
    showTemps: 'Температуры CPU и SSD',
    showPowerWatts: 'Мощность зарядки / разряда (Вт)',
    showAlsLux: 'Освещённость (люксы) в меню',
    showBatHealth: 'Состояние и циклы батареи',
    groupOsd: 'Уведомления (OSD)',
    osdEnabled: 'Показывать OSD-уведомления расширения',
    suppressBuiltinOsd: 'Подавлять дублирующий OSD подсветки GNOME',
    osdNumLock: 'Переключение Num Lock',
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
    actToggleNumLock: 'Переключить Num Lock',
    actCycleBattery: 'Цикл защиты батареи',
    actCycleRate: 'Цикл частоты экрана',
    actToggleVrr: 'Переключить VRR',
    actToggleCamera: 'Переключить веб-камеру',
    actCycleAudio: 'Цикл пресета звука',
    actToggleTopOff: 'Зарядить до 100% один раз',
    actToggleAutoBright: 'Автояркость экрана',
    actOpenMenu: 'Открыть меню',
    actNone: 'Ничего не делать',
    groupKbdRestore: 'Клавиатура и восстановление',
    skipAutoCycle: 'Пропускать «Авто» в цикле подсветки',
    restoreRate: 'Восстанавливать частоту экрана при входе',
    restoreRateSub: 'Отключается при активной автосмене частоты от питания',
    restoreBattery: 'Восстанавливать пороги зарядки при входе',
    groupPowerAuto: 'Автоматизация по питанию',
    autoRatePower: 'Автосмена частоты экрана (сеть ↔ батарея)',
    acRate: 'Частота от сети',
    batRate: 'Частота от батареи',
    rateAutoMax: 'Авто (максимум)',
    rateAutoMin: 'Авто (минимум)',
    hzOpt: r => `${r} Гц`,
    autoProfilePower: 'Автосмена профиля питания (сеть ↔ батарея)',
    acProfile: 'Профиль от сети',
    batProfile: 'Профиль от батареи',
    profKeep: 'Не менять',
    profSaver: 'Энергосбережение',
    profBalanced: 'Сбалансированный',
    profPerf: 'Производительный',
    pageDiag: 'Диагностика',
    groupDiag: 'Оборудование и права доступа',
    diagRefresh: 'Обновить',
    diagStart: 'Запустить',
    diagStartHint: 'Запустит службу honor-dra-helper.service (попросит пароль)',
    diagApplyUdev: 'Применить udev',
    diagApplyUdevHint: 'Переприменит udev-правила для leds, platform и usb (попросит пароль)',
    diagKbd: 'Подсветка клавиатуры',
    diagFnLock: 'Fn-Lock',
    diagCharge: 'Защита батареи',
    diagFans: 'Вентиляторы (hwmon)',
    diagAls: 'Датчик освещённости (ALS)',
    diagCam: 'Веб-камера',
    diagAudio: 'Пресеты EasyEffects',
    diagIcc: 'Цветовой профиль (ICC)',
    diagIccEdid: 'EDID (по умолчанию)',
    diagHelper: 'Служба honor-dra-helper',
    diagRw: 'OK (чтение/запись)',
    diagRo: 'Только чтение (нет udev-прав)',
    diagMissing: 'Не найдено',
    diagActive: 'Активна',
    diagInactive: 'Не активна',
    diagPresetsFound: n => `Найдено: ${n}`,
    diagFansRpm: (f1, f2) => f2 !== null ? `${f1} / ${f2} об/мин` : `${f1} об/мин`,
    diagLux: v => `${Math.round(v)} лк`,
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
    showNumLock: 'Num Lock switch',
    showRefreshRate: 'Display refresh rate',
    showVrr: 'Variable refresh rate (VRR) switch',
    showColorMode: 'Display color mode (Standard / Vivid / HDR)',
    showColorModeSub: 'System ICC profile is used in Standard mode',
    showScreenAuto: 'Screen auto-brightness switch',
    showAudioPresets: 'EasyEffects audio presets',
    showCameraToggle: 'Webcam toggle',
    showBatteryPresets: 'Battery protection presets',
    showFanSpeeds: 'Fan speeds in menu',
    showFansSub: 'Show RPM in tile subtitle',
    showTemps: 'CPU and SSD temperatures',
    showPowerWatts: 'Charge / discharge wattage (W)',
    showAlsLux: 'Ambient light (lux) in menu',
    showBatHealth: 'Battery health and cycle count',
    groupOsd: 'On-screen notifications (OSD)',
    osdEnabled: 'Show extension OSD notifications',
    suppressBuiltinOsd: 'Suppress duplicate GNOME keyboard OSD',
    osdNumLock: 'Num Lock toggle',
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
    actToggleNumLock: 'Toggle Num Lock',
    actCycleBattery: 'Cycle battery preset',
    actCycleRate: 'Cycle refresh rate',
    actToggleVrr: 'Toggle VRR',
    actToggleCamera: 'Toggle webcam',
    actCycleAudio: 'Cycle audio preset',
    actToggleTopOff: 'Top off to 100% once',
    actToggleAutoBright: 'Screen auto-brightness',
    actOpenMenu: 'Open menu',
    actNone: 'Do nothing',
    groupKbdRestore: 'Keyboard & startup restore',
    skipAutoCycle: 'Skip Auto mode when cycling backlight',
    restoreRate: 'Restore refresh rate on login',
    restoreRateSub: 'Overridden when AC ↔ battery refresh-rate switching is enabled',
    restoreBattery: 'Restore battery thresholds on login',
    groupPowerAuto: 'Power-state automation',
    autoRatePower: 'Auto-switch refresh rate (AC ↔ battery)',
    acRate: 'Refresh rate on AC',
    batRate: 'Refresh rate on battery',
    rateAutoMax: 'Auto (highest)',
    rateAutoMin: 'Auto (lowest)',
    hzOpt: r => `${r} Hz`,
    autoProfilePower: 'Auto-switch power profile (AC ↔ battery)',
    acProfile: 'Profile on AC',
    batProfile: 'Profile on battery',
    profKeep: 'Keep current',
    profSaver: 'Power Saver',
    profBalanced: 'Balanced',
    profPerf: 'Performance',
    pageDiag: 'Diagnostics',
    groupDiag: 'Hardware and permissions',
    diagRefresh: 'Refresh',
    diagStart: 'Start',
    diagStartHint: 'Starts honor-dra-helper.service (asks for password)',
    diagApplyUdev: 'Apply udev',
    diagApplyUdevHint: 'Re-triggers udev rules for leds, platform and usb (asks for password)',
    diagKbd: 'Keyboard backlight',
    diagFnLock: 'Fn-Lock',
    diagCharge: 'Battery protection',
    diagFans: 'Fans (hwmon)',
    diagAls: 'Ambient light sensor (ALS)',
    diagCam: 'Webcam',
    diagAudio: 'EasyEffects presets',
    diagIcc: 'Color profile (ICC)',
    diagIccEdid: 'EDID (default)',
    diagHelper: 'honor-dra-helper service',
    diagRw: 'OK (read/write)',
    diagRo: 'Read-only (check udev)',
    diagMissing: 'Not found',
    diagActive: 'Active',
    diagInactive: 'Inactive',
    diagPresetsFound: n => `Found: ${n}`,
    diagFansRpm: (f1, f2) => f2 !== null ? `${f1} / ${f2} RPM` : `${f1} RPM`,
    diagLux: v => `${Math.round(v)} lux`,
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
    ['toggle-num-lock', T.actToggleNumLock],
    ['open-menu', T.actOpenMenu],
    ['none', T.actNone],
];

const LAPTOP_ACTIONS = [
    ['cycle-battery', T.actCycleBattery],
    ['cycle-rate', T.actCycleRate],
    ['toggle-vrr', T.actToggleVrr],
    ['toggle-camera', T.actToggleCamera],
    ['cycle-audio-preset', T.actCycleAudio],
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

const AC_RATE_OPTIONS = [
    [0, T.rateAutoMax],
    [165, T.hzOpt(165)],
    [120, T.hzOpt(120)],
    [60, T.hzOpt(60)],
];

const BAT_RATE_OPTIONS = [
    [0, T.rateAutoMin],
    [60, T.hzOpt(60)],
    [120, T.hzOpt(120)],
];

const AC_PROFILE_OPTIONS = [
    ['keep', T.profKeep],
    ['balanced', T.profBalanced],
    ['performance', T.profPerf],
];

const BAT_PROFILE_OPTIONS = [
    ['keep', T.profKeep],
    ['power-saver', T.profSaver],
    ['balanced', T.profBalanced],
];

const RESET_KEYS = [
    'show-kbd-tile', 'show-laptop-tile', 'swap-tiles', 'hide-builtin-kbd-toggle',
    'osd-enabled', 'suppress-builtin-kbd-osd', 'osd-num-lock', 'osd-ac-power', 'osd-weak-charger',
    'show-kbd-timers', 'show-fn-lock', 'show-num-lock', 'show-refresh-rate', 'show-vrr',
    'show-color-mode', 'show-screen-auto-brightness', 'show-audio-presets', 'show-camera-toggle',
    'show-battery-presets', 'show-fan-speeds', 'show-fans-in-subtitle', 'show-temps',
    'show-power-watts', 'show-als-lux', 'show-battery-health',
    'kbd-lmb-action', 'kbd-rmb-action', 'kbd-mmb-action',
    'laptop-lmb-action', 'laptop-rmb-action', 'laptop-mmb-action',
    'kbd-skip-auto-in-cycle', 'restore-refresh-rate', 'restore-charge-thresholds',
    'auto-refresh-rate-on-power', 'ac-refresh-rate', 'battery-refresh-rate',
    'auto-power-profile-on-power', 'ac-power-profile', 'battery-power-profile',
    'screen-auto-brightness', 'screen-auto-min-brightness', 'screen-auto-speed',
    'custom-battery-enabled', 'custom-battery-start', 'custom-battery-end',
    'kbd-auto-mode', 'charge-start-threshold', 'charge-end-threshold',
    'preferred-refresh-rate',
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

export function addIntCombo(group, settings, key, title, options) {
    const model = new Gtk.StringList();
    for (const [, label] of options)
        model.append(label);

    const row = new Adw.ComboRow({title, model});
    let syncing = false;

    const syncFromSettings = () => {
        syncing = true;
        try {
            const val = settings.get_int(key);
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
        if (entry && settings.get_int(key) !== entry[0])
            settings.set_int(key, entry[0]);
    });
    const setOptions = nextOptions => {
        syncing = true;
        try {
            options = nextOptions;
            const nextModel = new Gtk.StringList();
            for (const [, label] of options)
                nextModel.append(label);
            row.model = nextModel;
            syncFromSettings();
        } finally {
            syncing = false;
        }
    };
    const sigId = settings.connect(`changed::${key}`, syncFromSettings);
    row.connect('destroy', () => settings.disconnect(sigId));
    group.add(row);
    return {row, setOptions};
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

function fileExists(path) {
    return GLib.file_test(path, GLib.FileTest.EXISTS);
}

function readText(path, fallback = '') {
    try {
        const [, bytes] = GLib.file_get_contents(path);
        return new TextDecoder().decode(bytes).trim();
    } catch {
        return fallback;
    }
}

function listSubdirs(dirPath) {
    const dirs = [];
    try {
        const dir = Gio.File.new_for_path(dirPath);
        const iter = dir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        let info;
        while ((info = iter.next_file(null)) !== null)
            dirs.push(`${dirPath}/${info.get_name()}`);
    } catch {
        // Directory not present
    }
    return dirs;
}

function isWritable(path) {
    try {
        const info = Gio.File.new_for_path(path).query_info(
            'access::can-write', Gio.FileQueryInfoFlags.NONE, null);
        return info.get_attribute_boolean('access::can-write');
    } catch {
        return false;
    }
}

function setStatusLabel(label, text, kind) {
    label.label = text;
    for (const cls of ['success', 'warning', 'dim-label'])
        label.remove_css_class(cls);
    label.add_css_class(kind);
}

function makeDiagRow(group, title, subtitle = null) {
    const row = new Adw.ActionRow({title});
    if (subtitle)
        row.subtitle = subtitle;
    const label = new Gtk.Label({valign: Gtk.Align.CENTER});
    label.add_css_class('dim-label');
    row.add_suffix(label);
    group.add(row);
    return {row, label};
}

function checkSysfsRw(path) {
    if (!fileExists(path))
        return {text: T.diagMissing, kind: 'dim-label'};
    return isWritable(path)
        ? {text: T.diagRw, kind: 'success'}
        : {text: T.diagRo, kind: 'warning'};
}

function probeDiagFans() {
    for (const hwDir of listSubdirs('/sys/class/hwmon')) {
        const name = readText(`${hwDir}/name`);
        if ((name === 'huawei_wmi' || name === 'honor_fmi') && fileExists(`${hwDir}/fan1_input`)) {
            const f1 = parseInt(readText(`${hwDir}/fan1_input`, '0'), 10);
            const f2Path = `${hwDir}/fan2_input`;
            const f2 = fileExists(f2Path) ? parseInt(readText(f2Path, '0'), 10) : null;
            return {text: T.diagFansRpm(Number.isNaN(f1) ? 0 : f1, f2), kind: 'success'};
        }
    }
    return {text: T.diagMissing, kind: 'dim-label'};
}

function probeDiagAls() {
    for (const devDir of listSubdirs('/sys/bus/iio/devices')) {
        const name = readText(`${devDir}/name`);
        if (name.toLowerCase().includes('als') && fileExists(`${devDir}/in_illuminance_raw`)) {
            const raw = parseFloat(readText(`${devDir}/in_illuminance_raw`, '0'));
            const scale = parseFloat(readText(`${devDir}/in_illuminance_scale`, '1')) || 1;
            const offset = parseFloat(readText(`${devDir}/in_illuminance_offset`, '0')) || 0;
            const lux = Number.isNaN(raw) ? 0 : Math.max(0, (raw + offset) * scale);
            return {text: T.diagLux(lux), kind: 'success'};
        }
    }
    return {text: T.diagMissing, kind: 'dim-label'};
}

function probeDiagCamera() {
    let fallback = null;
    for (const devDir of listSubdirs('/sys/bus/usb/devices')) {
        const base = devDir.split('/').pop() ?? '';
        if (base.includes(':'))
            continue;
        const vid = readText(`${devDir}/idVendor`);
        if (!vid || vid === '1d6b' || !fileExists(`${devDir}/authorized`))
            continue;
        const pid = readText(`${devDir}/idProduct`);
        const product = readText(`${devDir}/product`);
        if (vid.toLowerCase() === '3277' && pid.toLowerCase() === '009f')
            return checkSysfsRw(`${devDir}/authorized`);
        if (!fallback && /camera|webcam/i.test(product))
            fallback = checkSysfsRw(`${devDir}/authorized`);
    }
    return fallback ?? {text: T.diagMissing, kind: 'dim-label'};
}

function probeDiagAudio() {
    const home = GLib.get_home_dir();
    const names = [
        'Honor MagicBook Pro 16 Reconstructed - Standard.json',
        'Honor MagicBook Pro 16 Reconstructed - Cinema.json',
        'Honor MagicBook Pro 16 Reconstructed - Music.json',
        'Honor MagicBook Pro 16 Reconstructed - Night.json',
    ];
    for (const dir of [
        `${home}/.var/app/com.github.wwmm.easyeffects/data/easyeffects/output`,
        `${GLib.get_user_data_dir()}/easyeffects/output`,
        `${GLib.get_user_config_dir()}/easyeffects/output`,
    ]) {
        const count = names.filter(n => fileExists(`${dir}/${n}`)).length;
        if (count >= 2)
            return {text: T.diagPresetsFound(count), kind: 'success'};
    }
    return {text: T.diagMissing, kind: 'dim-label'};
}

function filterProfileOptions(options, supported, currentVal) {
    if (!supported || supported.length === 0)
        return options;
    const allowed = new Set(['keep', ...supported]);
    if (currentVal)
        allowed.add(currentVal);
    return options.filter(([id]) => allowed.has(id));
}

function readSupportedPowerProfiles() {
    try {
        const reply = Gio.DBus.system.call_sync(
            'org.freedesktop.UPower.PowerProfiles',
            '/org/freedesktop/UPower/PowerProfiles',
            'org.freedesktop.DBus.Properties',
            'Get',
            new GLib.Variant('(ss)', ['org.freedesktop.UPower.PowerProfiles', 'Profiles']),
            null,
            Gio.DBusCallFlags.NONE,
            1000,
            null
        );
        const [value] = reply.recursiveUnpack();
        const profiles = (Array.isArray(value) ? value : [])
            .map(entry => entry?.Profile?.deepUnpack?.() ?? entry?.Profile)
            .filter(p => typeof p === 'string' && p.length > 0);
        if (profiles.length > 0)
            return profiles;
    } catch {
        // Fall back to standard PPD profiles when D-Bus is unavailable
    }
    return ['power-saver', 'balanced', 'performance'];
}

export default class MagicBookPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(600, 680);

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
        const numLockRow = addSwitch(sectionsGroup, settings, 'show-num-lock', T.showNumLock);
        const refreshRateRow = addSwitch(sectionsGroup, settings, 'show-refresh-rate', T.showRefreshRate);
        const vrrRow = addSwitch(sectionsGroup, settings, 'show-vrr', T.showVrr);
        const colorModeRow = addSwitch(sectionsGroup, settings, 'show-color-mode', T.showColorMode, T.showColorModeSub);
        const screenAutoRow = addSwitch(sectionsGroup, settings, 'show-screen-auto-brightness', T.showScreenAuto);
        const audioRow = addSwitch(sectionsGroup, settings, 'show-audio-presets', T.showAudioPresets);
        const cameraRow = addSwitch(sectionsGroup, settings, 'show-camera-toggle', T.showCameraToggle);
        const batPresetsRow = addSwitch(sectionsGroup, settings, 'show-battery-presets', T.showBatteryPresets);
        const fanSpeedsRow = addSwitch(sectionsGroup, settings, 'show-fan-speeds', T.showFanSpeeds);
        const fansSubRow = addSwitch(sectionsGroup, settings, 'show-fans-in-subtitle', T.showFansSub);
        const tempsRow = addSwitch(sectionsGroup, settings, 'show-temps', T.showTemps);
        const wattsRow = addSwitch(sectionsGroup, settings, 'show-power-watts', T.showPowerWatts);
        const luxRow = addSwitch(sectionsGroup, settings, 'show-als-lux', T.showAlsLux);
        const batHealthRow = addSwitch(sectionsGroup, settings, 'show-battery-health', T.showBatHealth);
        for (const row of [kbdTimersRow, fnLockRow, numLockRow])
            settings.bind('show-kbd-tile', row, 'sensitive', Gio.SettingsBindFlags.GET);
        for (const row of [
            refreshRateRow, vrrRow, colorModeRow, screenAutoRow, audioRow, cameraRow,
            batPresetsRow, fanSpeedsRow, fansSubRow, tempsRow, luxRow, batHealthRow,
        ])
            settings.bind('show-laptop-tile', row, 'sensitive', Gio.SettingsBindFlags.GET);
        const syncWattsSensitive = () => {
            wattsRow.sensitive = settings.get_boolean('show-laptop-tile') &&
                settings.get_boolean('show-battery-health');
        };
        syncWattsSensitive();
        const wattsSig1 = settings.connect('changed::show-laptop-tile', syncWattsSensitive);
        const wattsSig2 = settings.connect('changed::show-battery-health', syncWattsSensitive);
        wattsRow.connect('destroy', () => {
            settings.disconnect(wattsSig1);
            settings.disconnect(wattsSig2);
        });
        uiPage.add(sectionsGroup);

        const osdGroup = new Adw.PreferencesGroup({title: T.groupOsd});
        addSwitch(osdGroup, settings, 'osd-enabled', T.osdEnabled);
        addSwitch(osdGroup, settings, 'suppress-builtin-kbd-osd', T.suppressBuiltinOsd);
        const numOsdRow = addSwitch(osdGroup, settings, 'osd-num-lock', T.osdNumLock);
        const acOsdRow = addSwitch(osdGroup, settings, 'osd-ac-power', T.osdAcPower);
        const weakOsdRow = addSwitch(osdGroup, settings, 'osd-weak-charger', T.osdWeakCharger, T.osdWeakChargerSub);
        settings.bind('osd-enabled', numOsdRow, 'sensitive', Gio.SettingsBindFlags.GET);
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
        const diagCancellable = new Gio.Cancellable();

        const restoreGroup = new Adw.PreferencesGroup({title: T.groupKbdRestore});
        addSwitch(restoreGroup, settings, 'kbd-skip-auto-in-cycle', T.skipAutoCycle);
        const restoreRateRow = addSwitch(restoreGroup, settings, 'restore-refresh-rate', T.restoreRate, T.restoreRateSub);
        settings.bind(
            'auto-refresh-rate-on-power',
            restoreRateRow,
            'sensitive',
            Gio.SettingsBindFlags.GET | Gio.SettingsBindFlags.INVERT_BOOLEAN
        );
        addSwitch(restoreGroup, settings, 'restore-charge-thresholds', T.restoreBattery);
        behaviorPage.add(restoreGroup);

        const powerAutoGroup = new Adw.PreferencesGroup({title: T.groupPowerAuto});
        addSwitch(powerAutoGroup, settings, 'auto-refresh-rate-on-power', T.autoRatePower);
        const acRate = addIntCombo(powerAutoGroup, settings, 'ac-refresh-rate', T.acRate, AC_RATE_OPTIONS);
        const batRate = addIntCombo(powerAutoGroup, settings, 'battery-refresh-rate', T.batRate, BAT_RATE_OPTIONS);
        const acRateRow = acRate.row;
        const batRateRow = batRate.row;
        settings.bind('auto-refresh-rate-on-power', acRateRow, 'sensitive', Gio.SettingsBindFlags.GET);
        settings.bind('auto-refresh-rate-on-power', batRateRow, 'sensitive', Gio.SettingsBindFlags.GET);
        Gio.DBus.session.call(
            'org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'GetCurrentState',
            null, null, Gio.DBusCallFlags.NONE, -1, diagCancellable,
            (_conn, res) => {
                try {
                    const reply = Gio.DBus.session.call_finish(res);
                    const [, monitors] = reply.deepUnpack();
                    const rates = collectRefreshRates(monitors);
                    if (rates.length) {
                        acRate.setOptions([[0, T.rateAutoMax], ...[...rates].reverse().map(hz => [hz, T.hzOpt(hz)])]);
                        batRate.setOptions([[0, T.rateAutoMin], ...rates.map(hz => [hz, T.hzOpt(hz)])]);
                    }
                } catch {
                    // Keep the static options when DisplayConfig is unavailable
                }
            }
        );
        addSwitch(powerAutoGroup, settings, 'auto-power-profile-on-power', T.autoProfilePower);
        const supportedProfiles = readSupportedPowerProfiles();
        const acProfileOpts = filterProfileOptions(AC_PROFILE_OPTIONS, supportedProfiles, settings.get_string('ac-power-profile'));
        const batProfileOpts = filterProfileOptions(BAT_PROFILE_OPTIONS, supportedProfiles, settings.get_string('battery-power-profile'));
        const acProfRow = addCombo(powerAutoGroup, settings, 'ac-power-profile', T.acProfile, acProfileOpts);
        const batProfRow = addCombo(powerAutoGroup, settings, 'battery-power-profile', T.batProfile, batProfileOpts);
        settings.bind('auto-power-profile-on-power', acProfRow, 'sensitive', Gio.SettingsBindFlags.GET);
        settings.bind('auto-power-profile-on-power', batProfRow, 'sensitive', Gio.SettingsBindFlags.GET);
        behaviorPage.add(powerAutoGroup);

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

        // Page 4: Diagnostics
        const diagPage = new Adw.PreferencesPage({
            title: T.pageDiag,
            icon_name: 'dialog-information-symbolic',
        });
        const headerBox = new Gtk.Box({spacing: 6, valign: Gtk.Align.CENTER});
        const applyUdevBtn = new Gtk.Button({
            label: T.diagApplyUdev,
            tooltip_text: T.diagApplyUdevHint,
            valign: Gtk.Align.CENTER,
            visible: false,
        });
        const refreshBtn = new Gtk.Button({
            label: T.diagRefresh,
            valign: Gtk.Align.CENTER,
        });
        headerBox.append(applyUdevBtn);
        headerBox.append(refreshBtn);
        const diagGroup = new Adw.PreferencesGroup({
            title: T.groupDiag,
            header_suffix: headerBox,
        });
        const diagKbd = makeDiagRow(diagGroup, T.diagKbd, '/sys/class/leds/platform::kbd_backlight');
        const diagFnLock = makeDiagRow(diagGroup, T.diagFnLock, '/sys/devices/platform/huawei-wmi/fn_lock_state');
        const diagCharge = makeDiagRow(diagGroup, T.diagCharge, '/sys/devices/platform/huawei-wmi/charge_control_thresholds');
        const diagFans = makeDiagRow(diagGroup, T.diagFans);
        const diagAls = makeDiagRow(diagGroup, T.diagAls);
        const diagCam = makeDiagRow(diagGroup, T.diagCam);
        const diagAudio = makeDiagRow(diagGroup, T.diagAudio);
        const diagIcc = makeDiagRow(diagGroup, T.diagIcc);
        const diagHelper = makeDiagRow(diagGroup, T.diagHelper, 'honor-dra-helper.service');
        const startHelperBtn = new Gtk.Button({
            label: T.diagStart,
            tooltip_text: T.diagStartHint,
            valign: Gtk.Align.CENTER,
            visible: false,
        });
        diagHelper.row.add_suffix(startHelperBtn);
        window.connect('close-request', () => {
            diagCancellable.cancel();
            return false;
        });

        const runPkexec = (argv, btn) => {
            btn.sensitive = false;
            try {
                const proc = Gio.Subprocess.new(
                    ['pkexec', ...argv],
                    Gio.SubprocessFlags.NONE
                );
                proc.wait_check_async(diagCancellable, (p, res) => {
                    btn.sensitive = true;
                    try {
                        p.wait_check_finish(res);
                    } catch {
                        // Cancelled or rejected by user
                    }
                    refreshDiag();
                });
            } catch {
                btn.sensitive = true;
                refreshDiag();
            }
        };

        const refreshDiag = () => {
            const ledDir = '/sys/class/leds/platform::kbd_backlight';
            const kbdRes = checkSysfsRw(`${ledDir}/brightness`);
            const extras = [];
            if (fileExists(`${ledDir}/auto_mode`))
                extras.push('auto_mode');
            if (fileExists(`${ledDir}/stop_timeout`))
                extras.push('stop_timeout');
            diagKbd.row.subtitle = extras.length > 0 ? `${ledDir} (${extras.join(', ')})` : ledDir;
            setStatusLabel(diagKbd.label, kbdRes.text, kbdRes.kind);

            const fnRes = checkSysfsRw('/sys/devices/platform/huawei-wmi/fn_lock_state');
            setStatusLabel(diagFnLock.label, fnRes.text, fnRes.kind);

            const chRes = checkSysfsRw('/sys/devices/platform/huawei-wmi/charge_control_thresholds');
            setStatusLabel(diagCharge.label, chRes.text, chRes.kind);

            const fansRes = probeDiagFans();
            setStatusLabel(diagFans.label, fansRes.text, fansRes.kind);

            const alsRes = probeDiagAls();
            setStatusLabel(diagAls.label, alsRes.text, alsRes.kind);

            const camRes = probeDiagCamera();
            setStatusLabel(diagCam.label, camRes.text, camRes.kind);

            applyUdevBtn.visible = [kbdRes, fnRes, chRes, camRes].some(r => r.kind === 'warning');

            const audioRes = probeDiagAudio();
            setStatusLabel(diagAudio.label, audioRes.text, audioRes.kind);

            try {
                const launcher = new Gio.SubprocessLauncher({
                    flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE,
                });
                launcher.setenv('LC_ALL', 'C', true);
                const proc = launcher.spawnv(['colormgr', 'get-devices-by-kind', 'display']);
                proc.communicate_utf8_async(null, diagCancellable, (p, res) => {
                    try {
                        const [, stdout] = p.communicate_utf8_finish(res);
                        const iccPath = parseColormgrDisplayProfile(stdout);
                        if (!iccPath) {
                            diagIcc.row.subtitle = '';
                            setStatusLabel(diagIcc.label, T.diagMissing, 'dim-label');
                            return;
                        }
                        diagIcc.row.subtitle = iccPath;
                        const base = iccPath.split('/').pop() ?? iccPath;
                        if (base.startsWith('edid-')) {
                            setStatusLabel(diagIcc.label, T.diagIccEdid, 'dim-label');
                        } else {
                            const nice = base.replace(/\.(icc|icm)$/i, '').replace(/_/g, ' ');
                            setStatusLabel(diagIcc.label, nice, 'success');
                        }
                    } catch {
                        // Cancelled or unavailable
                    }
                });
            } catch {
                diagIcc.row.subtitle = '';
                setStatusLabel(diagIcc.label, T.diagMissing, 'dim-label');
            }

            try {
                const proc = Gio.Subprocess.new(
                    ['systemctl', 'is-active', 'honor-dra-helper.service'],
                    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE
                );
                proc.communicate_utf8_async(null, diagCancellable, (p, res) => {
                    try {
                        const [, stdout] = p.communicate_utf8_finish(res);
                        const active = (stdout ?? '').trim() === 'active';
                        startHelperBtn.visible = !active;
                        setStatusLabel(
                            diagHelper.label,
                            active ? T.diagActive : T.diagInactive,
                            active ? 'success' : 'dim-label'
                        );
                    } catch {
                        // Cancelled or unavailable
                    }
                });
            } catch {
                startHelperBtn.visible = false;
                setStatusLabel(diagHelper.label, T.diagMissing, 'dim-label');
            }
        };

        applyUdevBtn.connect('clicked', () => {
            runPkexec([
                '/usr/bin/sh', '-c',
                'udevadm control --reload-rules && udevadm trigger --subsystem-match=leds --subsystem-match=platform --subsystem-match=usb',
            ], applyUdevBtn);
        });
        startHelperBtn.connect('clicked', () => {
            runPkexec(['/usr/bin/systemctl', 'start', 'honor-dra-helper.service'], startHelperBtn);
        });
        refreshBtn.connect('clicked', refreshDiag);
        refreshDiag();
        diagPage.add(diagGroup);
        window.add(diagPage);
    }
}
