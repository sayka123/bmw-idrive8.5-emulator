'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const logic = require('../logic');

const settings = { hud: false, cluster: false, battery: false, theme: 'minimal' };
const callbacks = {};
let onChange;
let started;
let overlay;
let exit;
let screenRender;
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
const drawnRects = [];
const canvas = { clear() { return this; }, gradientRect() { return this; }, card() { return this; },
    fillRect(x, y, w, h, color) { drawnRects.push({ x, y, w, h, color }); return this; },
    fill() { return this; }, polyline() { return this; }, arc() { return this; },
    text(value) { drawnText.push(value); } };
const ctx = {
    ui: { image: () => Promise.resolve() },
    settings: { get: (name) => settings[name], onChange: (fn) => { onChange = fn; } },
    log: { warn: () => {} },
    signals: { watch: (name, instance, handlers) => {
        Object.assign(callbacks, handlers);
        return Promise.resolve({});
    } },
    canvas: () => canvas,
    loop: (name, fps, fn) => { screenRender = fn; }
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
    process: { hrtime: () => [10, 0], on: (event, fn) => { if (event === 'exit') exit = fn; } },
    setInterval: () => 1,
    clearInterval: () => {},
    console
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8'), context);
started.then(async () => {
    assert.ok(drawnText.includes('iX40 HUD'));
    assert.ok(drawnText.includes('HUD'));
    assert.ok(drawnText.includes('Kapali'));
    const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
    assert.strictEqual(spec.title, 'iX40 HUD');
    assert.strictEqual(spec.screens[0].title, 'iX40 HUD');
    assert.strictEqual(spec.settings.find((entry) => entry.key === 'hudStyle').default, 'i7');
    assert.strictEqual(overlay, undefined);
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 3200 });
    callbacks.StatusFunctionsIndicators({ activeFunctionIndicateDirection: 'TIPPBLINKEN_RECHTS' });
    settings.hud = true;
    onChange();
    assert.deepStrictEqual(overlay.enabled, [true, false]);
    assert.strictEqual(overlay.speed.value, 50);
    assert.strictEqual(overlay.indicators.value, 'right');
    assert.strictEqual(battery.enabled, false);
    settings.battery = true;
    onChange();
    assert.strictEqual(battery.enabled, true);
    assert.strictEqual(overlay.batteryEnabled, true);
    battery.options.onSample({ value: 82, time: 10000 });
    assert.strictEqual(overlay.battery.value, 82);
    battery.options.onError('Batarya servisi baslatilamadi');
    drawnText.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('Batarya servisi baslatilamadi'));
    assert.ok(drawnText.includes('82 %'));
    assert.ok(drawnText.includes('Acik'));
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === Math.round(416 * 0.82)));
    battery.options.onSample({ value: 82, time: -20000 });
    drawnText.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('-- %'));
    assert.ok(drawnText.includes('VERI BEKLENIYOR'));
    assert.ok(!drawnRects.some((r) => r.color === '#85c5ed'));
    battery.options.onSample({ value: 100, time: 10000 });
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === 416));
    battery.options.onSample({ value: 0, time: 10000 });
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnRects.some((r) => r.color === '#85c5ed' && r.w === 0));
    settings.battery = false;
    drawnText.length = 0;
    drawnRects.length = 0;
    await screenRender();
    assert.ok(drawnText.includes('Kapali'));
    assert.ok(!drawnText.includes('Batarya servisi baslatilamadi'));
    assert.ok(!drawnRects.some((r) => r.color === '#85c5ed'));
    settings.theme = 'sport';
    settings.hudSize = 'compact';
    settings.hudStyle = 'ix';
    settings.hudSpeed = false;
    onChange();
    assert.strictEqual(overlay.theme, 'sport');
    assert.strictEqual(overlay.hudSize, 'compact');
    assert.strictEqual(overlay.hudStyle, 'ix');
    assert.strictEqual(overlay.hudSpeed, false);
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 65535 });
    assert.strictEqual(overlay.speed.value, null);
    exit();
    assert.strictEqual(overlay.stopped, true);
    console.log('Native app wiring and opt-in behavior: OK');
}).catch((error) => { console.error(error); process.exitCode = 1; });
