'use strict';

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import UPower from 'gi://UPowerGlib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const LED_DIR = '/sys/class/leds/platform::kbd_backlight';
const BRIGHTNESS_PATH = `${LED_DIR}/brightness`;
const MAX_BRIGHTNESS_PATH = `${LED_DIR}/max_brightness`;
const HW_CHANGED_PATH = `${LED_DIR}/brightness_hw_changed`;
const AUTO_MODE_PATH = `${LED_DIR}/auto_mode`;
const STOP_TIMEOUT_PATH = `${LED_DIR}/stop_timeout`;
const CHARGE_THRESH_PATH = '/sys/devices/platform/huawei-wmi/charge_control_thresholds';
const FN_LOCK_PATH = '/sys/devices/platform/huawei-wmi/fn_lock_state';
const OSD_TRIGGER_PATH = '/run/honor-dra-osd';

const IS_RU = GLib.get_language_names().some(l => l.startsWith('ru'));
const lowerFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
const STR = IS_RU ? {
    title: 'Клавиатура',
    auto: 'Авто',
    autoShort: 'Авто',
    low: 'Слабая',
    high: 'Сильная',
    off: 'Выкл',
    offLong: 'Выключена',
    timerHeader: 'Автовыключение',
    never: 'Никогда',
    sec: s => `${s} с`,
    secLong: s => `${s} секунд`,
    min: m => `${m} мин`,
    minLong: m => m === 1 ? '1 минута' : `${m} минут`,
    osdBacklight: mode => `Подсветка: ${lowerFirst(mode)}`,
    osdTimer: label => `Автовыключение: ${lowerFirst(label)}`,
    fnLock: 'Fn-Lock',
    osdFnLockOn: 'Fn-Lock: включён',
    osdFnLockOff: 'Fn-Lock: выключен',
    magicbookTitle: 'Ноутбук',
    rateHeader: 'Частота экрана',
    hz: r => `${r} Гц`,
    osdRate: r => `Экран: ${r} Гц`,
    autoBrightness: 'Автояркость экрана',
    osdAutoBrightnessOn: 'Автояркость: включена',
    osdAutoBrightnessOff: 'Автояркость: выключена',
    batteryHeader: 'Защита батареи',
    batHome: 'Дом (40–70%)',
    batHomeShort: '40–70%',
    batOffice: 'Офис (70–90%)',
    batOfficeShort: '70–90%',
    batTravel: 'Поездка (95–100%)',
    batTravelShort: '95–100%',
    batFull: 'Без ограничений (100%)',
    batFullShort: '100%',
    batCustom: (s, e) => `Свой (${s}–${e}%)`,
    topOff: 'Зарядить до 100% один раз',
    topOffShort: '100% (разово)',
    osdBattery: label => `Батарея: ${lowerFirst(label)}`,
    osdTopOffOn: 'Батарея: 100% один раз',
    osdTopOffDone: 'Лимит батареи восстановлен',
    osdPerf: 'Режим: производительный',
    osdBal: 'Режим: сбалансированный',
    osdSaver: 'Режим: энергосбережение',
    osdAcPlugged: pct => `Питание от сети · ${pct}%`,
    osdAcUnplugged: pct => `Работа от батареи · ${pct}%`,
    osdWeakCharger: 'Слабая зарядка: батарея разряжается',
    fans: (f1, f2) => {
        if (f2 === null)
            return f1 === 0 ? 'Вентилятор: выключен' : `Вентилятор: ${f1} об/мин`;
        return (f1 === 0 && f2 === 0)
            ? 'Вентиляторы: выключены'
            : `Вентиляторы: ${f1} и ${f2} об/мин`;
    },
    batHealth: (pct, cycles) => {
        const mod100 = cycles % 100;
        const mod10 = cycles % 10;
        const word = (mod100 >= 11 && mod100 <= 14) ? 'циклов'
            : (mod10 === 1 ? 'цикл' : (mod10 >= 2 && mod10 <= 4 ? 'цикла' : 'циклов'));
        return cycles >= 0
            ? `Батарея: здоровье ${pct}% · ${cycles} ${word}`
            : `Батарея: здоровье ${pct}%`;
    },
    preferences: 'Настройки…',
    permTitle: 'Нет прав на запись sysfs',
    permBody: 'Настройте udev-правило для записи в sysfs (см. README)',
} : {
    title: 'Keyboard',
    auto: 'Auto',
    autoShort: 'Auto',
    low: 'Low',
    high: 'High',
    off: 'Off',
    offLong: 'Off',
    timerHeader: 'Auto-off timer',
    never: 'Never',
    sec: s => `${s} s`,
    secLong: s => `${s} seconds`,
    min: m => `${m} min`,
    minLong: m => m === 1 ? '1 minute' : `${m} minutes`,
    osdBacklight: mode => `Backlight: ${mode}`,
    osdTimer: label => `Auto-off: ${label}`,
    fnLock: 'Fn-Lock',
    osdFnLockOn: 'Fn-Lock: On',
    osdFnLockOff: 'Fn-Lock: Off',
    magicbookTitle: 'Laptop',
    rateHeader: 'Refresh rate',
    hz: r => `${r} Hz`,
    osdRate: r => `Display: ${r} Hz`,
    autoBrightness: 'Auto-brightness',
    osdAutoBrightnessOn: 'Auto-brightness: On',
    osdAutoBrightnessOff: 'Auto-brightness: Off',
    batteryHeader: 'Battery protection',
    batHome: 'Home (40–70%)',
    batHomeShort: '40–70%',
    batOffice: 'Office (70–90%)',
    batOfficeShort: '70–90%',
    batTravel: 'Travel (95–100%)',
    batTravelShort: '95–100%',
    batFull: 'Full charge (100%)',
    batFullShort: '100%',
    batCustom: (s, e) => `Custom (${s}–${e}%)`,
    topOff: 'Top off to 100% once',
    topOffShort: '100% (once)',
    osdBattery: label => `Battery: ${label}`,
    osdTopOffOn: 'Battery: 100% once',
    osdTopOffDone: 'Battery limit restored',
    osdPerf: 'Mode: Performance',
    osdBal: 'Mode: Balanced',
    osdSaver: 'Mode: Power Saver',
    osdAcPlugged: pct => `AC connected · ${pct}%`,
    osdAcUnplugged: pct => `On battery · ${pct}%`,
    osdWeakCharger: 'Weak charger: battery discharging',
    fans: (f1, f2) => {
        if (f2 === null)
            return f1 === 0 ? 'Fan: Off' : `Fan: ${f1} RPM`;
        return (f1 === 0 && f2 === 0)
            ? 'Fans: Off'
            : `Fans: ${f1} & ${f2} RPM`;
    },
    batHealth: (pct, cycles) => cycles >= 0
        ? `Battery health: ${pct}% · ${cycles} cycles`
        : `Battery health: ${pct}%`,
    preferences: 'Preferences…',
    permTitle: 'Permission denied for MagicBook sysfs',
    permBody: 'Configure a udev rule for sysfs write access (see README)',
};

const TIMEOUT_OPTIONS = [
    {seconds: 15, short: STR.sec(15), label: STR.secLong(15)},
    {seconds: 30, short: STR.sec(30), label: STR.secLong(30)},
    {seconds: 60, short: STR.min(1), label: STR.minLong(1)},
    {seconds: 300, short: STR.min(5), label: STR.minLong(5)},
    {seconds: 0, short: STR.never, label: STR.never},
];

const BATTERY_PRESETS = [
    {start: 40, end: 70, label: STR.batHome, short: STR.batHomeShort},
    {start: 70, end: 90, label: STR.batOffice, short: STR.batOfficeShort},
    {start: 95, end: 100, label: STR.batTravel, short: STR.batTravelShort},
    {start: 0, end: 100, label: STR.batFull, short: STR.batFullShort},
];

// Matches Windows osdservice.exe 3-ladder hysteresis table: [minLux, maxLux, levelIdx] (2=high, 1=low, 0=off)
const ALS_LADDERS = [
    [0.0, 110.0, 2],
    [90.0, 260.0, 1],
    [240.0, Infinity, 0],
];

// Perceptual GNOME brightness curve (0..1 on Main.brightnessManager.globalScale): [lux, target]
const SCREEN_ALS_CURVE = [
    [0, 0.14],
    [10, 0.20],
    [25, 0.28],
    [50, 0.36],
    [100, 0.46],
    [200, 0.58],
    [400, 0.72],
    [700, 0.86],
    [1100, 1.00],
];

const SCREEN_ALS_SPEEDS = {
    fast: {interval: 1, alpha: 0.55, steps: 6, stepMs: 50},
    normal: {interval: 2, alpha: 0.35, steps: 12, stepMs: 50},
    smooth: {interval: 3, alpha: 0.20, steps: 20, stepMs: 50},
};

function luxToScreenTarget(lux, minTarget = 0.05) {
    let val = 1.0;
    if (lux <= SCREEN_ALS_CURVE[0][0]) {
        val = SCREEN_ALS_CURVE[0][1];
    } else {
        for (let i = 1; i < SCREEN_ALS_CURVE.length; i++) {
            const [x1, y1] = SCREEN_ALS_CURVE[i];
            if (lux <= x1) {
                const [x0, y0] = SCREEN_ALS_CURVE[i - 1];
                val = y0 + ((lux - x0) / (x1 - x0)) * (y1 - y0);
                break;
            }
        }
    }
    return Math.clamp(val, minTarget, 1.0);
}

function fileExists(path) {
    return GLib.file_test(path, GLib.FileTest.EXISTS);
}

function readText(path, fallback = null) {
    try {
        const [, bytes] = GLib.file_get_contents(path);
        return new TextDecoder().decode(bytes).trim();
    } catch {
        return fallback;
    }
}

function readInt(path, fallback = null) {
    const text = readText(path, null);
    if (text === null)
        return fallback;
    const val = parseInt(text, 10);
    return Number.isNaN(val) ? fallback : val;
}

function parseTimeoutSeconds(text) {
    const match = /^(\d+)([smhd]?)$/.exec(text.trim());
    if (!match)
        return null;
    const multiplier = {s: 1, m: 60, h: 3600, d: 86400}[match[2] || 's'];
    const seconds = Number(match[1]) * multiplier;
    return Number.isSafeInteger(seconds) ? seconds : null;
}

function readFloat(path, fallback = null) {
    const text = readText(path, null);
    if (text === null)
        return fallback;
    const val = parseFloat(text);
    return Number.isNaN(val) ? fallback : val;
}

function writeValue(path, value) {
    const file = Gio.File.new_for_path(path);
    const data = new TextEncoder().encode(`${value}\n`);
    file.replace_contents(data, null, false, Gio.FileCreateFlags.NONE, null);
}

function showOsd(iconName, label, settings = null) {
    if (settings && !settings.get_boolean('osd-enabled'))
        return;
    try {
        const icon = Gio.ThemedIcon.new(iconName);
        if (typeof Main.osdWindowManager.showAll === 'function')
            Main.osdWindowManager.showAll(icon, label);
        else
            Main.osdWindowManager.show(-1, icon, label);
    } catch {
        // Ignore OSD errors on unsupported shell versions
    }
}

function findBatteryName() {
    for (const dir of listSubdirs('/sys/class/power_supply')) {
        const name = dir.split('/').pop();
        if (name && name.startsWith('BAT'))
            return name;
    }
    return 'BAT0';
}

function readBatteryHealth() {
    const base = `/sys/class/power_supply/${findBatteryName()}`;
    let full = readFloat(`${base}/energy_full`, null);
    let design = readFloat(`${base}/energy_full_design`, null);
    if (full === null || design === null) {
        full = readFloat(`${base}/charge_full`, null);
        design = readFloat(`${base}/charge_full_design`, null);
    }
    if (!full || !design || design <= 0)
        return null;
    const pct = Math.min(100, Math.round((full / design) * 100));
    const cycles = readInt(`${base}/cycle_count`, -1);
    return {pct, cycles};
}

function enableAllMouseButtons(toggle) {
    const mainButton = toggle._box?.get_first_child();
    if (mainButton)
        mainButton.button_mask = St.ButtonMask.ONE | St.ButtonMask.TWO | St.ButtonMask.THREE;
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

function findAlsSensor() {
    for (const devDir of listSubdirs('/sys/bus/iio/devices')) {
        const name = readText(`${devDir}/name`, '');
        if (name && name.toLowerCase().includes('als')) {
            const rawPath = `${devDir}/in_illuminance_raw`;
            if (fileExists(rawPath)) {
                return {
                    rawPath,
                    scale: readFloat(`${devDir}/in_illuminance_scale`, 1.0),
                    offset: readFloat(`${devDir}/in_illuminance_offset`, 0.0),
                };
            }
        }
    }
    return null;
}

function findHwmonFans() {
    for (const hwDir of listSubdirs('/sys/class/hwmon')) {
        const name = readText(`${hwDir}/name`, '');
        if (name === 'huawei_wmi' || name === 'honor_fmi') {
            const fan1Path = `${hwDir}/fan1_input`;
            const fan2Path = `${hwDir}/fan2_input`;
            if (fileExists(fan1Path))
                return {fan1Path, fan2Path: fileExists(fan2Path) ? fan2Path : null};
        }
    }
    return null;
}

const MagicBookKbdToggle = GObject.registerClass(
class MagicBookKbdToggle extends QuickSettings.QuickMenuToggle {
    _init(settings) {
        super._init({
            title: STR.title,
            iconName: 'input-keyboard-symbolic',
            toggleMode: false,
        });
        enableAllMouseButtons(this);

        this._settings = settings ?? null;

        this._lastActiveMode = 'auto';
        this._currentModeKey = 'off';
        this._lastHwMode = null;
        this._userspaceAuto = false;
        this._alsSensor = findAlsSensor();
        this._alsLadder = 0;
        this._alsTimerId = 0;
        this._permNotified = false;
        this._syncing = false;
        this._hwMonitor = null;
        this._settingsSignals = [];

        this.menu.setHeader('input-keyboard-symbolic', STR.title, '');

        // Section 1: Backlight mode
        this._modeSection = new PopupMenu.PopupMenuSection();
        this._autoItem = new PopupMenu.PopupMenuItem(STR.auto);
        this._lowItem = new PopupMenu.PopupMenuItem(STR.low);
        this._highItem = new PopupMenu.PopupMenuItem(STR.high);
        this._offItem = new PopupMenu.PopupMenuItem(STR.offLong);

        this._autoItem.connect('activate', () => this._setMode('auto'));
        this._lowItem.connect('activate', () => this._setMode('low'));
        this._highItem.connect('activate', () => this._setMode('high'));
        this._offItem.connect('activate', () => this._setMode('off'));

        this._modeSection.addMenuItem(this._autoItem);
        this._modeSection.addMenuItem(this._lowItem);
        this._modeSection.addMenuItem(this._highItem);
        this._modeSection.addMenuItem(this._offItem);
        this.menu.addMenuItem(this._modeSection);

        // Section 2: Auto-off timer (stop_timeout)
        this._timerSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.timerHeader);
        this._timerSection = new PopupMenu.PopupMenuSection();
        this._timeoutItems = TIMEOUT_OPTIONS.map(opt => {
            const item = new PopupMenu.PopupMenuItem(opt.label);
            item.connect('activate', () => this._setTimeout(opt.seconds));
            this._timerSection.addMenuItem(item);
            return {opt, item};
        });
        this.menu.addMenuItem(this._timerSeparator);
        this.menu.addMenuItem(this._timerSection);

        // Section 3: Fn-Lock
        this._fnLockSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._fnLockItem = new PopupMenu.PopupSwitchMenuItem(STR.fnLock, false);
        this._fnLockItem.connect('toggled', (_item, state) => {
            if (!this._syncing)
                this._setFnLock(state);
        });
        this.menu.addMenuItem(this._fnLockSeparator);
        this.menu.addMenuItem(this._fnLockItem);

        // Click actions configurable via GSettings (kbd-lmb-action / kbd-rmb-action / kbd-mmb-action)
        this.connect('clicked', (_actor, button) => {
            if (this._syncing)
                return;
            const key = button === 3 ? 'kbd-rmb-action'
                : (button === 2 ? 'kbd-mmb-action' : 'kbd-lmb-action');
            const action = this._settings?.get_string(key) ?? (
                button === 3 ? 'cycle-timeout'
                    : (button === 2 ? 'toggle-fn-lock' : 'cycle-mode')
            );
            this._runAction(action);
        });

        this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (isOpen)
                this._sync();
        });

        if (this._settings) {
            for (const k of ['show-kbd-tile', 'show-kbd-timers', 'show-fn-lock']) {
                this._settingsSignals.push(
                    this._settings.connect(`changed::${k}`, () => this._sync()));
            }
        }

        this._watchHwChanged();
        if (this._settings?.get_boolean('kbd-auto-mode')) {
            if (fileExists(AUTO_MODE_PATH)) {
                if (readInt(AUTO_MODE_PATH, 0) !== 1)
                    this._writeSafe(AUTO_MODE_PATH, 1);
            } else if (this._alsSensor) {
                this._startUserspaceAuto();
            }
        }
        this._sync();
    }

    _watchHwChanged() {
        const path = fileExists(HW_CHANGED_PATH) ? HW_CHANGED_PATH : BRIGHTNESS_PATH;
        if (!fileExists(path))
            return;
        try {
            const file = Gio.File.new_for_path(path);
            this._hwMonitor = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
            this._hwMonitor.connect('changed', () => this._sync(true));
        } catch {
            this._hwMonitor = null;
        }
    }

    _writeSafe(path, value) {
        try {
            writeValue(path, value);
            this._sync();
            return true;
        } catch {
            if (!this._permNotified) {
                this._permNotified = true;
                Main.notify(STR.permTitle, STR.permBody);
            }
            this._sync();
            return false;
        }
    }

    _stopUserspaceAuto() {
        this._userspaceAuto = false;
        if (this._alsTimerId) {
            GLib.source_remove(this._alsTimerId);
            this._alsTimerId = 0;
        }
    }

    _tickUserspaceAuto() {
        if (!this._userspaceAuto || !this._alsSensor || fileExists(AUTO_MODE_PATH)) {
            this._alsTimerId = 0;
            return GLib.SOURCE_REMOVE;
        }
        const raw = readFloat(this._alsSensor.rawPath, null);
        if (raw === null)
            return GLib.SOURCE_CONTINUE;

        const lux = (raw + this._alsSensor.offset) * this._alsSensor.scale;
        const [lo, hi] = ALS_LADDERS[this._alsLadder];
        if (lux < lo || lux > hi) {
            for (let i = 0; i < ALS_LADDERS.length; i++) {
                if (lux >= ALS_LADDERS[i][0] && lux <= ALS_LADDERS[i][1]) {
                    this._alsLadder = i;
                    break;
                }
            }
        }
        const levelIdx = ALS_LADDERS[this._alsLadder][2];
        const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
        const lowB = maxB >= 10 ? 4 : 1;
        const targetB = levelIdx === 2 ? maxB : (levelIdx === 1 ? lowB : 0);
        if (readInt(BRIGHTNESS_PATH, -1) !== targetB)
            this._writeSafe(BRIGHTNESS_PATH, targetB);
        return GLib.SOURCE_CONTINUE;
    }

    _startUserspaceAuto() {
        this._stopUserspaceAuto();
        if (!this._alsSensor)
            return;
        this._userspaceAuto = true;
        this._alsLadder = 0;
        this._tickUserspaceAuto();
        this._alsTimerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, 5, () => this._tickUserspaceAuto());
    }

    _setMode(mode) {
        const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
        const lowB = maxB >= 10 ? 4 : 1;
        let ok = false;
        let osdLabel = STR.offLong;
        if (mode === 'auto') {
            this._lastActiveMode = 'auto';
            osdLabel = STR.autoShort;
            if (fileExists(AUTO_MODE_PATH)) {
                this._stopUserspaceAuto();
                ok = this._writeSafe(AUTO_MODE_PATH, 1);
            } else {
                this._startUserspaceAuto();
                this._sync();
                ok = true;
            }
        } else if (mode === 'low') {
            this._stopUserspaceAuto();
            this._lastActiveMode = 'low';
            osdLabel = STR.low;
            ok = this._writeSafe(BRIGHTNESS_PATH, lowB);
        } else if (mode === 'high') {
            this._stopUserspaceAuto();
            this._lastActiveMode = 'high';
            osdLabel = STR.high;
            ok = this._writeSafe(BRIGHTNESS_PATH, maxB);
        } else {
            this._stopUserspaceAuto();
            ok = this._writeSafe(BRIGHTNESS_PATH, 0);
        }
        if (ok)
            showOsd('keyboard-brightness-symbolic', STR.osdBacklight(osdLabel), this._settings);
    }

    _setTimeout(seconds) {
        if (this._writeSafe(STOP_TIMEOUT_PATH, seconds)) {
            const match = TIMEOUT_OPTIONS.find(o => o.seconds === seconds);
            const label = match ? match.label : (seconds === 0 ? STR.never : STR.sec(seconds));
            showOsd('preferences-system-time-symbolic', STR.osdTimer(label), this._settings);
        }
    }

    _setFnLock(enable) {
        if (this._writeSafe(FN_LOCK_PATH, enable ? 1 : 0))
            showOsd('input-keyboard-symbolic', enable ? STR.osdFnLockOn : STR.osdFnLockOff, this._settings);
    }

    _togglePower() {
        if (this.checked) {
            this._setMode('off');
        } else {
            const canAuto = fileExists(AUTO_MODE_PATH) || this._alsSensor !== null;
            const target = (this._lastActiveMode === 'auto' && !canAuto)
                ? 'low' : this._lastActiveMode;
            this._setMode(target);
        }
    }

    _runAction(action) {
        switch (action) {
        case 'cycle-mode':
            this._cycleMode();
            break;
        case 'toggle-power':
            this._togglePower();
            break;
        case 'cycle-timeout':
            this._cycleTimeout();
            break;
        case 'toggle-fn-lock':
            if (fileExists(FN_LOCK_PATH))
                this._setFnLock(readInt(FN_LOCK_PATH, 0) !== 1);
            break;
        case 'open-menu':
            this.menu.open();
            break;
        case 'none':
        default:
            break;
        }
    }

    _cycleMode() {
        const canAuto = (fileExists(AUTO_MODE_PATH) || this._alsSensor !== null) &&
            !(this._settings?.get_boolean('kbd-skip-auto-in-cycle') ?? false);
        const order = canAuto ? ['auto', 'low', 'high', 'off'] : ['low', 'high', 'off'];
        const idx = order.indexOf(this._currentModeKey);
        const next = order[(idx + 1) % order.length];
        this._setMode(next);
    }

    _cycleTimeout() {
        if (!fileExists(STOP_TIMEOUT_PATH))
            return;
        const cur = parseTimeoutSeconds(readText(STOP_TIMEOUT_PATH, ''));
        const idx = TIMEOUT_OPTIONS.findIndex(o => o.seconds === cur);
        const next = TIMEOUT_OPTIONS[(idx + 1) % TIMEOUT_OPTIONS.length];
        this._setTimeout(next.seconds);
    }

    _formatTimeoutShort(seconds) {
        const match = TIMEOUT_OPTIONS.find(o => o.seconds === seconds);
        if (match)
            return match.short;
        return seconds === 0 ? STR.never : STR.sec(seconds);
    }

    _sync(fromHwEvent = false) {
        this._syncing = true;
        try {
            const hasHwAuto = fileExists(AUTO_MODE_PATH);
            const hasAuto = hasHwAuto || this._alsSensor !== null;
            const hasTimeout = fileExists(STOP_TIMEOUT_PATH) &&
                (this._settings?.get_boolean('show-kbd-timers') ?? true);
            const hasFnLock = fileExists(FN_LOCK_PATH) &&
                (this._settings?.get_boolean('show-fn-lock') ?? true);

            this.visible = fileExists(BRIGHTNESS_PATH) &&
                (this._settings?.get_boolean('show-kbd-tile') ?? true);
            this._autoItem.visible = hasAuto;
            this._timerSeparator.visible = hasTimeout;
            this._timerSection.actor.visible = hasTimeout;
            this._fnLockSeparator.visible = hasFnLock;
            this._fnLockItem.visible = hasFnLock;
            if (hasFnLock)
                this._fnLockItem.setToggleState(readInt(FN_LOCK_PATH, 0) === 1);

            const autoOn = hasHwAuto
                ? readInt(AUTO_MODE_PATH, 0) === 1
                : this._userspaceAuto;
            if (this._settings && this._settings.get_boolean('kbd-auto-mode') !== autoOn)
                this._settings.set_boolean('kbd-auto-mode', autoOn);
            const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
            const curB = readInt(BRIGHTNESS_PATH, 0);

            let modeKey = 'off';
            let modeText = STR.off;
            if (autoOn) {
                modeKey = 'auto';
                modeText = STR.autoShort;
                this._lastActiveMode = 'auto';
            } else if (curB >= maxB) {
                modeKey = 'high';
                modeText = STR.high;
                this._lastActiveMode = 'high';
            } else if (curB > 0) {
                modeKey = 'low';
                modeText = STR.low;
                this._lastActiveMode = 'low';
            }

            if (fromHwEvent && modeKey !== this._lastHwMode)
                showOsd('keyboard-brightness-symbolic',
                    STR.osdBacklight(modeKey === 'off' ? STR.offLong : modeText),
                    this._settings);
            this._lastHwMode = modeKey;
            this._currentModeKey = modeKey;

            this.checked = modeKey !== 'off';

            this._autoItem.setOrnament(modeKey === 'auto' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._lowItem.setOrnament(modeKey === 'low' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._highItem.setOrnament(modeKey === 'high' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._offItem.setOrnament(modeKey === 'off' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);

            let subtitle = modeText;
            if (hasTimeout) {
                const sec = parseTimeoutSeconds(readText(STOP_TIMEOUT_PATH, ''));
                if (sec !== null && sec >= 0) {
                    for (const {opt, item} of this._timeoutItems)
                        item.setOrnament(opt.seconds === sec ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                    if (modeKey !== 'off')
                        subtitle = `${modeText} · ${this._formatTimeoutShort(sec)}`;
                }
            }

            this.subtitle = subtitle;
            this.menu.setHeader('input-keyboard-symbolic', STR.title, subtitle);
        } finally {
            this._syncing = false;
        }
    }

    destroy() {
        for (const id of this._settingsSignals ?? [])
            this._settings?.disconnect(id);
        this._settingsSignals = [];
        this._stopUserspaceAuto();
        if (this._hwMonitor) {
            this._hwMonitor.cancel();
            this._hwMonitor = null;
        }
        super.destroy();
    }
});

const MagicBookControlToggle = GObject.registerClass(
class MagicBookControlToggle extends QuickSettings.QuickMenuToggle {
    _init(settings, openPrefs = null) {
        super._init({
            title: STR.magicbookTitle,
            iconName: 'computer-symbolic',
            toggleMode: false,
        });
        enableAllMouseButtons(this);

        this._settings = settings ?? null;
        this._openPrefs = openPrefs;
        this._destroyed = false;
        this._rebuilding = false;
        this._cancellable = new Gio.Cancellable();
        this._rateRestored = false;
        this._displayState = null;

        this._permNotified = false;
        this._rateText = '';
        this._batText = '';
        this._fanSubText = '';
        this._fanTimerId = 0;
        this._hwmonFans = findHwmonFans();
        this._toppingOff = false;
        this._savedThresholds = null;
        this._syncingBat = false;
        this._upowerClient = null;
        this._upowerDev = null;
        this._upowerSignals = [];
        this._alsSensor = findAlsSensor();
        this._screenAlsEnabled = false;
        this._screenAlsTimerId = 0;
        this._screenRampTimerId = 0;
        this._screenAlsEma = null;
        this._screenAlsTarget = -1.0;
        this._screenAlsBias = 0.0;
        this._lastWrittenScale = -1.0;
        this._syncingAls = false;
        this._settingsSignals = [];

        this.menu.setHeader('computer-symbolic', STR.magicbookTitle, '');

        // Section 1: Display refresh rate
        this._rateSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.rateHeader);
        this._rateSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._rateSeparator);
        this.menu.addMenuItem(this._rateSection);

        this._autoBrightItem = new PopupMenu.PopupSwitchMenuItem(STR.autoBrightness, false);
        this._autoBrightItem.connect('toggled', (_item, state) => {
            if (!this._syncingAls)
                this._setScreenAutoBrightness(state, true);
        });
        this.menu.addMenuItem(this._autoBrightItem);
        this._syncAutoBrightVisibility();

        // Section 2: Battery protection presets (HONOR PC Manager)
        this._batSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.batteryHeader);
        this._batSection = new PopupMenu.PopupMenuSection();
        this._batItems = [];
        this._topOffItem = new PopupMenu.PopupSwitchMenuItem(STR.topOff, false);
        this._topOffItem.connect('toggled', (_item, state) => {
            if (!this._syncingBat)
                this._setTopOff(state);
        });
        this._batSection.addMenuItem(this._topOffItem);
        this._rebuildBatteryMenu();
        this.menu.addMenuItem(this._batSeparator);
        this.menu.addMenuItem(this._batSection);

        // Section 3: Fan speeds & battery health (read-only, refreshed while menu is open)
        this._fanSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._fanItem = new PopupMenu.PopupMenuItem('', {reactive: false});
        this._batHealthItem = new PopupMenu.PopupMenuItem('', {reactive: false});
        this.menu.addMenuItem(this._fanSeparator);
        this.menu.addMenuItem(this._fanItem);
        this.menu.addMenuItem(this._batHealthItem);

        // Section 4: Preferences shortcut
        this._prefsSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._prefsItem = new PopupMenu.PopupMenuItem(STR.preferences);
        this._prefsItem.connect('activate', () => {
            this.menu.close();
            if (this._openPrefs)
                this._openPrefs();
        });
        this.menu.addMenuItem(this._prefsSeparator);
        this.menu.addMenuItem(this._prefsItem);
        this._prefsSeparator.visible = Boolean(this._openPrefs);
        this._prefsItem.visible = Boolean(this._openPrefs);

        // Click actions configurable via GSettings (laptop-lmb-action / laptop-rmb-action / laptop-mmb-action)
        this.connect('clicked', (_actor, button) => {
            const key = button === 3 ? 'laptop-rmb-action'
                : (button === 2 ? 'laptop-mmb-action' : 'laptop-lmb-action');
            const action = this._settings?.get_string(key) ?? (
                button === 3 ? 'cycle-rate'
                    : (button === 2 ? 'toggle-top-off' : 'cycle-battery')
            );
            this._runAction(action);
        });

        this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (isOpen) {
                this._syncBattery();
                this._syncDisplay();
                this._syncFans();
                this._syncBatteryHealth();
                this._startFanTimer();
            } else {
                this._stopFanTimer();
            }
        });

        this.visible = this._settings?.get_boolean('show-laptop-tile') ?? true;
        this._restoreTopOffState();
        if (this._settings?.get_boolean('restore-charge-thresholds') ?? true)
            this._restoreBatteryPreset();
        this._syncBattery();
        this._syncDisplay();
        this._syncFans();
        this._syncBatteryHealth();
        if (this._alsSensor && Main.brightnessManager?.globalScale &&
            this._settings?.get_boolean('screen-auto-brightness'))
            this._setScreenAutoBrightness(true, false);

        if (this._settings) {
            const watch = (key, fn) => {
                this._settingsSignals.push(this._settings.connect(`changed::${key}`, fn));
            };
            watch('show-laptop-tile', () => {
                this.visible = this._settings.get_boolean('show-laptop-tile');
            });
            watch('show-refresh-rate', () => this._syncDisplay());
            watch('show-screen-auto-brightness', () => this._syncAutoBrightVisibility());
            watch('show-battery-presets', () => this._syncBattery());
            watch('show-fan-speeds', () => this._syncFans());
            watch('show-fans-in-subtitle', () => this._syncFans());
            watch('show-battery-health', () => this._syncBatteryHealth());
            for (const k of ['custom-battery-enabled', 'custom-battery-start', 'custom-battery-end']) {
                watch(k, () => {
                    this._rebuildBatteryMenu();
                    this._syncBattery();
                });
            }
            watch('screen-auto-brightness', () => {
                const want = this._settings.get_boolean('screen-auto-brightness');
                if (want !== this._screenAlsEnabled)
                    this._setScreenAutoBrightness(want, false);
            });
            watch('screen-auto-min-brightness', () => {
                if (this._screenAlsEnabled) {
                    this._screenAlsTarget = -1.0;
                    this._tickScreenAls();
                }
            });
            watch('screen-auto-speed', () => {
                if (this._screenAlsEnabled)
                    this._restartScreenAlsTimer();
            });
        }

        this._monitorsChangedId = Gio.DBus.session.signal_subscribe(
            'org.gnome.Mutter.DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'MonitorsChanged',
            '/org/gnome/Mutter/DisplayConfig',
            null,
            Gio.DBusSignalFlags.NONE,
            () => this._syncDisplay()
        );
    }

    _getBatteryPresets() {
        const list = [...BATTERY_PRESETS];
        if (this._settings?.get_boolean('custom-battery-enabled')) {
            const s = this._settings.get_int('custom-battery-start');
            const e = this._settings.get_int('custom-battery-end');
            if (s >= 0 && e > s && e <= 100 &&
                !list.some(p => p.start === s && p.end === e))
                list.push({start: s, end: e, label: STR.batCustom(s, e), short: `${s}–${e}%`});
        }
        return list;
    }

    _rebuildBatteryMenu() {
        for (const {item} of this._batItems)
            item.destroy();
        this._batItems = [];
        const presets = this._getBatteryPresets();
        presets.forEach((preset, idx) => {
            const item = new PopupMenu.PopupMenuItem(preset.label);
            item.connect('activate', () => this._setBatteryPreset(preset));
            this._batSection.addMenuItem(item, idx);
            this._batItems.push({preset, item});
        });
    }

    _syncAutoBrightVisibility() {
        const show = this._alsSensor !== null && Main.brightnessManager?.globalScale != null &&
            (this._settings?.get_boolean('show-screen-auto-brightness') ?? true);
        this._autoBrightItem.visible = show;
    }

    _updateSubtitle() {
        const parts = [];
        if (this._rateText)
            parts.push(this._rateText);
        if (this._batText)
            parts.push(this._batText);
        if (this._fanSubText)
            parts.push(this._fanSubText);
        const subtitle = parts.join(' · ');
        this.subtitle = subtitle;
        this.menu.setHeader('computer-symbolic', STR.magicbookTitle, subtitle);
    }

    _syncBattery() {
        this._syncingBat = true;
        try {
            const hasBat = fileExists(CHARGE_THRESH_PATH);
            const showBat = hasBat && (this._settings?.get_boolean('show-battery-presets') ?? true);
            this._batSeparator.visible = showBat;
            this._batSection.actor.visible = showBat;
            this._topOffItem.visible = showBat;
            if (!hasBat) {
                this._batText = '';
                this._updateSubtitle();
                return;
            }
            const raw = readText(CHARGE_THRESH_PATH, '');
            const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
            const start = parts[0];
            const end = parts[1];
            if (this._toppingOff && !(start === 0 && end >= 100)) {
                this._stopTopOffWatch();
                this._toppingOff = false;
                this._savedThresholds = null;
                this._saveTopOffState(false);
            }
            let matched = null;
            for (const {preset, item} of this._batItems) {
                const isMatch = start === preset.start && end === preset.end;
                item.setOrnament(isMatch ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                if (isMatch)
                    matched = preset;
            }
            this._topOffItem.setToggleState(this._toppingOff);
            if (this._toppingOff)
                this._batText = STR.topOffShort;
            else if (matched)
                this._batText = matched.short;
            else if (!Number.isNaN(start) && !Number.isNaN(end))
                this._batText = end >= 100 && start === 0 ? '100%' : `${start}–${end}%`;
            else
                this._batText = '';
            this._updateSubtitle();
        } finally {
            this._syncingBat = false;
        }
    }

    _writeThresholds(start, end) {
        try {
            writeValue(CHARGE_THRESH_PATH, `${start} ${end}`);
            return true;
        } catch {
            if (!this._permNotified) {
                this._permNotified = true;
                Main.notify(STR.permTitle, STR.permBody);
            }
            return false;
        }
    }

    _disableUpowerChargeThreshold(onDone = null) {
        const batName = findBatteryName();
        Gio.DBus.system.call(
            'org.freedesktop.UPower',
            `/org/freedesktop/UPower/devices/battery_${batName}`,
            'org.freedesktop.UPower.Device',
            'EnableChargeThreshold',
            new GLib.Variant('(b)', [false]),
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            this._cancellable,
            (_conn, res) => {
                try {
                    Gio.DBus.system.call_finish(res);
                } catch {
                    // Ignore if UPower threshold control is unavailable
                }
                if (!this._destroyed && onDone)
                    onDone();
            }
        );
    }

    _saveBatteryPreset(start, end) {
        if (!this._settings)
            return;
        this._settings.set_int('charge-start-threshold', start);
        this._settings.set_int('charge-end-threshold', end);
    }

    _restoreBatteryPreset() {
        if (this._toppingOff || !this._settings)
            return;
        const savedStart = this._settings.get_int('charge-start-threshold');
        const savedEnd = this._settings.get_int('charge-end-threshold');
        if (savedStart < 0 || savedEnd <= 0 || savedEnd > 100)
            return;
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const curStart = parts[0];
        const curEnd = parts[1];
        if (curStart !== savedStart || curEnd !== savedEnd) {
            this._disableUpowerChargeThreshold(() => {
                this._writeThresholds(savedStart, savedEnd);
                this._syncBattery();
            });
        }
    }

    _setBatteryPreset(preset) {
        this._stopTopOffWatch();
        this._toppingOff = false;
        this._savedThresholds = null;
        this._saveTopOffState(false);
        this._saveBatteryPreset(preset.start, preset.end);
        this._disableUpowerChargeThreshold(() => {
            if (this._writeThresholds(preset.start, preset.end))
                showOsd('battery-good-symbolic', STR.osdBattery(preset.label), this._settings);
            this._syncBattery();
        });
    }

    _cycleBatteryPreset() {
        if (!fileExists(CHARGE_THRESH_PATH))
            return;
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const presets = this._getBatteryPresets();
        const idx = presets.findIndex(p => p.start === parts[0] && p.end === parts[1]);
        const next = presets[(idx + 1) % presets.length];
        this._setBatteryPreset(next);
    }

    _runAction(action) {
        switch (action) {
        case 'cycle-battery':
            this._cycleBatteryPreset();
            break;
        case 'cycle-rate':
            this._cycleRefreshRate();
            break;
        case 'toggle-top-off':
            if (fileExists(CHARGE_THRESH_PATH))
                this._setTopOff(!this._toppingOff);
            break;
        case 'toggle-auto-brightness':
            if (this._alsSensor && Main.brightnessManager?.globalScale)
                this._setScreenAutoBrightness(!this._screenAlsEnabled, true);
            break;
        case 'open-menu':
            this.menu.open();
            break;
        case 'none':
        default:
            break;
        }
    }

    _cycleRefreshRate() {
        if (!this._displayState || this._displayState.candidates.length < 2)
            return;
        const {serial, logicalMonitors, currentModes, targetConn, candidates, curId} = this._displayState;
        const idx = candidates.findIndex(c => c.id === curId);
        const next = candidates[(idx + 1) % candidates.length];
        this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, next);
    }

    _saveTopOffState(active, start = -1, end = -1) {
        if (!this._settings)
            return;
        this._settings.set_boolean('top-off-active', active);
        this._settings.set_int('top-off-saved-start', active ? start : -1);
        this._settings.set_int('top-off-saved-end', active ? end : -1);
    }

    _startTopOffWatch() {
        this._stopTopOffWatch();
        this._upowerClient = UPower.Client.new();
        this._upowerDev = this._upowerClient.get_display_device();
        this._upowerSignals = [
            this._upowerDev.connect('notify::percentage', () => this._checkTopOffComplete()),
            this._upowerDev.connect('notify::state', () => this._checkTopOffComplete()),
        ];
    }

    _restoreTopOffState() {
        if (!this._settings?.get_boolean('top-off-active'))
            return;
        const savedStart = this._settings.get_int('top-off-saved-start');
        const savedEnd = this._settings.get_int('top-off-saved-end');
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const curStart = parts[0];
        const curEnd = parts[1];
        if (savedStart >= 0 && savedEnd > 0 && savedEnd <= 100 &&
            curStart === 0 && curEnd >= 100) {
            this._savedThresholds = [savedStart, savedEnd];
            this._toppingOff = true;
            this._startTopOffWatch();
            this._checkTopOffComplete();
        } else {
            this._saveTopOffState(false);
        }
    }

    _stopTopOffWatch() {
        if (this._upowerDev) {
            for (const id of this._upowerSignals)
                this._upowerDev.disconnect(id);
        }
        this._upowerSignals = [];
        this._upowerDev = null;
        this._upowerClient = null;
    }

    _checkTopOffComplete() {
        if (!this._toppingOff || !this._upowerDev)
            return;
        const pct = this._upowerDev.percentage;
        const state = this._upowerDev.state;
        const done = state === UPower.DeviceState.FULLY_CHARGED ||
            pct >= 99.5 ||
            state === UPower.DeviceState.DISCHARGING;
        if (!done)
            return;

        this._stopTopOffWatch();
        this._toppingOff = false;
        this._saveTopOffState(false);
        if (this._savedThresholds) {
            const [s, e] = this._savedThresholds;
            this._savedThresholds = null;
            if (this._writeThresholds(s, e))
                showOsd('battery-full-charged-symbolic', STR.osdTopOffDone, this._settings);
        }
        this._syncBattery();
    }

    _setTopOff(enable) {
        if (enable) {
            const raw = readText(CHARGE_THRESH_PATH, '');
            const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
            const start = parts[0];
            const end = parts[1];
            if (Number.isNaN(start) || Number.isNaN(end) || (start === 0 && end >= 100)) {
                this._toppingOff = false;
                this._syncBattery();
                return;
            }
            this._savedThresholds = [start, end];
            if (!this._writeThresholds(0, 100)) {
                this._savedThresholds = null;
                this._toppingOff = false;
                this._syncBattery();
                return;
            }
            this._toppingOff = true;
            this._saveTopOffState(true, start, end);
            this._startTopOffWatch();
            showOsd('battery-full-charging-symbolic', STR.osdTopOffOn, this._settings);
            this._syncBattery();
        } else {
            this._stopTopOffWatch();
            this._toppingOff = false;
            this._saveTopOffState(false);
            if (this._savedThresholds) {
                const [s, e] = this._savedThresholds;
                this._savedThresholds = null;
                if (this._writeThresholds(s, e))
                    showOsd('battery-good-symbolic', STR.osdTopOffDone, this._settings);
            }
            this._syncBattery();
        }
    }

    _syncDisplay() {
        Gio.DBus.session.call(
            'org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'GetCurrentState',
            null,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            this._cancellable,
            (_conn, res) => {
                if (this._destroyed)
                    return;
                try {
                    const reply = Gio.DBus.session.call_finish(res);
                    const [serial, monitors, logicalMonitors] = reply.deepUnpack();
                    this._populateDisplayMenu(serial, monitors, logicalMonitors);
                } catch {
                    this._displayState = null;
                    this._rateSeparator.visible = false;
                    this._rateSection.actor.visible = false;
                }
            }
        );
    }

    _populateDisplayMenu(serial, monitors, logicalMonitors) {
        if (!monitors || monitors.length === 0) {
            this._displayState = null;
            this._rateSeparator.visible = false;
            this._rateSection.actor.visible = false;
            return;
        }

        const currentModes = new Map();
        let targetMon = null;
        for (const mon of monitors) {
            const conn = mon[0][0];
            for (const m of mon[1]) {
                if (m[6]?.['is-current']?.deepUnpack?.() === true || m[6]?.['is-current'] === true) {
                    currentModes.set(conn, m[0]);
                    break;
                }
            }
            if (!targetMon || (conn.startsWith('eDP') && !targetMon[0][0].startsWith('eDP')))
                targetMon = mon;
        }

        const targetConn = targetMon[0][0];
        const isCurrent = m => m[6]?.['is-current']?.deepUnpack?.() === true || m[6]?.['is-current'] === true;
        const getVrr = m => (m[6]?.['refresh-rate-mode']?.deepUnpack?.() ?? m[6]?.['refresh-rate-mode']) === 'variable';

        const curMode = targetMon[1].find(isCurrent);
        if (!curMode) {
            this._displayState = null;
            this._rateSeparator.visible = false;
            this._rateSection.actor.visible = false;
            return;
        }

        const [curId, curW, curH, curRate] = curMode;
        const wantVrr = getVrr(curMode);

        const collect = matchVrr => {
            const byHz = new Map();
            for (const m of targetMon[1]) {
                const [mId, w, h, rate] = m;
                if (w !== curW || h !== curH)
                    continue;
                if (matchVrr !== null && getVrr(m) !== matchVrr)
                    continue;
                const hz = Math.round(rate);
                if (!byHz.has(hz) || mId === curId)
                    byHz.set(hz, {id: mId, hz, rate});
            }
            return [...byHz.values()].sort((a, b) => a.rate - b.rate);
        };

        let candidates = collect(wantVrr);
        if (candidates.length < 2)
            candidates = collect(null);

        this._rateSection.removeAll();
        const showRates = candidates.length >= 2 &&
            (this._settings?.get_boolean('show-refresh-rate') ?? true);
        this._rateSeparator.visible = showRates;
        this._rateSection.actor.visible = showRates;

        const curHz = Math.round(curRate);
        this._rateText = STR.hz(curHz);
        this._updateSubtitle();

        if (candidates.length < 2) {
            this._displayState = null;
            return;
        }

        this._displayState = {serial, logicalMonitors, currentModes, targetConn, candidates, curId};

        if (!this._rateRestored) {
            this._rateRestored = true;
            const shouldRestore = this._settings?.get_boolean('restore-refresh-rate') ?? true;
            const savedHz = this._settings?.get_int('preferred-refresh-rate') ?? 0;
            if (shouldRestore && savedHz > 0 && savedHz !== curHz) {
                const match = candidates.find(c => c.hz === savedHz);
                if (match) {
                    this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, match, true);
                    return;
                }
            }
        } else if (this._settings && this._settings.get_int('preferred-refresh-rate') !== curHz) {
            this._settings.set_int('preferred-refresh-rate', curHz);
        }

        if (!showRates)
            return;

        for (const cand of candidates) {
            const item = new PopupMenu.PopupMenuItem(STR.hz(cand.hz));
            item.setOrnament(cand.id === curId ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            item.connect('activate', () => {
                this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, cand);
            });
            this._rateSection.addMenuItem(item);
        }
    }

    _applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, cand, silent = false) {
        const newLm = [];
        for (const [x, y, scale, transform, primary, monList] of logicalMonitors) {
            const entries = [];
            for (const [conn] of monList) {
                const mid = conn === targetConn ? cand.id : currentModes.get(conn);
                if (mid)
                    entries.push([conn, mid, {}]);
            }
            newLm.push([x, y, scale, transform, primary, entries]);
        }

        const params = new GLib.Variant(
            '(uua(iiduba(ssa{sv}))a{sv})',
            [serial, 1, newLm, {}]
        );

        Gio.DBus.session.call(
            'org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'ApplyMonitorsConfig',
            params,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            this._cancellable,
            (_conn, res) => {
                if (this._destroyed)
                    return;
                try {
                    Gio.DBus.session.call_finish(res);
                    if (!silent)
                        showOsd('video-display-symbolic', STR.osdRate(cand.hz), this._settings);
                    this._syncDisplay();
                } catch {
                    this._syncDisplay();
                }
            }
        );
    }

    _syncFans() {
        if (!this._hwmonFans)
            this._hwmonFans = findHwmonFans();
        const hasFans = this._hwmonFans !== null;
        const showMenu = hasFans && (this._settings?.get_boolean('show-fan-speeds') ?? true);
        const showSub = hasFans && (this._settings?.get_boolean('show-fans-in-subtitle') ?? false);
        this._fanItem.visible = showMenu;
        this._syncInfoSeparator();
        if (!hasFans) {
            this._fanSubText = '';
            this._updateSubtitle();
            return;
        }
        const f1 = readInt(this._hwmonFans.fan1Path, null);
        const f2 = this._hwmonFans.fan2Path ? readInt(this._hwmonFans.fan2Path, null) : null;
        if (f1 === null || (this._hwmonFans.fan2Path && f2 === null)) {
            if (!this._fanItem.label.text)
                this._fanItem.visible = false;
            this._fanSubText = '';
            this._updateSubtitle();
            this._syncInfoSeparator();
            return;
        }
        this._fanItem.label.text = STR.fans(f1, f2);
        this._fanSubText = showSub ? (f2 === null ? `${f1}` : `${f1}/${f2}`) : '';
        this._updateSubtitle();
    }

    _syncBatteryHealth() {
        const show = this._settings?.get_boolean('show-battery-health') ?? true;
        const info = show ? readBatteryHealth() : null;
        this._batHealthItem.visible = info !== null;
        if (info)
            this._batHealthItem.label.text = STR.batHealth(info.pct, info.cycles);
        this._syncInfoSeparator();
    }

    _syncInfoSeparator() {
        this._fanSeparator.visible = this._fanItem.visible || this._batHealthItem.visible;
    }

    _startFanTimer() {
        this._stopFanTimer();
        if (!this._hwmonFans)
            return;
        const want = (this._settings?.get_boolean('show-fan-speeds') ?? true) ||
            (this._settings?.get_boolean('show-fans-in-subtitle') ?? false);
        if (!want)
            return;
        this._fanTimerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            this._syncFans();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopFanTimer() {
        if (this._fanTimerId) {
            GLib.source_remove(this._fanTimerId);
            this._fanTimerId = 0;
        }
    }

    _disableGnomeAmbient() {
        try {
            const powerSettings = new Gio.Settings({schema_id: 'org.gnome.settings-daemon.plugins.power'});
            if (powerSettings.get_boolean('ambient-enabled'))
                powerSettings.set_boolean('ambient-enabled', false);
        } catch {
            // Ignore if schema is unavailable
        }
    }

    _stopScreenAutoBrightness() {
        this._screenAlsEnabled = false;
        if (this._screenAlsTimerId) {
            GLib.source_remove(this._screenAlsTimerId);
            this._screenAlsTimerId = 0;
        }
        if (this._screenRampTimerId) {
            GLib.source_remove(this._screenRampTimerId);
            this._screenRampTimerId = 0;
        }
        this._screenAlsEma = null;
        this._screenAlsTarget = -1.0;
        this._lastWrittenScale = -1.0;
    }

    _getScreenAlsCfg() {
        const key = this._settings?.get_string('screen-auto-speed') ?? 'normal';
        return SCREEN_ALS_SPEEDS[key] ?? SCREEN_ALS_SPEEDS.normal;
    }

    _restartScreenAlsTimer() {
        if (this._screenAlsTimerId) {
            GLib.source_remove(this._screenAlsTimerId);
            this._screenAlsTimerId = 0;
        }
        if (!this._screenAlsEnabled)
            return;
        const cfg = this._getScreenAlsCfg();
        this._screenAlsTimerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, cfg.interval, () => this._tickScreenAls());
    }

    _absorbUserBrightnessBias(scale) {
        if (this._lastWrittenScale < 0)
            return false;
        const delta = scale.value - this._lastWrittenScale;
        if (Math.abs(delta) < 0.015)
            return false;
        this._screenAlsBias = Math.clamp(this._screenAlsBias + delta, -0.4, 0.4);
        this._screenAlsTarget = scale.value;
        this._lastWrittenScale = scale.value;
        return true;
    }

    _rampScreenTarget(desired) {
        if (this._screenRampTimerId) {
            GLib.source_remove(this._screenRampTimerId);
            this._screenRampTimerId = 0;
        }
        const scale = Main.brightnessManager?.globalScale;
        if (!scale)
            return;
        const start = scale.value;
        if (Math.abs(desired - start) < 0.01) {
            this._screenAlsTarget = desired;
            scale.value = desired;
            this._lastWrittenScale = desired;
            return;
        }
        const cfg = this._getScreenAlsCfg();
        const steps = cfg.steps;
        let step = 0;
        this._lastWrittenScale = start;
        this._screenRampTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, cfg.stepMs, () => {
            if (!this._screenAlsEnabled || !Main.brightnessManager?.globalScale) {
                this._screenRampTimerId = 0;
                return GLib.SOURCE_REMOVE;
            }
            const curScale = Main.brightnessManager.globalScale;
            if (this._absorbUserBrightnessBias(curScale)) {
                this._screenRampTimerId = 0;
                return GLib.SOURCE_REMOVE;
            }
            step++;
            const val = start + ((desired - start) * (step / steps));
            this._screenAlsTarget = val;
            curScale.value = val;
            this._lastWrittenScale = val;
            if (step >= steps) {
                this._screenRampTimerId = 0;
                return GLib.SOURCE_REMOVE;
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    _tickScreenAls() {
        if (!this._screenAlsEnabled || !this._alsSensor) {
            this._screenAlsTimerId = 0;
            return GLib.SOURCE_REMOVE;
        }
        const scale = Main.brightnessManager?.globalScale;
        if (!scale)
            return GLib.SOURCE_CONTINUE;
        if (!this._screenRampTimerId && this._absorbUserBrightnessBias(scale))
            return GLib.SOURCE_CONTINUE;

        const raw = readFloat(this._alsSensor.rawPath, null);
        if (raw === null)
            return GLib.SOURCE_CONTINUE;
        const cfg = this._getScreenAlsCfg();
        const minPct = this._settings?.get_int('screen-auto-min-brightness') ?? 12;
        const minTarget = minPct / 100;
        const lux = Math.max(0, (raw + this._alsSensor.offset) * this._alsSensor.scale);
        this._screenAlsEma = this._screenAlsEma === null
            ? lux
            : (cfg.alpha * lux + (1 - cfg.alpha) * this._screenAlsEma);
        const base = luxToScreenTarget(this._screenAlsEma, minTarget);
        const desired = Math.clamp(base + this._screenAlsBias, minTarget, 1.0);
        if (this._screenAlsTarget < 0 || Math.abs(desired - this._screenAlsTarget) >= 0.025)
            this._rampScreenTarget(desired);
        return GLib.SOURCE_CONTINUE;
    }

    _setScreenAutoBrightness(enable, fromUser = false) {
        if (this._settings && this._settings.get_boolean('screen-auto-brightness') !== enable)
            this._settings.set_boolean('screen-auto-brightness', enable);
        this._syncingAls = true;
        try {
            this._autoBrightItem.setToggleState(enable);
        } finally {
            this._syncingAls = false;
        }
        if (enable) {
            if (!this._alsSensor || !Main.brightnessManager?.globalScale)
                return;
            this._disableGnomeAmbient();
            if ('autoBrightnessTarget' in Main.brightnessManager)
                Main.brightnessManager.autoBrightnessTarget = -1.0;
            if (fromUser)
                this._screenAlsBias = 0.0;
            this._screenAlsEnabled = true;
            this._tickScreenAls();
            this._restartScreenAlsTimer();
            if (fromUser)
                showOsd('display-brightness-symbolic', STR.osdAutoBrightnessOn, this._settings);
        } else {
            this._stopScreenAutoBrightness();
            if (fromUser)
                showOsd('display-brightness-symbolic', STR.osdAutoBrightnessOff, this._settings);
        }
    }

    destroy() {
        this._destroyed = true;
        this._cancellable?.cancel();
        for (const id of this._settingsSignals ?? [])
            this._settings?.disconnect(id);
        this._settingsSignals = [];
        if (this._monitorsChangedId) {
            Gio.DBus.session.signal_unsubscribe(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }
        this._stopScreenAutoBrightness();
        this._stopFanTimer();
        this._stopTopOffWatch();
        super.destroy();
    }
});

const MagicBookIndicator = GObject.registerClass(
class MagicBookIndicator extends QuickSettings.SystemIndicator {
    _init(settings, openPrefs) {
        super._init();
        this._kbdToggle = new MagicBookKbdToggle(settings);
        this._controlToggle = new MagicBookControlToggle(settings, openPrefs);
        if (settings?.get_boolean('swap-tiles')) {
            this.quickSettingsItems.push(this._controlToggle);
            this.quickSettingsItems.push(this._kbdToggle);
        } else {
            this.quickSettingsItems.push(this._kbdToggle);
            this.quickSettingsItems.push(this._controlToggle);
        }
    }

    destroy() {
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class MagicBookKbdExtension extends Extension {
    _applyBuiltinHidden() {
        const hide = this._settings?.get_boolean('hide-builtin-kbd-toggle') ?? true;
        for (const {item, id} of this._hiddenBuiltins ?? []) {
            if (id) {
                item.disconnect(id);
            }
        }
        this._hiddenBuiltins = [];
        const builtinItems = Main.panel.statusArea.quickSettings?._backlight?.quickSettingsItems ?? [];
        for (const item of builtinItems) {
            if (hide) {
                item.visible = false;
                const id = item.connect('notify::visible', () => {
                    if (item.visible && (this._settings?.get_boolean('hide-builtin-kbd-toggle') ?? true))
                        item.visible = false;
                });
                this._hiddenBuiltins.push({item, id});
            } else if (typeof item._sync === 'function') {
                item._sync();
                this._hiddenBuiltins.push({item, id: 0});
            } else {
                item.visible = true;
                this._hiddenBuiltins.push({item, id: 0});
            }
        }
    }

    _rebuildIndicator() {
        if (this._indicator) {
            if (this._indicator._controlToggle)
                this._indicator._controlToggle._rebuilding = true;
            this._indicator.destroy();
            this._indicator = null;
        }
        this._indicator = new MagicBookIndicator(this._settings, () => this.openPreferences());
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    enable() {
        this._settings = this.getSettings();
        this._extCancellable = new Gio.Cancellable();
        this._extSignals = [];
        this._hiddenBuiltins = [];
        this._applyBuiltinHidden();
        this._rebuildIndicator();

        this._extSignals.push(
            this._settings.connect('changed::swap-tiles', () => this._rebuildIndicator()));
        this._extSignals.push(
            this._settings.connect('changed::hide-builtin-kbd-toggle', () => this._applyBuiltinHidden()));

        this._osdMonitors = [];
        this._watchOsdFile(OSD_TRIGGER_PATH);
        this._watchOsdFile(`${GLib.get_user_runtime_dir()}/honor-dra-osd`);

        this._lastProfile = null;
        this._ppMonitorId = 0;
        this._initPowerProfileOsd();

        this._acUpowerClient = null;
        this._acUpowerDev = null;
        this._acClientSignalId = 0;
        this._acDevSignalId = 0;
        this._lastOnBattery = null;
        this._weakChargerWarned = false;
        this._weakChargerTimerId = 0;
        this._initAcPowerOsd();

        if (typeof Main.osdWindowManager.showAll === 'function') {
            this._origShowAll = Main.osdWindowManager.showAll;
            Main.osdWindowManager.showAll = (icon, label, level, maxLevel) => {
                const iconStr = icon?.to_string?.() ?? '';
                if ((this._settings?.get_boolean('suppress-builtin-kbd-osd') ?? true) &&
                    iconStr.includes('keyboard-brightness') && !label &&
                    level !== undefined && level !== null)
                    return;
                return this._origShowAll.call(Main.osdWindowManager, icon, label, level, maxLevel);
            };
        }
    }

    _watchOsdFile(path) {
        let lastTs = readText(path, '').split('\t')[2] ?? '';
        try {
            const file = Gio.File.new_for_path(path);
            const mon = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
            mon.connect('changed', () => {
                const [icon, label, ts] = readText(path, '').split('\t');
                if (icon && label && ts && ts !== lastTs) {
                    lastTs = ts;
                    showOsd(icon, label, this._settings);
                }
            });
            this._osdMonitors.push(mon);
        } catch {
            // File may not exist if corresponding daemon is not running
        }
    }

    _initPowerProfileOsd() {
        Gio.DBus.system.call(
            'org.freedesktop.UPower.PowerProfiles',
            '/org/freedesktop/UPower/PowerProfiles',
            'org.freedesktop.DBus.Properties',
            'Get',
            new GLib.Variant('(ss)', ['org.freedesktop.UPower.PowerProfiles', 'ActiveProfile']),
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            this._extCancellable,
            (_conn, res) => {
                if (this._extCancellable?.is_cancelled())
                    return;
                try {
                    const reply = Gio.DBus.system.call_finish(res);
                    const [val] = reply.deepUnpack();
                    this._lastProfile = val?.deepUnpack?.() ?? val;
                } catch {
                    this._lastProfile = null;
                }
            }
        );

        this._ppMonitorId = Gio.DBus.system.signal_subscribe(
            'org.freedesktop.UPower.PowerProfiles',
            'org.freedesktop.DBus.Properties',
            'PropertiesChanged',
            '/org/freedesktop/UPower/PowerProfiles',
            null,
            Gio.DBusSignalFlags.NONE,
            (_conn, _sender, _path, _iface, _signal, params) => {
                const [iface, changed] = params.deepUnpack();
                if (iface !== 'org.freedesktop.UPower.PowerProfiles' || !('ActiveProfile' in changed))
                    return;
                const next = changed.ActiveProfile?.deepUnpack?.() ?? changed.ActiveProfile;
                if (!next || next === this._lastProfile)
                    return;
                this._lastProfile = next;
                const map = {
                    performance: ['power-profile-performance-symbolic', STR.osdPerf],
                    balanced: ['power-profile-balanced-symbolic', STR.osdBal],
                    'power-saver': ['power-profile-power-saver-symbolic', STR.osdSaver],
                };
                const osd = map[next];
                if (osd)
                    showOsd(osd[0], osd[1], this._settings);
            }
        );
    }

    _initAcPowerOsd() {
        try {
            this._acUpowerClient = UPower.Client.new();
            this._acUpowerDev = this._acUpowerClient.get_display_device();
        } catch {
            this._acUpowerClient = null;
            this._acUpowerDev = null;
            return;
        }

        this._lastOnBattery = this._acUpowerClient.on_battery;
        this._acClientSignalId = this._acUpowerClient.connect('notify::on-battery', () => {
            if (this._weakChargerTimerId) {
                GLib.Source.remove(this._weakChargerTimerId);
                this._weakChargerTimerId = 0;
            }
            this._weakChargerWarned = false;
            const onBat = this._acUpowerClient.on_battery;
            if (onBat === this._lastOnBattery)
                return;
            this._lastOnBattery = onBat;
            if (this._settings?.get_boolean('osd-ac-power')) {
                const pct = Math.round(this._acUpowerDev?.percentage ?? 0);
                showOsd(
                    onBat ? 'battery-good-symbolic' : 'battery-good-charging-symbolic',
                    onBat ? STR.osdAcUnplugged(pct) : STR.osdAcPlugged(pct),
                    this._settings
                );
            }
            this._scheduleWeakChargerCheck();
        });

        if (this._acUpowerDev) {
            this._acDevSignalId = this._acUpowerDev.connect('notify::state',
                () => this._scheduleWeakChargerCheck());
        }
        this._scheduleWeakChargerCheck();
    }

    _scheduleWeakChargerCheck() {
        if (!this._acUpowerClient || !this._acUpowerDev)
            return;
        const onAc = !this._acUpowerClient.on_battery;
        const discharging = this._acUpowerDev.state === UPower.DeviceState.DISCHARGING;
        if (!onAc || !discharging) {
            if (this._weakChargerTimerId) {
                GLib.Source.remove(this._weakChargerTimerId);
                this._weakChargerTimerId = 0;
            }
            if (!onAc)
                this._weakChargerWarned = false;
            return;
        }
        if (this._weakChargerWarned || this._weakChargerTimerId)
            return;

        this._weakChargerTimerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 8, () => {
            this._weakChargerTimerId = 0;
            if (this._acUpowerClient && !this._acUpowerClient.on_battery &&
                this._acUpowerDev?.state === UPower.DeviceState.DISCHARGING &&
                !this._weakChargerWarned) {
                this._weakChargerWarned = true;
                if (this._settings?.get_boolean('osd-weak-charger'))
                    showOsd('battery-caution-symbolic', STR.osdWeakCharger, this._settings);
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        this._extCancellable?.cancel();
        this._extCancellable = null;
        for (const id of this._extSignals ?? [])
            this._settings?.disconnect(id);
        this._extSignals = [];
        if (this._origShowAll) {
            Main.osdWindowManager.showAll = this._origShowAll;
            this._origShowAll = null;
        }
        if (this._ppMonitorId) {
            Gio.DBus.system.signal_unsubscribe(this._ppMonitorId);
            this._ppMonitorId = 0;
        }
        if (this._weakChargerTimerId) {
            GLib.Source.remove(this._weakChargerTimerId);
            this._weakChargerTimerId = 0;
        }
        if (this._acUpowerClient && this._acClientSignalId)
            this._acUpowerClient.disconnect(this._acClientSignalId);
        if (this._acUpowerDev && this._acDevSignalId)
            this._acUpowerDev.disconnect(this._acDevSignalId);
        this._acClientSignalId = 0;
        this._acDevSignalId = 0;
        this._acUpowerDev = null;
        this._acUpowerClient = null;
        this._lastOnBattery = null;
        this._weakChargerWarned = false;
        for (const mon of this._osdMonitors ?? [])
            mon.cancel();
        this._osdMonitors = [];
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
        this._settings = null;
        for (const {item, id} of this._hiddenBuiltins ?? []) {
            if (id)
                item.disconnect(id);
            if (typeof item._sync === 'function')
                item._sync();
            else
                item.visible = true;
        }
        this._hiddenBuiltins = [];
    }
}
