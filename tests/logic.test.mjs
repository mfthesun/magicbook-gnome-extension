import assert from 'node:assert/strict';
import test from 'node:test';

import {
    ALS_LADDERS,
    EE_PRESET_NAMES,
    chooseNextInCycle,
    clamp,
    computeBatteryWatts,
    collectRefreshRates,
    luxToScreenTarget,
    nextAlsLadder,
    parseChargeThresholds,
    parseColormgrDisplayProfile,
    parseEasyEffectsActivePreset,
    parseTimeoutSeconds,
    pickAutoRefreshRate,
    pickVrrMode,
} from '../magicbook-kbd@mfthesun/logic.js';

test('clamp clamps values to [min, max]', () => {
    assert.equal(clamp(-5, 0, 10), 0);
    assert.equal(clamp(15, 0, 10), 10);
    assert.equal(clamp(4, 0, 10), 4);
});

test('luxToScreenTarget is monotonic and respects minTarget', () => {
    assert.equal(luxToScreenTarget(-10, 0.12), 0.14);
    assert.equal(luxToScreenTarget(0, 0.25), 0.25);
    assert.equal(luxToScreenTarget(5000, 0.12), 1.0);
    let prev = 0;
    for (const lux of [0, 5, 10, 25, 50, 100, 200, 400, 700, 1100, 2000]) {
        const val = luxToScreenTarget(lux, 0.05);
        assert.ok(val >= prev, `non-monotonic at ${lux}: ${val} < ${prev}`);
        prev = val;
    }
});

test('nextAlsLadder applies hysteresis on up and down sweeps', () => {
    let ladder = 0;
    for (const [lux, expected] of [[0, 60], [100, 60], [115, 30], [245, 30], [270, 0]]) {
        ladder = nextAlsLadder(ladder, lux);
        const mapped = [0, 30, 60][ALS_LADDERS[ladder][2]];
        assert.equal(mapped, expected, `up sweep lux=${lux}`);
    }
    for (const [lux, expected] of [[300, 0], [250, 0], [235, 30], [100, 30], [85, 60], [0, 60]]) {
        ladder = nextAlsLadder(ladder, lux);
        const mapped = [0, 30, 60][ALS_LADDERS[ladder][2]];
        assert.equal(mapped, expected, `down sweep lux=${lux}`);
    }
});

test('parseTimeoutSeconds parses suffixes and rejects invalid input', () => {
    assert.equal(parseTimeoutSeconds('0'), 0);
    assert.equal(parseTimeoutSeconds('30s'), 30);
    assert.equal(parseTimeoutSeconds('2m'), 120);
    assert.equal(parseTimeoutSeconds('1h'), 3600);
    assert.equal(parseTimeoutSeconds('18h'), 64800);
    assert.equal(parseTimeoutSeconds('65535'), 65535);
    assert.equal(parseTimeoutSeconds('1d'), null);
    assert.equal(parseTimeoutSeconds('19h'), null);
    assert.equal(parseTimeoutSeconds('65536'), null);
    assert.equal(parseTimeoutSeconds('bad'), null);
    assert.equal(parseTimeoutSeconds('-5'), null);
});

test('parseChargeThresholds parses start and end thresholds', () => {
    assert.deepEqual(parseChargeThresholds('40 70'), [40, 70]);
    assert.deepEqual(parseChargeThresholds('  0   100\n'), [0, 100]);
    assert.equal(parseChargeThresholds('40'), null);
    assert.equal(parseChargeThresholds(''), null);
    assert.equal(parseChargeThresholds('a b'), null);
});

test('parseEasyEffectsActivePreset reads INI key', () => {
    const ini = '[Presets]\nlastLoadedOutputPreset=' + EE_PRESET_NAMES[1] + '\n';
    assert.equal(parseEasyEffectsActivePreset(ini), EE_PRESET_NAMES[1]);
    assert.equal(parseEasyEffectsActivePreset('[Presets]\nother=1\n'), null);
    assert.equal(parseEasyEffectsActivePreset(''), null);
});

test('computeBatteryWatts supports power_now and current*voltage', () => {
    assert.deepEqual(computeBatteryWatts(28400000, null, null, 'Charging'), {watts: 28.4, status: 'Charging'});
    const iv = computeBatteryWatts(null, 500000, 16000000, 'Discharging');
    assert.ok(iv && Math.abs(iv.watts - 8.0) < 1e-6);
    assert.equal(computeBatteryWatts(50000, null, null, 'Charging'), null);
    assert.equal(computeBatteryWatts(null, null, null, 'Not charging'), null);
});

test('collectRefreshRates deduplicates fixed and VRR modes and sorts Hz', () => {
    const monitors = [[
        ['eDP-1', 'TMA', 'TL160', '0'],
        [
            ['3072x1920@165.001', 3072, 1920, 165.001, 1.5, [1.0], {}],
            ['3072x1920@119.999', 3072, 1920, 119.999, 1.5, [1.0], {}],
            ['3072x1920@119.999+vrr', 3072, 1920, 119.999, 1.5, [1.0], {'refresh-rate-mode': 'variable'}],
            ['3072x1920@60.000', 3072, 1920, 60.000, 1.5, [1.0], {}],
        ],
        {},
    ]];
    assert.deepEqual(collectRefreshRates(monitors), [60, 120, 165]);
    assert.deepEqual(collectRefreshRates([]), []);
    assert.deepEqual(collectRefreshRates(null), []);
});

test('pickAutoRefreshRate and pickVrrMode choose expected modes', () => {
    const fixed = [{id: '60f', hz: 60}, {id: '120f', hz: 120}, {id: '165f', hz: 165}];
    const vrr = [{id: '60v', hz: 60}, {id: '120v', hz: 120}, {id: '165v', hz: 165}];
    assert.equal(pickAutoRefreshRate(vrr, true, 0).id, '60v');
    assert.equal(pickAutoRefreshRate(vrr, false, 0).id, '165v');
    assert.equal(pickAutoRefreshRate(vrr, true, 120).id, '120v');
    assert.equal(pickAutoRefreshRate(vrr, true, 90).id, '60v');
    assert.equal(pickVrrMode(vrr, fixed, false, 120).id, '120f');
    assert.equal(pickVrrMode(vrr, fixed, true, 120).id, '120v');
});

test('chooseNextInCycle wraps around', () => {
    assert.equal(chooseNextInCycle(['a', 'b', 'c'], 'a'), 'b');
    assert.equal(chooseNextInCycle(['a', 'b', 'c'], 'c'), 'a');
    assert.equal(chooseNextInCycle(['a', 'b', 'c'], 'missing'), 'a');
    assert.equal(chooseNextInCycle([], 'a'), null);
});

test('parseColormgrDisplayProfile parses real EN colormgr output with Profile 1 + edid Profile 2', () => {
    const out = [
        'Object Path:   /org/freedesktop/ColorManager/devices/xrandr_Tianma',
        'Owner:         mfthesun',
        'Profile 1:     icc-c2832f466a3fd3418c7edbf7886a3933',
        '               /home/mfthesun/.local/share/icc/TL160MDMP01_calibrated.icm',
        'Profile 2:     icc-c1f29e263cd6cd1b00fe75e27573e643',
        '               /home/mfthesun/.local/share/icc/edid-071366493d856b9f4b3656094bcbdf49.icc',
        'Metadata:      XRANDR_name=eDP-1',
    ].join('\n');
    assert.equal(
        parseColormgrDisplayProfile(out),
        '/home/mfthesun/.local/share/icc/TL160MDMP01_calibrated.icm'
    );
});

test('parseColormgrDisplayProfile handles EDID under Profile 2 and arbitrary numbering/spacing', () => {
    const edidOnly = [
        'Profile 2:icc-c1f29e263cd6cd1b00fe75e27573e643',
        '               /home/u/.local/share/icc/edid-071366493d856b9f4b3656094bcbdf49.icc',
    ].join('\n');
    assert.equal(
        parseColormgrDisplayProfile(edidOnly),
        '/home/u/.local/share/icc/edid-071366493d856b9f4b3656094bcbdf49.icc'
    );

    const mixed = [
        'Profile 1: edid-abc.icc',
        'Profile 3:   icc-def',
        '             /tmp/calibrated.icc',
        'Profile 4:/tmp/other.icc',
    ].join('\n');
    assert.equal(parseColormgrDisplayProfile(mixed), '/tmp/calibrated.icc');
    assert.equal(parseColormgrDisplayProfile('Profile 5: /tmp/same-line.icm'), '/tmp/same-line.icm');
});

test('parseColormgrDisplayProfile returns null for empty or profile-less output', () => {
    assert.equal(parseColormgrDisplayProfile(''), null);
    assert.equal(parseColormgrDisplayProfile(null), null);
    assert.equal(parseColormgrDisplayProfile(undefined), null);
    assert.equal(parseColormgrDisplayProfile('Object Path: /org/test\nType: display\n'), null);
    assert.equal(parseColormgrDisplayProfile('Profile 1:     icc-abc\nMetadata: XRANDR_name=eDP-1\n'), null);
});
