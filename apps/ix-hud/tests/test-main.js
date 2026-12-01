'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const logic = require('../logic');

const settings = { hud: false, cluster: false, theme: 'minimal' };
const callbacks = {};
let onChange;
let started;
let overlay;
let exit;
class Overlay {
    constructor() { overlay = this; }
    setEnabled(hud, cluster) { this.enabled = [hud, cluster]; }
    setSpeed(value, time) { this.speed = { value, time }; }
    setIndicators(value, time) { this.indicators = { value, time }; }
    setTheme(theme) { this.theme = theme; }
    stop() { this.stopped = true; }
    render() {}
}
const canvas = { clear() { return this; }, text() {} };
const ctx = {
    ui: { image: () => Promise.resolve() },
    settings: { get: (name) => settings[name], onChange: (fn) => { onChange = fn; } },
    log: { warn: () => {} },
    signals: { watch: (name, instance, handlers) => {
        Object.assign(callbacks, handlers);
        return Promise.resolve({});
    } },
    canvas: () => canvas,
    loop: () => {}
};
const dependencies = {
    './kit/mgu': { run: (app) => { started = app.start(ctx); } },
    './kit/canvas': { Canvas: function Canvas() {} },
    './logic': logic,
    './overlays': Overlay,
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
started.then(() => {
    assert.strictEqual(overlay, undefined);
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 3200 });
    callbacks.StatusFunctionsIndicators({ activeFunctionIndicateDirection: 'TIPPBLINKEN_RECHTS' });
    settings.hud = true;
    onChange();
    assert.deepStrictEqual(overlay.enabled, [true, false]);
    assert.strictEqual(overlay.speed.value, 50);
    assert.strictEqual(overlay.indicators.value, 'right');
    settings.theme = 'sport';
    onChange();
    assert.strictEqual(overlay.theme, 'sport');
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 65535 });
    assert.strictEqual(overlay.speed.value, null);
    exit();
    assert.strictEqual(overlay.stopped, true);
    console.log('Native app wiring and opt-in behavior: OK');
}).catch((error) => { console.error(error); process.exitCode = 1; });
