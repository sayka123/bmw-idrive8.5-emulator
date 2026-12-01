'use strict';

const MAX_AGE_MS = 2000;
const BATTERY_MAX_AGE_MS = 25000;
const CONDITION_MAX_AGE_MS = 60000;

function driveReady(sample, now) {
    return !!sample && sample.value === 10 &&
        typeof sample.time === 'number' && isFinite(sample.time) &&
        typeof now === 'number' && isFinite(now) &&
        now >= sample.time && now - sample.time <= CONDITION_MAX_AGE_MS;
}

function decodeSpeed(value) {
    const raw = value && value.speedVehicleCentreOfGravity;
    if (typeof raw !== 'number' || !isFinite(raw) || raw < 0 || raw > 400 * 64) return null;
    return raw / 64;
}

function displayedSpeed(sample, now) {
    if (!sample || typeof sample.value !== 'number' || !isFinite(sample.value) ||
        sample.value < 0 || sample.value > 400 ||
        typeof sample.time !== 'number' || !isFinite(sample.time) ||
        typeof now !== 'number' || !isFinite(now) ||
        now < sample.time || now - sample.time > MAX_AGE_MS) return '--';
    return String(Math.round(sample.value));
}

function decodeIndicators(value) {
    const raw = value && value.activeFunctionIndicateDirection;
    if (raw === 'DAUERBLINKEN_LINKS' || raw === 'TIPPBLINKEN_LINKS' ||
        raw === 'FAS_RICHTUNGSBLINKEN_LOWPRIO_LINKS' || raw === 'FAS_RICHTUNGSBLINKEN_MIDPRIO_LINKS' ||
        raw === 'FAS_RICHTUNGSBLINKEN_HIGHPRIO_LINKS' || [7, 9, 18, 20, 22].indexOf(raw) !== -1) return 'left';
    if (raw === 'DAUERBLINKEN_RECHTS' || raw === 'TIPPBLINKEN_RECHTS' ||
        raw === 'FAS_RICHTUNGSBLINKEN_LOWPRIO_RECHTS' || raw === 'FAS_RICHTUNGSBLINKEN_MIDPRIO_RECHTS' ||
        raw === 'FAS_RICHTUNGSBLINKEN_HIGHPRIO_RECHTS' || [8, 10, 19, 21, 23].indexOf(raw) !== -1) return 'right';
    if (raw === 'WARNBLINKEN_MANUELL' || raw === 'CRASH_BLINKEN' ||
        raw === 'AUFFAHRWARNBLINKEN' || raw === 'WARNBLINKEN_NACH_GEFAHRENBREMSUNG' ||
        raw === 'FAS_WARNBLINKEN_AUSPRAEGUNG_1' || raw === 'FAS_WARNBLINKEN_AUSPRAEGUNG_2' ||
        raw === 'FAS_WARNBLINKEN_AUSPRAEGUNG_3' || [1, 6, 12, 13, 16, 24, 25].indexOf(raw) !== -1) return 'both';
    if (raw === 'BLINKEN_AUS') return 'off';
    return null;
}

function displayedIndicators(sample, now) {
    if (!sample || ['left', 'right', 'both', 'off'].indexOf(sample.value) === -1 ||
        typeof sample.time !== 'number' || !isFinite(sample.time) ||
        typeof now !== 'number' || !isFinite(now) ||
        now < sample.time || now - sample.time > MAX_AGE_MS) return null;
    return sample.value;
}

function displayedBattery(sample, now) {
    if (!sample || typeof sample.value !== 'number' || !isFinite(sample.value) ||
        sample.value < 0 || sample.value > 100 ||
        typeof sample.time !== 'number' || !isFinite(sample.time) ||
        typeof now !== 'number' || !isFinite(now) ||
        now < sample.time || now - sample.time > BATTERY_MAX_AGE_MS) return '--';
    return String(Math.round(sample.value));
}

function targetSizes(targets) {
    const result = {};
    String(targets || '').split(',').forEach((item) => {
        const match = /^\s*(hud|widget):(\d+)x(\d+)\s*$/.exec(item);
        if (!match) return;
        const w = Number(match[2]), h = Number(match[3]);
        if (w >= 100 && h >= 50 && w <= 4096 && h <= 4096) result[match[1]] = { w, h };
    });
    return result;
}

module.exports = { decodeSpeed, displayedSpeed, decodeIndicators, displayedIndicators, displayedBattery, driveReady, targetSizes };
