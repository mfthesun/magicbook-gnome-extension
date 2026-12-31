import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath, pathToFileURL} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXT_DIR = path.resolve(__dirname, '../magicbook-kbd@mfthesun');
const EXT_JS = path.join(EXT_DIR, 'extension.js');
const BOX_JS = path.join(EXT_DIR, 'box.js');
const PREFS_JS = path.join(EXT_DIR, 'prefs.js');
const CSS_PATH = path.join(EXT_DIR, 'stylesheet.css');
const SCHEMA_XML = path.join(EXT_DIR, 'schemas/org.gnome.shell.extensions.magicbook-kbd.gschema.xml');

const extSrc = fs.readFileSync(EXT_JS, 'utf8');
const boxSrc = fs.readFileSync(BOX_JS, 'utf8');
const prefsSrc = fs.readFileSync(PREFS_JS, 'utf8');
const cssSrc = fs.readFileSync(CSS_PATH, 'utf8');
const schemaSrc = fs.readFileSync(SCHEMA_XML, 'utf8');

class MockSignals {
    constructor() {
        this._nextId = 1;
        this._handlers = new Map();
    }
    connect(sig, fn) {
        const id = this._nextId++;
        if (!this._handlers.has(sig))
            this._handlers.set(sig, new Map());
        this._handlers.get(sig).set(id, fn);
        return id;
    }
    disconnect(id) {
        for (const map of this._handlers.values())
            map.delete(id);
    }
    emit(sig, ...args) {
        const map = this._handlers.get(sig);
        if (!map)
            return;
        for (const fn of [...map.values()])
            fn(this, ...args);
    }
    listenerCount(sig = null) {
        if (sig !== null)
            return this._handlers.get(sig)?.size ?? 0;
        let total = 0;
        for (const map of this._handlers.values())
            total += map.size;
        return total;
    }
}

const SCHEMA_DEFAULTS = {};
for (const m of schemaSrc.matchAll(/<key\s+name="([^"]+)"\s+type="([^"]+)">([\s\S]*?)<\/key>/g)) {
    const def = m[3].match(/<default>([^<]*)<\/default>/)?.[1].trim() ?? '';
    SCHEMA_DEFAULTS[m[1]] = m[2] === 'b' ? def === 'true'
        : m[2] === 'i' ? parseInt(def, 10)
        : def.replace(/^'|'$/g, '');
}

class MockSettings extends MockSignals {
    constructor(values = {}) {
        super();
        this._values = {
            ...SCHEMA_DEFAULTS,
            'show-kbd-tile': true,
            'show-laptop-tile': true,
            'swap-tiles': false,
            'hide-builtin-kbd-toggle': true,
            'osd-enabled': true,
            'suppress-builtin-kbd-osd': true,
            'osd-num-lock': true,
            'osd-ac-power': true,
            'osd-weak-charger': true,
            'show-kbd-timers': true,
            'show-fn-lock': true,
            'show-num-lock': true,
            'show-refresh-rate': true,
            'show-vrr': true,
            'show-color-mode': true,
            'show-screen-auto-brightness': true,
            'show-audio-presets': true,
            'show-camera-toggle': true,
            'show-battery-presets': true,
            'show-fan-speeds': true,
            'show-fans-in-subtitle': false,
            'show-temps': true,
            'show-power-watts': true,
            'show-als-lux': false,
            'show-battery-health': true,
            'kbd-auto-mode': false,
            'kbd-skip-auto-in-cycle': false,
            'restore-refresh-rate': false,
            'restore-charge-thresholds': false,
            'auto-refresh-rate-on-power': false,
            'ac-refresh-rate': 0,
            'battery-refresh-rate': 60,
            'auto-power-profile-on-power': false,
            'ac-power-profile': 'balanced',
            'battery-power-profile': 'power-saver',
            'screen-auto-brightness': false,
            'screen-auto-min-brightness': 12,
            'screen-auto-speed': 'normal',
            'custom-battery-enabled': false,
            'custom-battery-start': 60,
            'custom-battery-end': 80,
            'top-off-active': false,
            'top-off-saved-start': -1,
            'top-off-saved-end': -1,
            'preferred-refresh-rate': 0,
            'charge-start-threshold': -1,
            'charge-end-threshold': -1,
            ...values,
        };
    }
    get_boolean(k) { return Boolean(this._values[k]); }
    set_boolean(k, v) {
        this._values[k] = Boolean(v);
        this.emit(`changed::${k}`, k);
    }
    get_int(k) { return Number(this._values[k]); }
    set_int(k, v) {
        this._values[k] = Number(v);
        this.emit(`changed::${k}`, k);
    }
    get_string(k) { return String(this._values[k]); }
    set_string(k, v) {
        this._values[k] = String(v);
        this.emit(`changed::${k}`, k);
    }
}

function makeEnv({hasOrientation = true} = {}) {
    const timers = new Map();
    let nextTimerId = 1;
    let monoTime = 100000;
    const osdCalls = [];
    const notifications = [];
    const files = new Map();
    const writeLog = [];
    const gnomePower = {'ambient-enabled': true};
    const readOnlyFiles = new Set();
    const dirEntries = new Map();
    const dbusSubs = new Map();
    const systemDbusCalls = [];
    const sessionDbusCalls = [];
    const subprocessCalls = [];
    let nextSubId = 1;

    const keymap = Object.assign(new MockSignals(), {
        _numLock: false,
        get_num_lock_state() { return this._numLock; },
        setNumLock(v) {
            this._numLock = Boolean(v);
            this.emit('state-changed');
        },
    });
    const virtualKeyEvents = [];
    const seat = {
        get_keymap: () => keymap,
        create_virtual_device: type => ({
            type,
            notify_keyval: (ts, keyval, state) => {
                virtualKeyEvents.push({ts, keyval, state});
                if (keyval === 65407 && state === 1)
                    keymap.setNumLock(!keymap._numLock);
            },
        }),
    };

    class MockUpowerDev extends MockSignals {
        constructor() {
            super();
            this.percentage = 69.4;
            this.state = 5;
        }
    }
    class MockUpowerClient extends MockSignals {
        constructor() {
            super();
            this.on_battery = false;
            this._dev = new MockUpowerDev();
        }
        get_display_device() { return this._dev; }
    }

    const upowerInstances = [];
    const origShowAll = (icon, label, level, maxLevel) => {
        osdCalls.push({icon: icon.to_string(), label, level, maxLevel});
    };

    const brightnessScale = {
        _val: 0.5,
        step: 0,
        get value() { return this._val; },
        set value(v) {
            const clamped = Math.min(1.0, Math.max(0.0, v));
            this._val = this.step > 0 ? Math.round(clamped / this.step) * this.step : clamped;
        },
    };

    class MockBoxLayout extends MockSignals {
        constructor(params = {}) {
            super();
            this.params = params;
            this.children = [];
            if (hasOrientation)
                this.orientation = 0;
        }
        add_child(c) { this.children.push(c); }
    }

    class MockButton extends MockSignals {
        constructor(params = {}) {
            super();
            Object.assign(this, params);
            this.visible = true;
            this.hover = false;
            this._focused = false;
        }
        has_key_focus() { return this._focused; }
        grab_key_focus() { this._focused = true; this.emit('key-focus-in'); }
        destroy() { this.destroyed = true; }
    }

    class MockLabel extends MockSignals {
        constructor(params = {}) {
            super();
            this.text = params.text ?? '';
            this.clutter_text = {};
            this.opacity = 255;
        }
    }

    const mocks = {
        files,
        writeLog,
        gnomePower,
        readOnlyFiles,
        dirEntries,
        osdCalls,
        notifications,
        timers,
        upowerInstances,
        dbusSubs,
        systemDbusCalls,
        sessionDbusCalls,
        subprocessCalls,
        keymap,
        virtualKeyEvents,
        brightnessScale,
        settings: new MockSettings(),
        Clutter: {
            KEY_Num_Lock: 65407,
            KEY_Left: 65361,
            KEY_Right: 65363,
            EVENT_STOP: true,
            EVENT_PROPAGATE: false,
            Orientation: {HORIZONTAL: 0, VERTICAL: 1},
            ActorAlign: {CENTER: 2},
            KeyState: {RELEASED: 0, PRESSED: 1},
            InputDeviceType: {KEYBOARD_DEVICE: 1},
            get_default_backend: () => ({
                get_default_seat: () => seat,
            }),
        },
        Pango: {
            EllipsizeMode: {NONE: 0, END: 3},
        },
        Gio: {
            DBusCallFlags: {NONE: 0},
            DBusSignalFlags: {NONE: 0},
            FileQueryInfoFlags: {NONE: 0},
            FileMonitorFlags: {NONE: 0},
            FileCreateFlags: {NONE: 0},
            SubprocessFlags: {NONE: 0},
            Subprocess: {
                new: (argv, flags) => {
                    const rec = {argv, flags};
                    subprocessCalls.push(rec);
                    return {
                        wait_check_async: (_cancellable, cb) => {
                            cb({wait_check_finish: () => true}, {});
                        },
                        wait_check_finish: () => true,
                    };
                },
            },
            Cancellable: class {
                constructor() { this.cancelled = false; }
                cancel() { this.cancelled = true; }
                is_cancelled() { return this.cancelled; }
            },
            ThemedIcon: {
                new: name => ({to_string: () => name}),
            },
            File: {
                new_for_path: p => ({
                    enumerate_children: () => {
                        const list = dirEntries.get(p) ?? [];
                        let i = 0;
                        return {
                            next_file: () => {
                                if (i >= list.length)
                                    return null;
                                const name = list[i++];
                                return {get_name: () => name};
                            },
                        };
                    },
                    monitor_file: () => ({connect: () => 1, cancel: () => {}}),
                    replace_contents: data => {
                        if (readOnlyFiles.has(p))
                            throw new Error(`EACCES: ${p}`);
                        const text = new TextDecoder().decode(data).trim();
                        files.set(p, text);
                        writeLog.push({path: p, value: text});
                    },
                }),
            },
            DBus: {
                system: {
                    call: (bus, obj, iface, method, params, _rt, _fl, _to, _canc, cb) => {
                        systemDbusCalls.push({bus, obj, iface, method, params, cb});
                    },
                    call_finish: () => ({deepUnpack: () => []}),
                    signal_subscribe: () => {
                        const id = nextSubId++;
                        dbusSubs.set(id, true);
                        return id;
                    },
                    signal_unsubscribe: id => dbusSubs.delete(id),
                },
                session: {
                    call: (bus, obj, iface, method, params, _rt, _fl, _to, _canc, cb) => {
                        sessionDbusCalls.push({bus, obj, iface, method, params, cb});
                    },
                    call_finish: () => ({}),
                    signal_subscribe: () => {
                        const id = nextSubId++;
                        dbusSubs.set(id, true);
                        return id;
                    },
                    signal_unsubscribe: id => dbusSubs.delete(id),
                },
            },
            Settings: class {
                get_boolean(k) { return Boolean(gnomePower[k]); }
                set_boolean(k, v) { gnomePower[k] = Boolean(v); }
            },
        },
        GLib: {
            PRIORITY_DEFAULT: 0,
            SOURCE_REMOVE: false,
            SOURCE_CONTINUE: true,
            FileTest: {EXISTS: 1},
            get_home_dir: () => '/home/testuser',
            get_user_data_dir: () => '/home/testuser/.local/share',
            get_user_config_dir: () => '/home/testuser/.config',
            get_language_names: () => ['ru_RU', 'en'],
            get_user_runtime_dir: () => '/run/user/1000',
            get_monotonic_time: () => (monoTime += 5000),
            file_test: p => files.has(p),
            file_get_contents: p => {
                if (!files.has(p))
                    throw new Error(`missing ${p}`);
                return [true, new TextEncoder().encode(files.get(p))];
            },
            timeout_add: (_prio, ms, fn) => {
                const id = nextTimerId++;
                timers.set(id, {ms, fn, kind: 'ms'});
                return id;
            },
            timeout_add_seconds: (_prio, sec, fn) => {
                const id = nextTimerId++;
                timers.set(id, {ms: sec * 1000, fn, kind: 'sec'});
                return id;
            },
            source_remove: id => timers.delete(id),
            Variant: class {
                constructor(sig, val) { this.sig = sig; this.val = val; }
                deepUnpack() { return this.val; }
            },
        },
        GObject: {
            registerClass: cls => class extends cls {
                constructor(...args) {
                    super();
                    if (typeof this._init === 'function')
                        this._init(...args);
                }
            },
        },
        St: {
            ButtonMask: {ONE: 1, TWO: 2, THREE: 4},
            BoxLayout: MockBoxLayout,
            Button: MockButton,
            Label: MockLabel,
        },
        UPower: {
            DeviceState: {
                UNKNOWN: 0, CHARGING: 1, DISCHARGING: 2, EMPTY: 3,
                FULLY_CHARGED: 4, PENDING_CHARGE: 5, PENDING_DISCHARGE: 6,
            },
            Client: {
                new: () => {
                    const c = new MockUpowerClient();
                    upowerInstances.push(c);
                    return c;
                },
            },
        },
        Main: {
            notify: (title, body) => notifications.push({title, body}),
            brightnessManager: {
                globalScale: brightnessScale,
                autoBrightnessTarget: -1.0,
            },
            osdWindowManager: {
                showAll: origShowAll,
            },
            panel: {
                statusArea: {
                    quickSettings: {
                        _backlight: {quickSettingsItems: []},
                        addExternalIndicator: () => {},
                    },
                },
            },
        },
        PopupMenu: {
            Ornament: {NONE: 0, DOT: 1},
            PopupBaseMenuItem: class extends MockSignals {
                constructor(params = {}) {
                    super();
                    this.params = params;
                    this.visible = true;
                    this.children = [];
                    this.styles = [];
                }
                add_style_class_name(cls) { this.styles.push(cls); }
                add_child(c) { this.children.push(c); }
            },
            PopupMenuSection: class {
                constructor() { this.actor = {visible: true}; }
                addMenuItem() {}
                removeAll() {}
            },
            PopupMenuItem: class extends MockSignals {
                constructor(text) {
                    super();
                    this.label = {text};
                    this.visible = true;
                    this.ornament = 0;
                }
                setOrnament(o) { this.ornament = o; }
                destroy() {}
            },
            PopupSeparatorMenuItem: class {
                constructor() { this.visible = true; }
            },
            PopupSwitchMenuItem: class extends MockSignals {
                constructor(_text, state) {
                    super();
                    this.visible = true;
                    this.state = state;
                }
                setToggleState(v) { this.state = v; }
                toggle() {
                    this.state = !this.state;
                    this.emit('toggled', this.state);
                }
            },
        },
        QuickSettings: {
            QuickMenuToggle: class extends MockSignals {
                _init() {
                    this.visible = true;
                    this.checked = false;
                    this.subtitle = '';
                    this.menu = Object.assign(new MockSignals(), {
                        setHeader() {},
                        addMenuItem() {},
                        open() {},
                        close() {},
                    });
                }
                destroy() {}
            },
            SystemIndicator: class {
                _init() { this.quickSettingsItems = []; }
                destroy() {}
            },
        },
        Extension: class {
            getSettings() { return mocks.settings; }
            openPreferences() {}
        },
    };
    mocks.origShowAll = origShowAll;
    return mocks;
}

function rewriteImports(src) {
    return src
        .replace(/import Clutter from 'gi:\/\/Clutter';/, 'const {Clutter} = globalThis.__mbMocks;')
        .replace(/import Pango from 'gi:\/\/Pango';/, 'const {Pango} = globalThis.__mbMocks;')
        .replace(/import Gio from 'gi:\/\/Gio';/, 'const {Gio} = globalThis.__mbMocks;')
        .replace(/import GLib from 'gi:\/\/GLib';/, 'const {GLib} = globalThis.__mbMocks;')
        .replace(/import GObject from 'gi:\/\/GObject';/, 'const {GObject} = globalThis.__mbMocks;')
        .replace(/import St from 'gi:\/\/St';/, 'const {St} = globalThis.__mbMocks;')
        .replace(/import UPower from 'gi:\/\/UPowerGlib';/, 'const {UPower} = globalThis.__mbMocks;')
        .replace(/import \* as Main from 'resource:\/\/\/org\/gnome\/shell\/ui\/main\.js';/, 'const {Main} = globalThis.__mbMocks;')
        .replace(/import \* as PopupMenu from 'resource:\/\/\/org\/gnome\/shell\/ui\/popupMenu\.js';/, 'const {PopupMenu} = globalThis.__mbMocks;')
        .replace(/import \* as QuickSettings from 'resource:\/\/\/org\/gnome\/shell\/ui\/quickSettings\.js';/, 'const {QuickSettings} = globalThis.__mbMocks;')
        .replace(/import \{Extension\} from 'resource:\/\/\/org\/gnome\/shell\/extensions\/extension\.js';/, 'const {Extension} = globalThis.__mbMocks;');
}

// Stage temporary rewritten modules in os.tmpdir() (deleted on process exit)
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magicbook-kbd-test-'));
fs.copyFileSync(path.join(EXT_DIR, 'logic.js'), path.join(tmpDir, 'logic.js'));
fs.writeFileSync(path.join(tmpDir, 'box.js'), rewriteImports(boxSrc), 'utf8');
fs.writeFileSync(
    path.join(tmpDir, 'extension.mjs'),
    rewriteImports(extSrc) + '\nexport {MagicBookControlToggle, MagicBookKbdToggle};\n',
    'utf8'
);
process.on('exit', () => fs.rmSync(tmpDir, {recursive: true, force: true}));

async function loadModules(mocks) {
    globalThis.__mbMocks = mocks;
    const tag = `?t=${Math.random()}`;
    const boxMod = await import(`${pathToFileURL(path.join(tmpDir, 'box.js')).href}${tag}`);
    const extMod = await import(`${pathToFileURL(path.join(tmpDir, 'extension.mjs')).href}${tag}`);
    return {boxMod, extMod};
}

function fireTimer(mocks, id) {
    const t = mocks.timers.get(id);
    assert.ok(t, `timer ${id} not active`);
    const keep = t.fn();
    if (!keep)
        mocks.timers.delete(id);
}

test('schema, prefs.js, extension.js, and stylesheet.css stay consistent', () => {
    const schemaKeys = new Map();
    for (const m of schemaSrc.matchAll(/<key\s+name="([^"]+)"\s+type="([^"]+)"/g))
        schemaKeys.set(m[1], m[2]);
    assert.equal(schemaKeys.size, 53);
    assert.deepEqual(Object.keys(SCHEMA_DEFAULTS).sort(), [...schemaKeys.keys()].sort());
    const probeSettings = new MockSettings();
    for (const key of schemaKeys.keys())
        assert.notEqual(probeSettings.get_string(key), 'undefined', key);
    for (const key of [
        'kbd-lmb-action', 'kbd-rmb-action', 'kbd-mmb-action',
        'laptop-lmb-action', 'laptop-rmb-action', 'laptop-mmb-action',
    ])
        assert.equal(probeSettings.get_string(key), SCHEMA_DEFAULTS[key]);

    const resetBlock = prefsSrc.match(/const RESET_KEYS\s*=\s*\[([\s\S]*?)\];/);
    assert.ok(resetBlock);
    for (const m of resetBlock[1].matchAll(/'([^']+)'/g))
        assert.ok(schemaKeys.has(m[1]), `RESET_KEYS unknown: ${m[1]}`);

    for (const m of prefsSrc.matchAll(/addSwitch\([^,]+,\s*settings,\s*'([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 'b');
    for (const m of prefsSrc.matchAll(/addCombo\([^,]+,\s*settings,\s*'([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 's');
    for (const m of prefsSrc.matchAll(/addIntCombo\([^,]+,\s*settings,\s*'([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 'i');
    for (const m of prefsSrc.matchAll(/addSpin\([^,]+,\s*settings,\s*'([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 'i');
    for (const m of prefsSrc.matchAll(/settings\.bind\('([^']+)'/g))
        assert.ok(schemaKeys.has(m[1]));

    const EXTERNAL_KEYS = new Set(['ambient-enabled']);
    for (const m of extSrc.matchAll(/(?:get|set)_boolean\('([^']+)'/g)) {
        if (!EXTERNAL_KEYS.has(m[1]))
            assert.equal(schemaKeys.get(m[1]), 'b');
    }
    for (const m of extSrc.matchAll(/(?:get|set)_int\('([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 'i');
    for (const m of extSrc.matchAll(/(?:get|set)_string\('([^']+)'/g))
        assert.equal(schemaKeys.get(m[1]), 's');
    for (const m of extSrc.matchAll(/changed::([a-z0-9-]+)/g))
        assert.ok(schemaKeys.has(m[1]));

    for (const [name, pattern] of [
        ['KBD_ACTIONS', /const KBD_ACTIONS\s*=\s*\[([\s\S]*?)\];/],
        ['LAPTOP_ACTIONS', /const LAPTOP_ACTIONS\s*=\s*\[([\s\S]*?)\];/],
    ]) {
        const blk = prefsSrc.match(pattern);
        assert.ok(blk, name);
        for (const m of blk[1].matchAll(/\['([^']+)',/g))
            assert.match(extSrc, new RegExp(`case '${m[1]}':`));
    }

    assert.ok(!extSrc.includes('Math.clamp'));
    assert.ok(!extSrc.includes('_rebuilding'));
    assert.ok(!extSrc.includes('GLib.Source.remove'));
    assert.ok(cssSrc.includes('-st-accent-color'));
    assert.ok(cssSrc.includes('#3584e4'));
});

 test('MagicBookKbdToggle pill rows, Num Lock virtual key, OSD gating, cleanup', async () => {
    const m = makeEnv();
    const {extMod} = await loadModules(m);
    const kbd = new extMod.MagicBookKbdToggle(m.settings);

    assert.equal(kbd._modeRow.item.styles.includes('magicbook-pill-row'), true);
    assert.equal(kbd._timerRow.item.styles.includes('magicbook-pill-row'), true);
    assert.equal(kbd._numLockItem.visible, true);
    assert.equal(kbd._numLockItem.state, false);
    assert.equal(m.osdCalls.length, 0);

    // Hovering a pill updates caption dynamically
    const lowBtn = kbd._modeRow.getButton('low');
    lowBtn.hover = true;
    lowBtn.emit('notify::hover');
    assert.equal(kbd._modeRow.captionLabel.text, 'Слабая');
    lowBtn.hover = false;
    lowBtn.emit('notify::hover');

    // staySwitch toggles without emitting 'activate' (keeps Quick Settings open)
    let fnActivated = 0;
    kbd._fnLockItem.connect('activate', () => { fnActivated++; });
    const prevFn = kbd._fnLockItem.state;
    kbd._fnLockItem.activate();
    assert.equal(kbd._fnLockItem.state, !prevFn);
    assert.equal(fnActivated, 0);
    m.osdCalls.length = 0;

    // Num Lock toggle sends PRESS+RELEASE KEY_Num_Lock and OSD
    kbd._setNumLock(true);
    assert.equal(m.virtualKeyEvents.length, 2);
    assert.equal(m.virtualKeyEvents[0].keyval, 65407);
    assert.equal(m.virtualKeyEvents[0].state, 1);
    assert.equal(m.virtualKeyEvents[1].state, 0);
    assert.equal(kbd._numLockItem.state, true);
    assert.equal(m.osdCalls.length, 1);
    assert.match(m.osdCalls[0].label, /Num Lock: включён/);

    m.settings.set_boolean('osd-num-lock', false);
    m.keymap.setNumLock(false);
    assert.equal(m.osdCalls.length, 1);

    kbd.destroy();
    assert.equal(m.keymap.listenerCount(), 0);
    assert.equal(m.settings.listenerCount(), 0);
});

test('MagicBookControlToggle pill rows, telemetry, camera, audio, ALS, VRR, color-mode, auto-Hz', async () => {
    const m = makeEnv();
    const rawPath = '/sys/bus/iio/devices/iio:device0/in_illuminance_raw';
    m.files.set(rawPath, '0');

    m.dirEntries.set('/sys/class/hwmon', ['hwmon4', 'hwmon5', 'hwmon6']);
    m.files.set('/sys/class/hwmon/hwmon6/name', 'huawei_wmi');
    m.files.set('/sys/class/hwmon/hwmon6/temp1_input', '28000');
    for (const [i, value] of [4246, 4245, 4246, 4245].entries())
        m.files.set(`/sys/class/hwmon/hwmon6/in${i}_input`, String(value));
    m.files.set('/sys/class/hwmon/hwmon5/name', 'coretemp');
    m.files.set('/sys/class/hwmon/hwmon5/temp1_label', 'Package id 0');
    m.files.set('/sys/class/hwmon/hwmon5/temp1_input', '53000');
    m.files.set('/sys/class/hwmon/hwmon4/name', 'nvme');
    m.files.set('/sys/class/hwmon/hwmon4/temp1_label', 'Composite');
    m.files.set('/sys/class/hwmon/hwmon4/temp1_input', '28000');

    m.dirEntries.set('/sys/class/power_supply', ['BAT0']);
    m.files.set('/sys/class/power_supply/BAT0/energy_full', '45000000');
    m.files.set('/sys/class/power_supply/BAT0/energy_full_design', '50000000');
    m.files.set('/sys/class/power_supply/BAT0/cycle_count', '100');
    m.files.set('/sys/class/power_supply/BAT0/status', 'Charging');
    m.files.set('/sys/class/power_supply/BAT0/power_now', '28400000');

    m.dirEntries.set('/sys/bus/usb/devices', ['3-4']);
    m.files.set('/sys/bus/usb/devices/3-4/idVendor', '3277');
    m.files.set('/sys/bus/usb/devices/3-4/idProduct', '009f');
    m.files.set('/sys/bus/usb/devices/3-4/product', 'FHD Camera');
    m.files.set('/sys/bus/usb/devices/3-4/authorized', '1');

    const eeDir = '/home/testuser/.var/app/com.github.wwmm.easyeffects/data/easyeffects/output';
    const eeCfg = '/home/testuser/.var/app/com.github.wwmm.easyeffects/config/easyeffects/db/easyeffectsrc';
    m.files.set(`${eeDir}/Honor MagicBook Pro 16 Reconstructed - Standard.json`, '{}');
    m.files.set(`${eeDir}/Honor MagicBook Pro 16 Reconstructed - Cinema.json`, '{}');
    m.files.set(`${eeDir}/Honor MagicBook Pro 16 Reconstructed - Music.json`, '{}');
    m.files.set(`${eeDir}/Honor MagicBook Pro 16 Reconstructed - Night.json`, '{}');
    m.files.set(eeCfg, '[Presets]\nlastLoadedOutputPreset=Honor MagicBook Pro 16 Reconstructed - Cinema\n');

    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);
    ctrl._alsSensor = {rawPath, scale: 1.0, offset: 0.0};

    // Telemetry + battery cells + watts
    assert.match(ctrl._telemetryItem.label.text, /CPU 53°C · SSD 28°C · BAT 28°C/);
    assert.equal(ctrl._cellVoltagesItem.label.text, 'Ячейки: 4.246 · 4.245 · 4.246 · 4.245 В');
    assert.equal(ctrl._cellVoltagesItem.visible, true);
    m.settings.set_boolean('show-battery-health', false);
    assert.equal(ctrl._batHealthItem.visible, false);
    assert.equal(ctrl._cellVoltagesItem.visible, false);
    m.settings.set_boolean('show-battery-health', true);
    assert.equal(ctrl._cellVoltagesItem.visible, true);
    m.files.delete('/sys/class/hwmon/hwmon6/in2_input');
    ctrl._syncBatteryHealth();
    assert.equal(ctrl._cellVoltagesItem.visible, false);
    m.files.set('/sys/class/hwmon/hwmon6/in2_input', '4246');
    ctrl._syncBatteryHealth();
    assert.equal(ctrl._cellVoltagesItem.visible, true);
    m.files.set(rawPath, '250');
    m.settings.set_boolean('show-als-lux', true);
    assert.match(ctrl._telemetryItem.label.text, /250 лк/);
    assert.match(ctrl._batHealthItem.label.text, /\+28\.4 Вт/);

    // Camera toggle & EACCES fallback
    ctrl._setCamera(false);
    assert.equal(m.files.get('/sys/bus/usb/devices/3-4/authorized'), '0');
    m.readOnlyFiles.add('/sys/bus/usb/devices/3-4/authorized');
    ctrl._setCamera(true);
    assert.equal(m.files.get('/sys/bus/usb/devices/3-4/authorized'), '0');
    assert.equal(m.notifications.length, 1);

    // EasyEffects pill row + cycling
    assert.equal(ctrl._audioRow.item.visible, true);
    assert.equal(ctrl._audioRow.getButton('Honor MagicBook Pro 16 Reconstructed - Cinema').checked, true);
    m.osdCalls.length = 0;
    ctrl._cycleAudioPreset();
    assert.deepEqual(m.subprocessCalls[0].argv.slice(-2), ['-l', 'Honor MagicBook Pro 16 Reconstructed - Music']);
    assert.match(m.osdCalls[0].label, /Звук: музыка/);

    // Screen auto-brightness: quantization, dark-room bias, reset item, no reentrancy, missing ALS
    m.brightnessScale.step = 0.02;
    m.brightnessScale.value = 0.50;
    m.files.set(rawPath, '400');
    ctrl._setScreenAutoBrightness(true, true);
    const biasBefore = ctrl._screenAlsBias;
    for (let i = 0; i < 12 && ctrl._screenRampTimerId; i++)
        fireTimer(m, ctrl._screenRampTimerId);
    assert.equal(ctrl._screenRampTimerId, 0);
    assert.equal(ctrl._screenAlsBias, biasBefore);

    m.brightnessScale.step = 0;
    ctrl._setScreenAutoBrightness(false, false);
    m.files.set(rawPath, '0');
    ctrl._setScreenAutoBrightness(true, true);
    while (ctrl._screenRampTimerId)
        fireTimer(m, ctrl._screenRampTimerId);
    m.brightnessScale.value = 0.90;
    ctrl._tickScreenAls();
    assert.ok(Math.abs(ctrl._screenAlsBias - 0.76) < 0.02);
    assert.equal(ctrl._resetBiasItem.visible, true);
    let biasActivated = 0;
    ctrl._resetBiasItem.connect('activate', () => { biasActivated++; });
    ctrl._resetBiasItem.activate();
    assert.equal(biasActivated, 0);
    assert.equal(ctrl._screenAlsBias, 0.0);
    assert.equal(ctrl._resetBiasItem.visible, false);

    ctrl._setScreenAutoBrightness(false, false);
    let tickCalls = 0, disableCalls = 0, restartCalls = 0;
    const origTick = ctrl._tickScreenAls.bind(ctrl);
    const origDisable = ctrl._disableGnomeAmbient.bind(ctrl);
    const origRestart = ctrl._restartScreenAlsTimer.bind(ctrl);
    ctrl._tickScreenAls = () => { tickCalls++; return origTick(); };
    ctrl._disableGnomeAmbient = () => { disableCalls++; return origDisable(); };
    ctrl._restartScreenAlsTimer = () => { restartCalls++; return origRestart(); };
    ctrl._setScreenAutoBrightness(true, true);
    assert.equal(tickCalls, 1);
    assert.equal(disableCalls, 1);
    assert.equal(restartCalls, 1);
    ctrl._tickScreenAls = origTick;
    ctrl._disableGnomeAmbient = origDisable;
    ctrl._restartScreenAlsTimer = origRestart;

    ctrl._setScreenAutoBrightness(false, false);
    m.osdCalls.length = 0;
    const savedSensor = ctrl._alsSensor;
    ctrl._alsSensor = null;
    ctrl._setScreenAutoBrightness(true, true);
    assert.equal(m.settings.get_boolean('screen-auto-brightness'), false);
    assert.equal(m.osdCalls.length, 0);
    ctrl._alsSensor = savedSensor;

    // VRR, color-mode pill row, rate pill row, auto-Hz
    const fakeMonitors = [[
        ['eDP-1', 'TMA', 'TL160', '0'],
        [
            ['3072x1920@165.001', 3072, 1920, 165.001, 1.5, [1.0, 1.5], {'is-preferred': true}],
            ['3072x1920@165.001+vrr', 3072, 1920, 165.001, 1.5, [1.0, 1.5], {'refresh-rate-mode': 'variable'}],
            ['3072x1920@119.999', 3072, 1920, 119.999, 1.5, [1.0, 1.5], {}],
            ['3072x1920@119.999+vrr', 3072, 1920, 119.999, 1.5, [1.0, 1.5], {'is-current': true, 'refresh-rate-mode': 'variable'}],
            ['3072x1920@60.000', 3072, 1920, 60.000, 1.5, [1.0, 1.5], {}],
            ['3072x1920@60.000+vrr', 3072, 1920, 60.000, 1.5, [1.0, 1.5], {'refresh-rate-mode': 'variable'}],
        ],
        {'color-mode': 0, 'supported-color-modes': [0, 2, 1]},
    ]];
    const fakeLm = [[0, 0, 1.5, 0, true, [['eDP-1', 'TMA', 'TL160', '0']], {}]];
    ctrl._populateDisplayMenu(7, fakeMonitors, fakeLm);
    assert.equal(ctrl._rateRow.item.visible, true);
    const rateBtn120 = ctrl._rateRow.getButton('3072x1920@119.999+vrr');
    assert.equal(rateBtn120.checked, true);
    assert.equal(ctrl._colorModeRow.item.visible, true);
    assert.equal(ctrl._colorModeRow.getButton(0).checked, true);

    // Repeated _populateDisplayMenu with identical modes reuses pill button instances
    ctrl._populateDisplayMenu(8, fakeMonitors, fakeLm);
    assert.equal(ctrl._rateRow.getButton('3072x1920@119.999+vrr'), rateBtn120);

    m.sessionDbusCalls.length = 0;
    ctrl._setVrr(false);
    assert.equal(m.sessionDbusCalls[0].params.val[2][0][5][0][1], '3072x1920@119.999');

    m.sessionDbusCalls.length = 0;
    ctrl._setColorMode(1);
    assert.equal(m.sessionDbusCalls[0].params.val[2][0][5][0][2]['color-mode'].val, 1);

    m.settings.set_boolean('auto-refresh-rate-on-power', true);
    m.sessionDbusCalls.length = 0;
    ctrl.applyAutoRefreshRate(true);
    assert.equal(m.sessionDbusCalls[0].params.val[2][0][5][0][1], '3072x1920@60.000+vrr');
    m.sessionDbusCalls.length = 0;
    ctrl.applyAutoRefreshRate(false);
    assert.equal(m.sessionDbusCalls[0].params.val[2][0][5][0][1], '3072x1920@165.001+vrr');

    ctrl.destroy();
    assert.equal(m.timers.size, 0);
    assert.equal(m.settings.listenerCount(), 0);
});

test('battery hwmon rows are hidden on an old driver without channels', async () => {
    const m = makeEnv();
    m.dirEntries.set('/sys/class/hwmon', ['hwmon0']);
    m.files.set('/sys/class/hwmon/hwmon0/name', 'huawei_wmi');

    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);

    assert.doesNotThrow(() => ctrl._syncTelemetry());
    assert.doesNotThrow(() => ctrl._syncBatteryHealth());
    assert.equal(ctrl._cellVoltagesItem.visible, false);
    assert.equal(ctrl._telemetryItem.label.text.includes('BAT'), false);
    ctrl.destroy();
});

test('battery hwmon refreshes on repeated menu ticks and stops cleanly', async () => {
    const m = makeEnv();
    m.dirEntries.set('/sys/class/hwmon', ['hwmon0']);
    m.files.set('/sys/class/hwmon/hwmon0/name', 'huawei_wmi');
    m.files.set('/sys/class/hwmon/hwmon0/temp1_input', '28000');
    for (const [i, value] of [4246, 4245, 4246, 4245].entries())
        m.files.set(`/sys/class/hwmon/hwmon0/in${i}_input`, String(value));

    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);
    ctrl.menu.emit('open-state-changed', true);
    const timerId = ctrl._fanTimerId;
    assert.equal(m.timers.get(timerId)?.ms, 2000);

    m.files.set('/sys/class/hwmon/hwmon0/temp1_input', '29000');
    m.files.set('/sys/class/hwmon/hwmon0/in0_input', '4300');
    fireTimer(m, timerId);
    assert.match(ctrl._telemetryItem.label.text, /BAT 29°C/);
    assert.match(ctrl._cellVoltagesItem.label.text, /^Ячейки: 4\.300/);

    m.files.delete('/sys/class/hwmon/hwmon0/in2_input');
    fireTimer(m, timerId);
    assert.equal(ctrl._cellVoltagesItem.visible, false);
    m.files.set('/sys/class/hwmon/hwmon0/in2_input', '4246');
    fireTimer(m, timerId);
    assert.equal(ctrl._cellVoltagesItem.visible, true);

    ctrl.menu.emit('open-state-changed', false);
    assert.equal(m.timers.has(timerId), false);
    ctrl.menu.emit('open-state-changed', true);
    assert.notEqual(ctrl._fanTimerId, timerId);
    assert.equal(m.timers.size, 1);
    ctrl.menu.emit('open-state-changed', false);
    ctrl.destroy();
    assert.equal(m.timers.size, 0);
});

test('_syncDisplay DBus error callback hides all display items without TypeError', async () => {
    const m = makeEnv();
    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);

    ctrl._rateSeparator.visible = true;
    ctrl._rateRow.item.visible = true;
    ctrl._vrrItem.visible = true;
    ctrl._colorModeSeparator.visible = true;
    ctrl._colorModeRow.item.visible = true;
    ctrl._displayState = {serial: 1};

    m.Gio.DBus.session.call_finish = () => { throw new Error('DBus error'); };
    m.sessionDbusCalls.length = 0;
    ctrl._syncDisplay();
    const req = m.sessionDbusCalls.find(c => c.method === 'GetCurrentState');
    assert.ok(req, 'GetCurrentState request issued');
    assert.doesNotThrow(() => req.cb({}, {}));
    assert.equal(ctrl._displayState, null);
    assert.equal(ctrl._rateSeparator.visible, false);
    assert.equal(ctrl._rateRow.item.visible, false);
    assert.equal(ctrl._vrrItem.visible, false);
    assert.equal(ctrl._colorModeSeparator.visible, false);
    assert.equal(ctrl._colorModeRow.item.visible, false);

    ctrl.destroy();
    assert.equal(m.timers.size, 0);
});

test('MagicBookKbdExtension AC OSD, weak charger, auto power-profile, cleanup', async () => {
    const m = makeEnv();
    const {extMod} = await loadModules(m);
    const ext = new extMod.default();
    ext.enable();
    const client = m.upowerInstances[0];
    const dev = client._dev;

    client.emit('notify::on-battery');
    assert.equal(m.osdCalls.length, 0);

    m.settings.set_boolean('auto-power-profile-on-power', true);
    client.on_battery = true;
    dev.state = 2;
    client.emit('notify::on-battery');
    assert.equal(m.osdCalls.length, 1);
    assert.equal(m.systemDbusCalls.filter(c => c.method === 'Set')[0].params.val[2].val, 'power-saver');

    m.systemDbusCalls.length = 0;
    client.on_battery = false;
    dev.state = 1;
    client.emit('notify::on-battery');
    assert.equal(m.systemDbusCalls.filter(c => c.method === 'Set')[0].params.val[2].val, 'balanced');

    dev.state = 2;
    dev.emit('notify::state');
    fireTimer(m, ext._weakChargerTimerId);
    assert.equal(ext._weakChargerWarned, true);

    ext.disable();
    assert.equal(ext._weakChargerTimerId, 0);
    assert.equal(m.Main.osdWindowManager.showAll, m.origShowAll);
    assert.equal(client.listenerCount(), 0);
    assert.equal(dev.listenerCount(), 0);
    assert.equal(m.settings.listenerCount(), 0);
    assert.equal(m.timers.size, 0);
    assert.equal(m.dbusSubs.size, 0);
});

test("'clicked' routes LMB/RMB/MMB and custom _runAction mappings on both tiles", async () => {
    const m = makeEnv();
    const ledDir = '/sys/class/leds/platform::kbd_backlight';
    const fnPath = '/sys/devices/platform/huawei-wmi/fn_lock_state';
    m.files.set(`${ledDir}/brightness`, '1');
    m.files.set(`${ledDir}/max_brightness`, '2');
    m.files.set(`${ledDir}/stop_timeout`, '15');
    m.files.set(fnPath, '0');
    m.files.set('/sys/devices/platform/huawei-wmi/charge_control_thresholds', '40 70');

    const {extMod} = await loadModules(m);
    const kbd = new extMod.MagicBookKbdToggle(m.settings);

    kbd.emit('clicked', 1);
    assert.equal(m.files.get(`${ledDir}/brightness`), '2');

    kbd.emit('clicked', 3);
    assert.equal(m.files.get(`${ledDir}/stop_timeout`), '30');

    kbd.emit('clicked', 2);
    assert.equal(m.files.get(fnPath), '1');

    m.settings.set_string('kbd-lmb-action', 'toggle-power');
    kbd.emit('clicked', 1);
    assert.equal(m.files.get(`${ledDir}/brightness`), '0');

    m.settings.set_string('kbd-mmb-action', 'toggle-num-lock');
    const keyEventsBefore = m.virtualKeyEvents.length;
    kbd.emit('clicked', 2);
    assert.equal(m.virtualKeyEvents.length - keyEventsBefore, 2);

    m.settings.set_string('kbd-mmb-action', 'none');
    kbd.emit('clicked', 2);
    assert.equal(m.virtualKeyEvents.length - keyEventsBefore, 2);
    kbd.destroy();

    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);
    const calls = {battery: 0, rate: 0, topOff: 0};
    ctrl._cycleBatteryPreset = () => { calls.battery++; };
    ctrl._cycleRefreshRate = () => { calls.rate++; };
    ctrl._setTopOff = () => { calls.topOff++; };

    ctrl.emit('clicked', 1);
    ctrl.emit('clicked', 3);
    ctrl.emit('clicked', 2);
    assert.deepEqual(calls, {battery: 1, rate: 1, topOff: 1});

    m.settings.set_string('laptop-lmb-action', 'cycle-rate');
    ctrl.emit('clicked', 1);
    assert.deepEqual(calls, {battery: 1, rate: 2, topOff: 1});

    m.settings.set_string('laptop-rmb-action', 'none');
    ctrl.emit('clicked', 3);
    assert.deepEqual(calls, {battery: 1, rate: 2, topOff: 1});

    ctrl.destroy();
});

test('battery thresholds fall back to power_supply/BAT* with safe write order and UPower disable', async () => {
    const m = makeEnv();
    m.dirEntries.set('/sys/class/power_supply', ['BAT0']);
    const bat = '/sys/class/power_supply/BAT0';
    const startP = `${bat}/charge_control_start_threshold`;
    const endP = `${bat}/charge_control_end_threshold`;
    m.files.set(startP, '40');
    m.files.set(endP, '70');

    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);

    assert.equal(ctrl._batRow.item.visible, true);
    assert.equal(ctrl._batRow.getButton('40-70').checked, true);

    m.writeLog.length = 0;
    assert.equal(ctrl._writeThresholds(0, 100), true);
    assert.deepEqual(m.writeLog.map(w => [w.path, w.value]), [[endP, '100'], [startP, '0']]);
    assert.equal(m.files.get(startP), '0');
    assert.equal(m.files.get(endP), '100');

    m.writeLog.length = 0;
    assert.equal(ctrl._writeThresholds(40, 70), true);
    assert.deepEqual(m.writeLog.map(w => [w.path, w.value]), [[startP, '40'], [endP, '70']]);

    m.systemDbusCalls.length = 0;
    m.osdCalls.length = 0;
    ctrl._setTopOff(true);
    const upowerReq = m.systemDbusCalls.find(c => c.method === 'EnableChargeThreshold');
    assert.ok(upowerReq, 'UPower EnableChargeThreshold called before top-off write');
    assert.equal(upowerReq.params.val[0], false);
    assert.equal(m.files.get(endP), '70');
    upowerReq.cb(null, null);
    assert.equal(m.files.get(startP), '0');
    assert.equal(m.files.get(endP), '100');
    assert.equal(ctrl._toppingOff, true);
    assert.equal(m.settings.get_boolean('top-off-active'), true);

    ctrl._setTopOff(false);
    assert.equal(m.files.get(startP), '40');
    assert.equal(m.files.get(endP), '70');
    assert.equal(ctrl._toppingOff, false);
    ctrl.destroy();
});

test('ambient-enabled is saved once and restored on toggle-off and destroy', async () => {
    const m = makeEnv();
    const rawPath = '/sys/bus/iio/devices/iio:device0/in_illuminance_raw';
    m.files.set(rawPath, '200');

    const {extMod} = await loadModules(m);
    const ctrl = new extMod.MagicBookControlToggle(m.settings, null);
    ctrl._alsSensor = {rawPath, scale: 1.0, offset: 0.0};

    ctrl._setScreenAutoBrightness(true, false);
    assert.equal(m.gnomePower['ambient-enabled'], false);
    ctrl._disableGnomeAmbient();
    ctrl._setScreenAutoBrightness(false, true);
    assert.equal(m.gnomePower['ambient-enabled'], true);

    ctrl._setScreenAutoBrightness(true, false);
    assert.equal(m.gnomePower['ambient-enabled'], false);
    ctrl.destroy();
    assert.equal(m.gnomePower['ambient-enabled'], true);

    m.gnomePower['ambient-enabled'] = false;
    const ctrl2 = new extMod.MagicBookControlToggle(m.settings, null);
    ctrl2._alsSensor = {rawPath, scale: 1.0, offset: 0.0};
    ctrl2._setScreenAutoBrightness(true, false);
    assert.equal(m.gnomePower['ambient-enabled'], false);
    ctrl2._stopScreenAutoBrightness();
    assert.equal(m.gnomePower['ambient-enabled'], false);
    ctrl2.destroy();
});

test('_watchOsdFile retries missing files once attached and cancels retries on disable', async () => {
    const m = makeEnv();
    const {extMod} = await loadModules(m);
    const ext = new extMod.default();
    ext.enable();
    assert.equal(m.timers.size, 2);

    const paths = ['/run/honor-dra-osd', '/run/user/1000/honor-dra-osd'];
    for (const p of paths)
        m.files.set(p, '');
    for (const id of [...m.timers.keys()])
        fireTimer(m, id);
    assert.equal(m.timers.size, 0);
    assert.equal(ext._osdMonitors.length, 2);
    ext.disable();
    assert.equal(m.timers.size, 0);

    m.files.clear();
    const ext2 = new extMod.default();
    ext2.enable();
    assert.equal(m.timers.size, 2);
    ext2.disable();
    assert.equal(m.timers.size, 0);
});

test('_watchOsdFile retries when monitor attachment loses the file race', async () => {
    const m = makeEnv();
    const {extMod} = await loadModules(m);
    const originalNewForPath = m.Gio.File.new_for_path;
    m.Gio.File.new_for_path = p => {
        if (p === '/run/honor-dra-osd')
            return {monitor_file: () => { throw new Error('file vanished'); }};
        return originalNewForPath(p);
    };
    m.files.set('/run/honor-dra-osd', '');
    m.files.set('/run/user/1000/honor-dra-osd', '');

    const ext = new extMod.default();
    ext.enable();
    assert.equal(m.timers.size, 1);
    ext.disable();
    assert.equal(m.timers.size, 0);
});

test('_applyBuiltinHidden hides GNOME tile only when own LED tile exists and showAll forwards args', async () => {
    const m = makeEnv();
    const builtin = Object.assign(new MockSignals(), {visible: true});
    m.Main.panel.statusArea.quickSettings._backlight.quickSettingsItems = [builtin];

    const forwarded = [];
    m.Main.osdWindowManager.showAll = (...args) => forwarded.push(args);

    const {extMod} = await loadModules(m);
    const ext = new extMod.default();
    ext.enable();

    assert.equal(builtin.visible, true);

    const brightnessP = '/sys/class/leds/platform::kbd_backlight/brightness';
    m.files.set(brightnessP, '1');
    ext._applyBuiltinHidden();
    assert.equal(builtin.visible, false);

    builtin.visible = true;
    builtin.emit('notify::visible');
    assert.equal(builtin.visible, false);

    m.files.delete(brightnessP);
    ext._applyBuiltinHidden();
    assert.equal(builtin.visible, true);

    m.files.set(brightnessP, '1');
    ext._applyBuiltinHidden();
    assert.equal(builtin.visible, false);

    const icon = {to_string: () => 'audio-volume-high-symbolic'};
    m.Main.osdWindowManager.showAll(icon, 'Vol', 3, 10, 'extra');
    assert.equal(forwarded.length, 1);
    assert.deepEqual(forwarded[0], [icon, 'Vol', 3, 10, 'extra']);

    ext.disable();
    assert.equal(builtin.visible, true);
});
