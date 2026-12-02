'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const OverlayController = require('../overlays');

if (process.argv.length < 3 || process.argv.length > 4)
    throw new Error('Usage: node test-widget-layout.js <kit/runtime/canvas.js> [preview.png]');
const Canvas = require(path.resolve(process.argv[2])).Canvas;
let targetSize = '2240x896';

class RecordingCanvas extends Canvas {
    constructor(w, h) {
        super(w, h);
        this.textLayers = [];
        RecordingCanvas.last = this;
    }
    text(value, x, y, size, color, options) {
        const layer = new Canvas(this.w, this.h).clear([0, 0, 0, 0]);
        layer.text(value, x, y, size, color, options);
        this.textLayers.push({ value, pixels: layer.d });
        return super.text(value, x, y, size, color, options);
    }
}

class Client extends EventEmitter {
    constructor() { super(); this.ready = false; this.backend = 'id8'; this.targets = 'widget:' + targetSize; }
    connect() { this.ready = true; this.emit('ready'); }
    image(options) { this.size = options; return 1; }
    pixels(ref, rect, pixels) { this.frame = Buffer.from(pixels); return true; }
    drop() {}
    close() {}
}

for (targetSize of ['2240x896', '200x100', '100x50']) {
    for (const [unit, values] of [
        ['kmh', [[0, '0'], [400, '400'], [null, '--']]],
        ['mph', [[0, '0'], [400, '249'], [null, '--']]]
    ]) {
        for (const [value, expectedSpeed] of values) {
            const overlay = new OverlayController({ Client, Canvas: RecordingCanvas, clock: () => 1000, log: { warn() {} } });
            overlay.setTheme('id9');
            overlay.setSpeedUnit(unit);
            overlay.setSpeed(value, 1000);
            overlay.setIndicators('both', 1000);
            overlay.setBatteryEnabled(true);
            overlay.setBattery({ value: 100, time: 1000 });
            overlay.setEnabled(false, true);
            const { w, h } = overlay.client.size;
            const [targetWidth, targetHeight] = targetSize.split('x').map(Number);
            assert.ok(w <= targetWidth && h <= targetHeight, `${targetSize}: layer exceeds target`);
            assert.ok(Math.abs(w / 320 - h / 128) <= 1 / 128, `${targetSize}: layer is stretched`);
            const layers = RecordingCanvas.last.textLayers;
            assert.ok(layers.some((layer) => layer.value === expectedSpeed));
            assert.ok(layers.some((layer) => layer.value === (unit === 'mph' ? 'mph' : 'km/h')));
            for (let i = 0; i < layers.length; i++) {
                let visible = 0;
                for (let y = 0; y < h; y++) {
                    for (let x = 0; x < w; x++) {
                        const alpha = (y * w + x) * 4 + 3;
                        if (!layers[i].pixels[alpha]) continue;
                        visible++;
                        assert.ok(x > 0 && x < w - 1 && y > 0 && y < h - 1, `${layers[i].value}: touches edge`);
                        for (let j = 0; j < i; j++)
                            assert.ok(!layers[j].pixels[alpha], `${layers[i].value} overlaps ${layers[j].value}`);
                    }
                }
                assert.ok(visible > 0, `${layers[i].value}: not visible`);
            }
            overlay.stop();
        }
    }
}
if (process.argv[3]) {
    targetSize = '2240x896';
    const overlay = new OverlayController({ Client, Canvas, clock: () => 1000, log: { warn() {} } });
    overlay.setTheme('id9');
    overlay.setSpeed(50, 1000);
    overlay.setBatteryEnabled(true);
    overlay.setBattery({ value: 82, time: 1000 });
    overlay.setEnabled(false, true);
    const preview = new Canvas(overlay.client.size.w, overlay.client.size.h);
    preview.d.set(overlay.client.frame);
    fs.writeFileSync(process.argv[3], preview.png());
    overlay.stop();
}
console.log('Real canvas modern widget layout: OK');
