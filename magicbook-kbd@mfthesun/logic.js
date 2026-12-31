'use strict';

// Pure JS helpers for HONOR MagicBook GNOME extension (no gi:// or resource:// imports,
// so `node --test` can import and test this module directly).

// Matches Windows osdservice.exe 3-ladder hysteresis table: [minLux, maxLux, levelIdx] (2=high, 1=low, 0=off)
export const ALS_LADDERS = [
    [0.0, 110.0, 2],
    [90.0, 260.0, 1],
    [240.0, Infinity, 0],
];

// Perceptual GNOME brightness curve (0..1 on Main.brightnessManager.globalScale): [lux, target]
export const SCREEN_ALS_CURVE = [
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

export const SCREEN_ALS_SPEEDS = {
    fast: {interval: 1, alpha: 0.55, steps: 6, stepMs: 50},
    normal: {interval: 2, alpha: 0.35, steps: 12, stepMs: 50},
    smooth: {interval: 3, alpha: 0.20, steps: 20, stepMs: 50},
};

export const EE_PRESET_NAMES = [
    'Honor MagicBook Pro 16 Reconstructed - Standard',
    'Honor MagicBook Pro 16 Reconstructed - Cinema',
    'Honor MagicBook Pro 16 Reconstructed - Music',
    'Honor MagicBook Pro 16 Reconstructed - Night',
];

export function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
}

export function luxToScreenTarget(lux, minTarget = 0.05) {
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
    return clamp(val, minTarget, 1.0);
}

export function nextAlsLadder(curLadder, lux) {
    const safeIdx = clamp(curLadder, 0, ALS_LADDERS.length - 1);
    const [lo, hi] = ALS_LADDERS[safeIdx];
    if (lux >= lo && lux <= hi)
        return safeIdx;
    for (let i = 0; i < ALS_LADDERS.length; i++) {
        if (lux >= ALS_LADDERS[i][0] && lux <= ALS_LADDERS[i][1])
            return i;
    }
    return safeIdx;
}

export function parseTimeoutSeconds(text) {
    if (typeof text !== 'string')
        return null;
    const match = /^(\d+)([smh]?)$/.exec(text.trim());
    if (!match)
        return null;
    const multiplier = {s: 1, m: 60, h: 3600}[match[2] || 's'];
    const seconds = Number(match[1]) * multiplier;
    return Number.isSafeInteger(seconds) && seconds <= 65535 ? seconds : null;
}

export function parseChargeThresholds(raw) {
    if (typeof raw !== 'string' || !raw.trim())
        return null;
    const parts = raw.trim().split(/\s+/).map(n => parseInt(n, 10));
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1]))
        return null;
    return [parts[0], parts[1]];
}

export function parseEasyEffectsActivePreset(iniText) {
    if (typeof iniText !== 'string' || !iniText)
        return null;
    for (const line of iniText.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.startsWith('lastLoadedOutputPreset='))
            return trimmed.slice('lastLoadedOutputPreset='.length).trim() || null;
    }
    return null;
}

export function computeBatteryWatts(powerNow, currentNow, voltageNow, status) {
    let watts = null;
    if (powerNow !== null && powerNow !== undefined && !Number.isNaN(powerNow)) {
        watts = Math.abs(powerNow) / 1e6;
    } else if (
        currentNow !== null && currentNow !== undefined && !Number.isNaN(currentNow) &&
        voltageNow !== null && voltageNow !== undefined && !Number.isNaN(voltageNow)
    ) {
        watts = (Math.abs(currentNow) * Math.abs(voltageNow)) / 1e12;
    }
    if (watts === null || watts < 0.1)
        return null;
    return {watts, status: status || ''};
}

export function collectRefreshRates(monitors) {
    const rates = new Set();
    for (const mon of monitors ?? []) {
        for (const mode of mon?.[1] ?? []) {
            const hz = Math.round(Number(mode?.[3]));
            if (Number.isFinite(hz) && hz > 0)
                rates.add(hz);
        }
    }
    return [...rates].sort((a, b) => a - b);
}

export function pickAutoRefreshRate(candidates, onBattery, wantHz) {
    if (!Array.isArray(candidates) || candidates.length === 0)
        return null;
    if (wantHz === 0)
        return onBattery ? candidates[0] : candidates[candidates.length - 1];
    const exact = candidates.find(c => c.hz === wantHz);
    if (exact)
        return exact;
    let best = candidates[0];
    for (const c of candidates) {
        if (Math.abs(c.hz - wantHz) < Math.abs(best.hz - wantHz))
            best = c;
    }
    return best;
}

export function pickVrrMode(vrrModes, fixedModes, enable, curHz) {
    const pool = enable ? vrrModes : fixedModes;
    if (!Array.isArray(pool) || pool.length === 0)
        return null;
    let best = pool[0];
    for (const c of pool) {
        if (Math.abs(c.hz - curHz) < Math.abs(best.hz - curHz))
            best = c;
    }
    return best;
}

export function parseColormgrDisplayProfile(stdout) {
    if (typeof stdout !== 'string' || !stdout)
        return null;
    const paths = [];
    const lines = stdout.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const match = /^\s*Profile\s+\d+\s*:\s*(.*)$/i.exec(lines[i]);
        if (!match)
            continue;
        for (const candidate of [match[1].trim(), (lines[i + 1] ?? '').trim()]) {
            if (!candidate.includes(' ') && /\.(icc|icm)$/i.test(candidate)) {
                if (!paths.includes(candidate))
                    paths.push(candidate);
                break;
            }
        }
    }
    return paths.find(p => !p.split('/').pop().toLowerCase().startsWith('edid-')) ?? paths[0] ?? null;
}

export function chooseNextInCycle(items, currentId, getId = x => x) {
    if (!Array.isArray(items) || items.length === 0)
        return null;
    const idx = items.findIndex(x => getId(x) === currentId);
    return items[(idx + 1) % items.length];
}
