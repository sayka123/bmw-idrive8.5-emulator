'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const logic = require('../logic');
const OverlayController = require('../overlays');

for (const [raw, expected] of [[1, 'P'], [2, 'R'], [3, 'N'], [4, 'D'], ['P', 'P'], ['D', 'D'], [0, null], ['B', null]])
    assert.strictEqual(logic.decodeGearStage({ statusActualStageDrive: raw }), expected);
for (const [raw, expected] of [[1, 'N'], [2, 'R'], [3, 'P'], [4, null], [5, 'D'], [13, 'D'], [14, null],
    ['N', 'N'], ['R', 'R'], ['P', 'P'], ['NP', null], ['_1', 'D'], ['_9', 'D'], ['_0', null]])
    assert.strictEqual(logic.decodePowertrainStage({ statusGearSelectionDrive: raw }), expected);
assert.strictEqual(logic.displayedGear({ value: 'D', time: 1000 }, 31000), 'D');
assert.strictEqual(logic.displayedGear({ value: 'D', time: 1000 }, 31001), '--');
assert.strictEqual(logic.displayedGear({ value: 'B', time: 1000 }, 1000), '--');
assert.strictEqual(logic.displayedGear(null, 1000), '--');
assert.strictEqual(logic.reconciledGear({ value: 'D', time: 1000 }, null, 1000), 'D');
assert.strictEqual(logic.reconciledGear(null, { value: 'P', time: 1000 }, 1000), 'P');
assert.strictEqual(logic.reconciledGear({ value: 'D', time: 1000 }, { value: 'D', time: 1000 }, 1000), 'D');
assert.strictEqual(logic.reconciledGear({ value: 'D', time: 1000 }, { value: 'P', time: 1000 }, 1000), '--');
assert.strictEqual(logic.reconciledGear({ value: 'D', time: 1000 }, { value: null, time: 1000 }, 1000), '--');
assert.strictEqual(logic.reconciledGear({ value: 'P', time: 1000 }, { value: 'D', time: 31001 }, 31001), 'D');
assert.strictEqual(logic.reconciledGear({ value: 'D', time: 1000 }, null, 31001), '--');

assert.strictEqual(logic.decodeOutsideTemperature({ temperatureExterior: 100 }), 10);
assert.strictEqual(logic.decodeOutsideTemperature({ temperatureExterior: 255 }), null);
assert.strictEqual(logic.decodeOutsideTemperature({ temperatureExterior: NaN }), null);
assert.strictEqual(logic.pressureUnit({ unitOfMeasurementAirPressure: 1 }), 'BAR');
assert.strictEqual(logic.pressureUnit({ unitOfMeasurementAirPressure: 'PSI' }), 'PSI');
assert.strictEqual(logic.pressureUnit({ unitOfMeasurementAirPressure: 0 }), null);
assert.ok(Math.abs(logic.decodePressure(24, 'BAR') - 2.4) < 0.001);
assert.ok(Math.abs(logic.decodePressure(350, 'PSI') - 2.413) < 0.001);
assert.ok(Math.abs(logic.decodePressure(2400, 'KPA') - 2.4) < 0.001);
assert.strictEqual(logic.decodePressure(240, 'KPA'), null);
assert.strictEqual(logic.decodePressure(24, null), null);
assert.strictEqual(logic.decodePressure(65535, 'BAR'), null);
assert.strictEqual(logic.displayedSensor({ value: 10, time: 1000 }, 31000, 1), '10.0');
assert.strictEqual(logic.displayedSensor({ value: 10, time: 1000 }, 31001, 1), '--');
assert.strictEqual(logic.displayedPressure({ value: 2.4, unit: 'BAR', time: 1000 }, { value: 'PSI', time: 1000 }, 1000), '--');
assert.strictEqual(logic.displayedPressure({ value: 2.4, unit: 'BAR', time: 1000 }, null, 1000), '--');
let bar = logic.batteryBar(null, 20, 1000);
assert.strictEqual(bar.value, 20);
bar = logic.batteryBar(bar, 80, 1000);
assert.strictEqual(logic.batteryBar(bar, 80, 1500).value, 50);
bar = logic.batteryBar(bar, 80, 2000);
assert.strictEqual(bar.value, 80);
bar = logic.batteryBar(bar, 10, 2000);
assert.strictEqual(logic.batteryBar(bar, 10, 2500).value, 45);
assert.strictEqual(logic.batteryBar(bar, null, 2500), null);
assert.strictEqual(logic.batteryBar(bar, 10, 1000).value, 10);

assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 6400 }), 100);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 65535 }), null);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 25600 }), 400);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 25601 }), null);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: -1 }), null);
assert.strictEqual(logic.decodeSpeed({}), null);
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 3000), '100');
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 3000, 'mph'), '62');
assert.strictEqual(logic.displayedSpeed({ value: 160.9344, time: 1000 }, 3000, 'mph'), '100');
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 3000, 'invalid'), '100');
assert.strictEqual(logic.speedUnitLabel('mph'), 'mph');
assert.strictEqual(logic.speedUnitLabel('invalid'), 'km/h');
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 3001), '--');
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 999), '--');
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, NaN), '--');
assert.strictEqual(logic.displayedSpeed({ value: -1, time: 1000 }, 1000), '--');
assert.strictEqual(logic.displayedSpeed({ value: 401, time: 1000 }, 1000), '--');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 'WARNBLINKEN_MANUELL' }), 'both');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 'TIPPBLINKEN_LINKS' }), 'left');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 'BLINKEN_AUS' }), 'off');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 7 }), 'left');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 23 }), 'right');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 24 }), 'both');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 'FAS_RICHTUNGSBLINKEN_HIGHPRIO_RECHTS' }), 'right');
assert.strictEqual(logic.decodeIndicators({ activeFunctionIndicateDirection: 'unknown' }), null);
assert.strictEqual(logic.displayedIndicators({ value: 'left', time: 1000 }, 3001), null);
assert.strictEqual(logic.displayedIndicators({ value: 'left', time: 1000 }, NaN), null);
assert.strictEqual(logic.displayedIndicators({ value: 'invalid', time: 1000 }, 1000), null);
assert.strictEqual(logic.driveReady({ value: 10, time: 1000 }, 61000), true);
assert.strictEqual(logic.driveReady({ value: 10, time: 1000 }, 61001), false);
assert.strictEqual(logic.driveReady({ value: 10, time: 1000 }, 999), false);
assert.strictEqual(logic.driveReady({ value: 7, time: 1000 }, 1000), false);
assert.strictEqual(logic.driveReady({ value: 11, time: 1000 }, 1000), false);
assert.strictEqual(logic.driveReady(null, 1000), false);
assert.deepStrictEqual(logic.targetSizes('map:874x749,hud:353x203,widget:2240x896'),
    { hud: { w: 353, h: 203 }, widget: { w: 2240, h: 896 } });

class Canvas {
    constructor(w, h) {
        this.d = new Uint8Array(w * h * 4);
        this.operations = [];
        Canvas.last = this;
        Canvas.instances.push(this);
    }
    clear() {}
    text(value) { this.operations.push(['text', value]); }
    roundRect() { this.operations.push(['card']); }
    card() { this.operations.push(['card']); }
    fillRect() {}
    polyline(points, width, color) { this.operations.push(['line', color]); }
}
Canvas.instances = [];
class Client extends EventEmitter {
    constructor() {
        super();
        Client.last = this;
        this.ready = false;
        this.backend = 'id8';
        this.targets = 'hud:353x203,widget:2240x896';
        this.created = [];
        this.dropped = [];
        this.frames = [];
    }
    connect() {}
    image(options) { this.created.push(options); return this.created.length; }
    pixels(ref, rects, data) {
        this.frames.push({ ref, size: data.length });
        return ref !== this.failPixels;
    }
    drop(ref) { this.dropped.push(ref); }
    close() { this.closed = true; }
}
const warnings = [];
const statuses = [];
let now = 1000;
const overlay = new OverlayController({ Client, Canvas, clock: () => now, log: { warn: (s) => warnings.push(s) },
    onStatus: (s) => statuses.push(s) });
overlay.setEnabled(false, false);
assert.strictEqual(Client.last, undefined);
overlay.setEnabled(true, true);
const client = Client.last;
client.ready = true;
client.emit('ready');
assert.deepStrictEqual(client.created.map((l) => l.target), ['hud', 'widget']);
assert.ok(client.created.every((l) => l.contend === 0 && l.yield === 1));
assert.strictEqual(client.frames.length, 2);
client.emit('target', 'widget', 'parked', '', '', false, false);
assert.strictEqual(statuses[statuses.length - 1],
    'Widget bekliyor; gerekirse kadran menusunden yeniden secin');
overlay.setSpeed(55, now);
overlay.render();
assert.strictEqual(client.frames.length, 4);
overlay.setTheme('sport');
assert.strictEqual(client.frames.length, 6);
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'line').map((op) => op[1]),
    ['#368bd1', '#dd394f']);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '55'));
overlay.setTheme('id9');
assert.ok(Canvas.last.operations.some((op) => op[0] === 'card'));
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '55'));
overlay.setTheme('sport');
overlay.setBatteryEnabled(true);
overlay.setBattery({ value: 82, time: now });
overlay.render();
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === 'BAT 82%'));
overlay.setBatteryEnabled(false);
overlay.render();
assert.ok(!Canvas.last.operations.some((op) => op[0] === 'text' && op[1].indexOf('BAT ') === 0));
overlay.render();
assert.strictEqual(client.frames.length, 14);
now += 2001;
overlay.render();
assert.strictEqual(client.frames.length, 16);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '--'));
client.ready = false;
client.emit('disconnected');
assert.deepStrictEqual(client.dropped, [1, 2]);
assert.deepStrictEqual(overlay.layers, {});
assert.ok(statuses[statuses.length - 1].includes('kesildi'));
client.ready = true;
client.emit('ready');
assert.deepStrictEqual(client.created.map((l) => l.target), ['hud', 'widget', 'hud', 'widget']);
assert.strictEqual(client.frames.length, 18);
client.emit('refused', 'layer', 3, 'unsupported');
assert.ok(statuses[statuses.length - 1].includes('reddetti'));
assert.deepStrictEqual(client.dropped, [1, 2, 3]);
assert.strictEqual(overlay.layers.hud, undefined);
assert.strictEqual(overlay.layers.widget, 4);
overlay.setEnabled(true, true);
assert.strictEqual(client.created.length, 4);
overlay.setEnabled(false, true);
overlay.setEnabled(true, true);
assert.strictEqual(overlay.layers.hud, 5);
client.failPixels = 5;
overlay.setSpeed(30, now);
overlay.render();
assert.strictEqual(overlay.layers.hud, undefined);
assert.strictEqual(overlay.layers.widget, 4);
assert.deepStrictEqual(client.dropped, [1, 2, 3, 5]);
overlay.setEnabled(true, true);
assert.strictEqual(client.created.length, 5);
client.emit('layer', 4, 'error', 'failed');
assert.strictEqual(overlay.layers.widget, undefined);
assert.deepStrictEqual(client.dropped, [1, 2, 3, 5, 4]);
overlay.setEnabled(false, false);
assert.strictEqual(client.closed, true);

overlay.setEnabled(true, false);
const wrong = Client.last;
wrong.backend = 'id7';
wrong.ready = true;
wrong.emit('ready');
assert.strictEqual(wrong.closed, true);
assert.strictEqual(wrong.created.length, 0);
assert.ok(warnings.length);

const resized = new OverlayController({ Client, Canvas, clock: () => now, log: { warn() {} } });
resized.setHudStyle('modern');
resized.setEnabled(true, true);
const resizeClient = Client.last;
resizeClient.ready = true;
resizeClient.emit('ready');
const widgetRef = resized.layers.widget;
resized.setHudSize('compact');
assert.deepStrictEqual(resizeClient.dropped, [1]);
resized.setEnabled(true, true);
assert.strictEqual(resized.layers.widget, widgetRef);
assert.strictEqual(resizeClient.created[2].w, 208);
assert.strictEqual(resizeClient.created[2].h, 77);
assert.strictEqual(resizeClient.frames[resizeClient.frames.length - 1].size, 208 * 77 * 4);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'line'));
resized.setHudStyle('classic');
resized.render();
assert.ok(!Canvas.last.operations.some((op) => op[0] === 'line'));
resized.setHudStyle('i7');
resized.setSpeed(55, now);
resized.setIndicators('both', now);
resized.setBatteryEnabled(true);
resized.setBattery({ value: 82, time: now });
resized.render();
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HV 82%', '<', '>', '55', 'km/h']);
resized.setHudSpeed(false);
const previousCanvases = Canvas.instances.length;
resized.render();
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HV 82%', '<', '>']);
assert.ok(Canvas.instances.slice(previousCanvases, -1)[0].operations.some((op) => op[0] === 'text' && op[1] === '55'));
for (const style of ['modern', 'classic', 'ix']) {
    resized.setHudStyle(style);
    resized.render();
    assert.ok(!Canvas.last.operations.some((op) => op[0] === 'text' &&
        (op[1] === '55' || op[1] === 'km/h' || op[1] === 'HIZ')));
}
resized.setHudStyle('ix');
resized.setHudSpeed(true);
resized.render();
assert.strictEqual(resized.hudStyle, 'ix');
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'line').map((op) => op[1]),
    ['#85c5ed', '#85c5ed']);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '55'));
resized.setHudStyle('i7');
resized.setHudSpeed(true);
now += 2001;
resized.render();
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HV 82%', '--', 'km/h']);
resized.setSpeed(100, now);
resized.setSpeedUnit('mph');
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HV 82%', '62', 'mph']);
resized.setSpeedUnit('kmh');
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '100'));
resized.setHudSize('standard');
resized.setEnabled(true, true);
assert.strictEqual(resizeClient.created[3].w, 260);
assert.strictEqual(resizeClient.created[3].h, 96);
resized.stop();

const card = new OverlayController({ Client, Canvas, clock: () => now, log: { warn() {} } });
card.setTheme('id9');
card.setBatteryEnabled(true);
card.setSpeed(400, now);
card.setIndicators('both', now);
card.setEnabled(false, true);
Client.last.ready = true;
Client.last.emit('ready');
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HIZ', 'HV --%', '<', '>', '400', 'km/h']);
now += 2001;
card.render();
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'text').map((op) => op[1]),
    ['HIZ', 'HV --%', '--', 'km/h']);
card.setBatteryEnabled(false);
card.render();
assert.ok(!Canvas.last.operations.some((op) => op[0] === 'text' && op[1].indexOf('HV ') === 0));
card.setTheme('unknown');
assert.strictEqual(card.theme, 'minimal');
card.stop();
console.log('iX HUD logic and renderer lifecycle: OK');
