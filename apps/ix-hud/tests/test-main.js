'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const logic = require('../logic');

const settings = { hud: false, cluster: false, battery: false, theme: 'minimal', speedUnit: 'kmh' };
const callbacks = {};
let onChange;
let started;
let overlay;
let exit;
let screenRender;
let rawRender;
let invalidate;
let visible;
let canvasCount = 0;
let imagePromise;
let now = 10000;
class Overlay {
    constructor() { overlay = this; this.client = { ready: true, backend: 'id8' }; this.layers = { hud: 1 }; }
    setEnabled(hud, cluster) { this.enabled = [hud, cluster]; }
    setSpeed(value, time) { this.speed = { value, time }; }
    setIndicators(value, time) { this.indicators = { value, time }; }
    setBattery(sample) { this.battery = sample; }
    setBatteryEnabled(value) { this.batteryEnabled = value; }
    setTheme(theme) { this.theme = theme; }
    setHudStyle(style) { this.hudStyle = style; }
    setHudSize(size) { this.hudSize = size; }
    setHudSpeed(enabled) { this.hudSpeed = enabled; }
    setSpeedUnit(unit) { this.speedUnit = unit; }
    stop() { this.stopped = true; }
    render() {}
}
let battery;
class Battery {
    constructor(options) { battery = this; this.options = options; }
    setEnabled(enabled) { this.enabled = enabled; }
    tick() {}
}
const drawnText = [];
const drawnColors = [];
const drawnRects = [];
const drawnFills = [];
const drawnLines = [];
const canvas = { clear() { return this; }, gradientRect() { return this; }, card() { return this; },
    roundRect() { return this; },
    fillRect(x, y, w, h, color) { drawnRects.push({ x, y, w, h, color }); return this; },
    fill(points, color) { drawnFills.push(color); return this; },
    polyline(points, width, color) { drawnLines.push({ points, width, color }); return this; }, arc() { return this; },
    text(value, x, y, size, color) { drawnText.push(value); drawnColors.push({ value, x, y, size, color }); } };
const ctx = {
    ui: { image: () => imagePromise || Promise.resolve(), onVisible: (fn) => { visible = fn; } },
    settings: { get: (name) => settings[name], onChange: (fn) => { onChange = fn; } },
    log: { warn: () => {} },
    signals: { watch: (name, instance, handlers) => {
        Object.assign(callbacks, handlers);
        return Promise.resolve({});
    } },
    canvas: () => { canvasCount++; return canvas; },
    onLayout: (fn) => { invalidate = fn; },
    loop: (name, fps, fn) => { rawRender = fn; screenRender = () => { invalidate(); return fn(); }; }
};
const dependencies = {
    './kit/mgu': { run: (app) => { started = app.start(ctx); } },
    './kit/canvas': { Canvas: function Canvas() {} },
    './kit/record': { setImage() {} },
    './kit/car': { conditionOf: () => 5 },
    './kit/readonly-diag': { ReadOnlyDiag: function ReadOnlyDiag() {} },
    './battery': { Battery },
    './logic': logic,
    './overlays': Overlay,
    './car-art': null,
    'zlib': require('zlib'),
    '/var/opt/cluster-render/current/cluster_render_client.js': { ClusterRender: function Client() {} }
};
const context = {
    require: (name) => {
        if (!Object.prototype.hasOwnProperty.call(dependencies, name)) throw new Error('Unexpected dependency ' + name);
        return dependencies[name];
    },
    process: { hrtime: () => [Math.floor(now / 1000), (now % 1000) * 1000000], on: (event, fn) => { if (event === 'exit') exit = fn; } },
    setInterval: () => 1,
    clearInterval: () => {},
    console
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8'), context);
started.then(async () => {
    let before = canvasCount;
    await rawRender();
    assert.strictEqual(canvasCount, before, 'unchanged frame should not be redrawn');
    now += 999;
    await rawRender();
    assert.strictEqual(canvasCount, before);
    now += 1;
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'periodic refresh must still occur');
    visible('MAIN', true);
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'reopening must redraw immediately');
    invalidate();
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'layout changes must redraw immediately');
    callbacks.statusGearboxDrive({ statusActualStageDrive: 'D' });
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'new data must redraw immediately');
    now += 30000;
    await rawRender();
    assert.strictEqual(canvasCount, ++before);
    now += 1;
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'expired data must redraw without waiting for refresh');
    let finish;
    imagePromise = new Promise((resolve) => { finish = resolve; });
    invalidate();
    const pending = rawRender();
    visible('MAIN', true);
    finish();
    await pending;
    imagePromise = null;
    before = canvasCount;
    await rawRender();
    assert.strictEqual(canvasCount, ++before, 'visibility changes during a push must not be lost');
    now = 10000;
    callbacks.statusGearboxDrive({ statusActualStageDrive: null });
    await screenRender();
    assert.ok(!drawnText.includes('iX'));
    assert.ok(!drawnText.includes('SPORT'));
    assert.ok(drawnText.includes('HV BATARYA'));
    assert.ok(drawnText.includes('KAPALI'));
    assert.ok(drawnText.includes('HARITA BAGLI DEGIL'));
    assert.ok(drawnText.includes('DIS HAVA  -- C'));
    for (const color of ['#732838', '#8a3144', '#421720', '#4a1922', '#a43d50'])
        assert.ok(drawnFills.includes(color), 'missing FA-based paint color ' + color);
    const gearShown = (value) => drawnColors.some((entry) => entry.value === value &&
        entry.x === 1240 && entry.y === 490 && entry.size === 64);
    assert.ok(gearShown('--'));
    for (const [stage, expected] of [['P', 'P'], ['R', 'R'], ['N', 'N'], ['D', 'D'], ['B', '--']]) {
        callbacks.statusGearboxDrive({ statusActualStageDrive: stage });
        drawnText.length = 0;
        drawnColors.length = 0;
        await screenRender();
        assert.ok(gearShown(expected));
    }
    now += 30001;
    callbacks.DataPowerTrain2({ statusGearSelectionDrive: '_1' });
    drawnColors.length = 0;
    await screenRender();
    assert.ok(gearShown('D'));
    callbacks.statusGearboxDrive({ statusActualStageDrive: 'P' });
    drawnColors.length = 0;
    await screenRender();
    assert.ok(gearShown('--'), 'conflicting selector inputs must not produce a gear');
    callbacks.statusGearboxDrive({ statusActualStageDrive: 'D' });
    drawnColors.length = 0;
    await screenRender();
    assert.ok(gearShown('D'));
    callbacks.DataPowerTrain2({ statusGearSelectionDrive: 'NP' });
    drawnColors.length = 0;
    await screenRender();
    assert.ok(gearShown('--'));
    now += 30001;
    callbacks.statusGearboxDrive({ statusActualStageDrive: 'P' });
    now += 30001;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(gearShown('--'));
    now = 10000;
    const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
    assert.strictEqual(spec.title, 'iX40 HUD');
    assert.strictEqual(spec.screens[0].title, 'iX40 HUD');
    assert.strictEqual(spec.settings.find((entry) => entry.key === 'hudStyle').default, 'ix');
    assert.strictEqual(spec.settings.find((entry) => entry.key === 'speedUnit').default, 'kmh');
    assert.strictEqual(overlay, undefined);
    for (const [speed, visible] of [[149, false], [150, true], [151, true], [0, false]]) {
        callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: speed * 64 });
        drawnText.length = 0;
        await screenRender();
        assert.strictEqual(drawnText.includes('iX'), visible, 'iX at ' + speed);
        assert.strictEqual(drawnText.includes('SPORT'), visible, 'SPORT at ' + speed);
    }
    for (const [speed, expectedColor] of [[140, '#ffffff'], [141, '#ff6876']]) {
        callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: speed * 64 });
        drawnColors.length = 0;
        await screenRender();
        assert.ok(drawnColors.some((entry) => entry.value === String(speed) && entry.color === expectedColor));
    }
    settings.speedUnit = 'mph';
    onChange();
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 100 * 64 });
    drawnText.length = 0;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('62'));
    assert.ok(drawnText.includes('mph'));
    assert.ok(!drawnText.includes('km/h'));
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 141 * 64 });
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnColors.some((entry) => entry.value === '88' && entry.color === '#ff6876'),
        'speed styling thresholds remain based on the km/h signal');
    settings.speedUnit = 'kmh';
    onChange();
    for (const [speed, count, color] of [[0, 0, '#62c7ff'], [15, 1, '#62c7ff'],
        [16, 2, '#62c7ff'], [140, 10, '#62c7ff'], [141, 10, '#ff6876'],
        [150, 10, '#ff6876'], [400, 10, '#ff6876']]) {
        callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: speed * 64 });
        drawnLines.length = 0;
        await screenRender();
        const lines = drawnLines.filter((line) => line.width === 9 &&
            (line.color === '#62c7ff' || line.color === '#ff6876'));
        assert.strictEqual(lines.length, count, 'speed lines at ' + speed);
        assert.ok(lines.every((line) => line.color === color));
        assert.ok(lines.every((line) => line.points[0][0] === 48 && line.points[1][1] < line.points[0][1]));
        for (let i = 1; i < lines.length; i++)
            assert.ok(lines[i - 1].points[1][1] - lines[i].points[0][1] > 9, 'segments should be separated');
    }
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 141 * 64 });
    await screenRender();
    now = 10500;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnColors.some((entry) => entry.value === '141' && entry.size === 100));
    now = 11000;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnColors.some((entry) => entry.value === '141' && entry.size === 108));
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 140 * 64 });
    await screenRender();
    now = 12000;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnColors.some((entry) => entry.value === '140' && entry.size === 92));
    now = 10000;
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 65535 });
    drawnColors.length = 0;
    drawnText.length = 0;
    drawnLines.length = 0;
    await screenRender();
    assert.ok(drawnColors.some((entry) => entry.value === '--' && entry.color === '#ffffff'));
    assert.ok(!drawnText.includes('SPORT'));
    assert.ok(!drawnLines.some((line) => line.width === 9 && (line.color === '#62c7ff' || line.color === '#ff6876')));
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 150 * 64 });
    now += 2001;
    drawnText.length = 0;
    drawnLines.length = 0;
    await screenRender();
    assert.ok(!drawnText.includes('SPORT'));
    assert.ok(!drawnLines.some((line) => line.width === 9 && (line.color === '#62c7ff' || line.color === '#ff6876')));
    now = 10000;
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 3200 });
    callbacks.ExteriorTemperature({ temperatureExterior: 100 });
    callbacks.statusTyrePressure({ actualValuePressureTyreFLH: 24 });
    drawnText.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('-- bar'));
    callbacks.statusNewCurrentUnitsStatusExt({ unitOfMeasurementAirPressure: 'BAR' });
    callbacks.statusTyrePressure({ actualValuePressureTyreFLH: 24, actualValuePressureTyreFRH: 25 });
    drawnText.length = 0;
    drawnColors.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('DIS HAVA  10.0 C'));
    assert.ok(drawnText.includes('ON SOL'));
    assert.ok(drawnText.includes('ON SAG'));
    assert.ok(drawnText.includes('2.4 bar'));
    assert.ok(drawnText.includes('2.5 bar'));
    assert.ok(drawnColors.some((entry) => entry.value === '2.4 bar' && entry.size === 23));
    callbacks.statusNewCurrentUnitsStatusExt({ unitOfMeasurementAirPressure: 'PSI' });
    drawnText.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('-- bar'));
    callbacks.StatusFunctionsIndicators({ activeFunctionIndicateDirection: 'TIPPBLINKEN_RECHTS' });
    settings.hud = true;
    onChange();
    assert.deepStrictEqual(overlay.enabled, [true, false]);
    assert.strictEqual(overlay.speedUnit, 'kmh');
    assert.strictEqual(overlay.speed.value, 50);
    assert.strictEqual(overlay.indicators.value, 'right');
    assert.strictEqual(battery.enabled, false);
    settings.battery = true;
    onChange();
    assert.strictEqual(battery.enabled, false, 'battery access requires explicit EV confirmation');
    drawnText.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('Batarya icin tam elektrikli arac onayi gerekli'));
    settings.bevConfirmed = true;
    onChange();
    assert.strictEqual(battery.enabled, true);
    assert.strictEqual(overlay.batteryEnabled, true);
    settings.bevConfirmed = false;
    onChange();
    assert.strictEqual(battery.enabled, false, 'withdrawing confirmation stops battery access');
    settings.bevConfirmed = true;
    onChange();
    assert.strictEqual(battery.enabled, true);
    battery.options.onSample({ value: 82, time: 10000 });
    assert.strictEqual(overlay.battery.value, 82);
    battery.options.onError('Batarya servisi baslatilamadi');
    drawnText.length = 0;
    drawnColors.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('Batarya servisi baslatilamadi'));
    assert.ok(drawnText.includes('82 %'));
    assert.ok(drawnColors.some((entry) => entry.value === '82 %' && entry.size === 26));
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === Math.round(450 * 0.82)));
    battery.options.onReady();
    drawnText.length = 0;
    await screenRender();
    assert.ok(!drawnText.includes('Batarya servisi baslatilamadi'),
        'successful battery service initialization clears the old error');
    battery.options.onSample({ value: 82, time: -20000 });
    drawnText.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('VERI YOK'));
    assert.ok(!drawnRects.some((r) => r.color === '#85c5ed'));
    battery.options.onSample({ value: 100, time: 10000 });
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === 450));
    battery.options.onSample({ value: 0, time: 10000 });
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === 450));
    now = 10500;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === 225));
    now = 11000;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(!drawnRects.some((r) => r.color === '#85c5ed'));
    settings.battery = false;
    drawnText.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('KAPALI'));
    assert.ok(!drawnText.includes('Batarya servisi baslatilamadi'));
    assert.ok(!drawnRects.some((r) => r.color === '#85c5ed'));
    settings.theme = 'sport';
    settings.hudSize = 'compact';
    settings.hudStyle = 'ix';
    settings.hudSpeed = false;
    settings.speedUnit = 'mph';
    onChange();
    assert.strictEqual(overlay.theme, 'sport');
    assert.strictEqual(overlay.hudSize, 'compact');
    assert.strictEqual(overlay.hudStyle, 'ix');
    assert.strictEqual(overlay.hudSpeed, false);
    assert.strictEqual(overlay.speedUnit, 'mph');
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 65535 });
    assert.strictEqual(overlay.speed.value, null);
    exit();
    assert.strictEqual(overlay.stopped, true);
    console.log('Native app wiring and opt-in behavior: OK');
}).catch((error) => { console.error(error); process.exitCode = 1; });
