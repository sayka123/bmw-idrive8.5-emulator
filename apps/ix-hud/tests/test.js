'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const logic = require('../logic');
const OverlayController = require('../overlays');

assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 6400 }), 100);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 65535 }), null);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 25600 }), 400);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: 25601 }), null);
assert.strictEqual(logic.decodeSpeed({ speedVehicleCentreOfGravity: -1 }), null);
assert.strictEqual(logic.decodeSpeed({}), null);
assert.strictEqual(logic.displayedSpeed({ value: 100, time: 1000 }, 3000), '100');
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
assert.deepStrictEqual(logic.targetSizes('map:874x749,hud:353x203,widget:2240x896'),
    { hud: { w: 353, h: 203 }, widget: { w: 2240, h: 896 } });

class Canvas {
    constructor(w, h) { this.d = new Uint8Array(w * h * 4); this.operations = []; Canvas.last = this; }
    clear() {}
    text(value) { this.operations.push(['text', value]); }
    polyline(points, width, color) { this.operations.push(['line', color]); }
}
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
overlay.setSpeed(55, now);
overlay.render();
assert.strictEqual(client.frames.length, 4);
overlay.setTheme('sport');
assert.strictEqual(client.frames.length, 6);
assert.deepStrictEqual(Canvas.last.operations.filter((op) => op[0] === 'line').map((op) => op[1]),
    ['#368bd1', '#dd394f']);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '55'));
overlay.setBatteryEnabled(true);
overlay.setBattery({ value: 82, time: now });
overlay.render();
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === 'BAT 82%'));
overlay.setBatteryEnabled(false);
overlay.render();
assert.ok(!Canvas.last.operations.some((op) => op[0] === 'text' && op[1].indexOf('BAT ') === 0));
overlay.render();
assert.strictEqual(client.frames.length, 10);
now += 2001;
overlay.render();
assert.strictEqual(client.frames.length, 12);
assert.ok(Canvas.last.operations.some((op) => op[0] === 'text' && op[1] === '--'));
client.ready = false;
client.emit('disconnected');
assert.deepStrictEqual(client.dropped, [1, 2]);
assert.deepStrictEqual(overlay.layers, {});
assert.ok(statuses[statuses.length - 1].includes('kesildi'));
client.ready = true;
client.emit('ready');
assert.deepStrictEqual(client.created.map((l) => l.target), ['hud', 'widget', 'hud', 'widget']);
assert.strictEqual(client.frames.length, 14);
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
console.log('iX HUD logic and renderer lifecycle: OK');
