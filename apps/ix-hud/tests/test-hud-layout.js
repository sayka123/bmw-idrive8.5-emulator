'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const path = require('path');
const OverlayController = require('../overlays');

if (process.argv.length !== 3) throw new Error('Usage: node test-hud-layout.js <kit/runtime/canvas.js>');
const Canvas = require(path.resolve(process.argv[2])).Canvas;

class Client extends EventEmitter {
    constructor() {
        super();
        this.ready = false;
        this.backend = 'id8';
        this.targets = 'hud:353x203';
    }
    connect() { this.ready = true; this.emit('ready'); }
    image(options) { this.size = options; return 1; }
    pixels(ref, rect, pixels) { this.frame = Buffer.from(pixels); return true; }
    drop() {}
    close() {}
}

for (const size of ['standard', 'compact']) {
    for (const value of [400, null]) {
        const overlay = new OverlayController({ Client, Canvas, clock: () => 1000, log: { warn() {} } });
        overlay.setHudSize(size);
        overlay.setSpeed(value, 1000);
        overlay.setEnabled(true, false);
        const client = overlay.client;
        const speed = client.frame;
        overlay.setHudSpeed(false);
        overlay.setIndicators('both', 1000);
        overlay.setBatteryEnabled(true);
        overlay.setBattery(value === null ? null : { value: 100, time: 1000 });
        overlay.render();
        const extras = client.frame;
        const { w, h } = client.size;
        let speedPixels = 0, extraPixels = 0;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const alpha = (y * w + x) * 4 + 3;
                const a = speed[alpha] !== 0, b = extras[alpha] !== 0;
                if (a) speedPixels++;
                if (b) extraPixels++;
                assert.ok(!(a && b), `${size}: speed overlaps an indicator or battery`);
                if (a || b) assert.ok(x > 0 && x < w - 1 && y > 0 && y < h - 1,
                    `${size}: content touches the layer edge`);
            }
        }
        assert.ok(speedPixels > 0 && extraPixels > 0, `${size}: HUD content is empty`);
        overlay.stop();
    }
}
console.log('Real canvas HUD layout: OK');
