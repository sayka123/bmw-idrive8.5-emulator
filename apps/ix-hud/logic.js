'use strict';

const MAX_AGE_MS = 2000;
const BATTERY_MAX_AGE_MS = 25000;
const CONDITION_MAX_AGE_MS = 60000;
const SENSOR_MAX_AGE_MS = 30000;
const UNIT_MAX_AGE_MS = 120000;
const KMH_PER_MPH = 1.609344;

function speedUnitLabel(unit) {
    return unit === 'mph' ? 'mph' : 'km/h';
}

function fresh(sample, now, maxAge) {
    return !!sample && typeof sample.time === 'number' && isFinite(sample.time) &&
        typeof now === 'number' && isFinite(now) &&
        now >= sample.time && now - sample.time <= maxAge;
}

function decodeOutsideTemperature(value) {
    const raw = value && value.temperatureExterior;
    if (!Number.isInteger(raw) || raw < 0 || raw >= 255) return null;
    const temperature = raw * 0.5 - 40;
    return temperature >= -40 && temperature <= 60 ? temperature : null;
}

function pressureUnit(value) {
    const raw = value && value.unitOfMeasurementAirPressure;
    if (raw === 1 || raw === 'BAR') return 'BAR';
    if (raw === 2 || raw === 'KPA') return 'KPA';
    if (raw === 3 || raw === 'PSI') return 'PSI';
    return null;
}

function decodePressure(raw, unit) {
    if (!Number.isInteger(raw) || raw < 0 || raw >= 65532) return null;
    const factor = { BAR: 1, KPA: 0.01, PSI: 1 / 14.5038 }[unit];
    if (!factor) return null;
    const bar = raw * 0.1 * factor;
    return bar >= 0.5 && bar <= 6 ? bar : null;
}

function displayedSensor(sample, now, digits) {
    return fresh(sample, now, SENSOR_MAX_AGE_MS) &&
        typeof sample.value === 'number' && isFinite(sample.value) ?
        sample.value.toFixed(digits) : '--';
}

function displayedPressure(sample, units, now) {
    if (!fresh(units, now, UNIT_MAX_AGE_MS) || !sample || sample.unit !== units.value)
        return '--';
    return displayedSensor(sample, now, 1);
}

function decodeGearStage(value) {
    const raw = value && value.statusActualStageDrive;
    if (raw === 1 || raw === 'P') return 'P';
    if (raw === 2 || raw === 'R') return 'R';
    if (raw === 3 || raw === 'N') return 'N';
    if (raw === 4 || raw === 'D') return 'D';
    return null;
}

function decodePowertrainStage(value) {
    const raw = value && value.statusGearSelectionDrive;
    if (raw === 1 || raw === 'N') return 'N';
    if (raw === 2 || raw === 'R') return 'R';
    if (raw === 3 || raw === 'P') return 'P';
    if ((Number.isInteger(raw) && raw >= 5 && raw <= 13) ||
        (typeof raw === 'string' && /^_[1-9]$/.test(raw))) return 'D';
    return null;
}

function displayedGear(sample, now) {
    return fresh(sample, now, SENSOR_MAX_AGE_MS) &&
        ['P', 'R', 'N', 'D'].indexOf(sample.value) !== -1 ? sample.value : '--';
}

function reconciledGear(selector, powertrain, now) {
    const sources = [selector, powertrain].filter((sample) => fresh(sample, now, SENSOR_MAX_AGE_MS));
    if (!sources.length) return '--';
    const gear = displayedGear(sources[0], now);
    return gear !== '--' && sources.every((sample) => displayedGear(sample, now) === gear) ? gear : '--';
}

function batteryBar(state, target, now) {
    if (typeof target !== 'number' || !isFinite(target) || target < 0 || target > 100 ||
        typeof now !== 'number' || !isFinite(now)) return null;
    if (!state || now < state.start) return { from: target, target: target, start: now, value: target };
    const progress = Math.min(1, (now - state.start) / 1000);
    const current = state.from + (state.target - state.from) * progress;
    if (target !== state.target) return { from: current, target: target, start: now, value: current };
    return { from: state.from, target: target, start: state.start, value: current };
}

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

function displayedSpeed(sample, now, unit) {
    if (!sample || typeof sample.value !== 'number' || !isFinite(sample.value) ||
        sample.value < 0 || sample.value > 400 ||
        typeof sample.time !== 'number' || !isFinite(sample.time) ||
        typeof now !== 'number' || !isFinite(now) ||
        now < sample.time || now - sample.time > MAX_AGE_MS) return '--';
    const value = unit === 'mph' ? sample.value / KMH_PER_MPH : sample.value;
    return String(Math.round(value));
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

module.exports = { decodeSpeed, displayedSpeed, speedUnitLabel, decodeIndicators, displayedIndicators, displayedBattery,
    driveReady, targetSizes, decodeOutsideTemperature, pressureUnit, decodePressure, displayedSensor, displayedPressure,
    decodeGearStage, decodePowertrainStage, displayedGear, reconciledGear, batteryBar };
