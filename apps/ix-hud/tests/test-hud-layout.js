'use strict';

const assert = require('assert');
const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');
const OverlayController = require('../overlays');

if (process.argv.length < 3 || process.argv.length > 4)
    throw new Error('Usage: node test-hud-layout.js <kit/runtime/canvas.js> [preview.png]');
const Canvas = require(path.resolve(process.argv[2])).Canvas;
let targetSize = '353x203';

class Client extends EventEmitter {
    constructor() {
        super();
        this.ready = false;
        this.backend = 'id8';
        this.targets = 'hud:' + targetSize;
    }
    connect() { this.ready = true; this.emit('ready'); }
    image(options) { this.size = options; return 1; }
    pixels(ref, rect, pixels) { this.frame = Buffer.from(pixels); return true; }
    drop() {}
    close() {}
}

for (targetSize of ['353x203', '208x77', '100x50']) {
    for (const [style, size] of [
        ['i7', 'standard'], ['i7', 'compact'], ['ix', 'standard'], ['ix', 'compact'],
        ['modern', 'standard'], ['modern', 'compact'], ['classic', 'standard'], ['classic', 'compact']
    ]) {
        for (const unit of ['kmh', 'mph']) {
            for (const value of [400, null]) {
                const overlay = new OverlayController({ Client, Canvas, clock: () => 1000, log: { warn() {} } });
                overlay.setHudStyle(style);
                overlay.setHudSize(size);
                overlay.setSpeedUnit(unit);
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
                const baseWidth = size === 'compact' ? 208 : 260;
                const baseHeight = size === 'compact' ? 77 : 96;
                const [targetWidth, targetHeight] = targetSize.split('x').map(Number);
                assert.ok(w <= targetWidth && h <= targetHeight, `${targetSize}: layer exceeds target`);
                assert.ok(Math.abs(w / baseWidth - h / baseHeight) <= 1 / baseHeight,
                    `${targetSize}: layer is stretched`);
                let speedPixels = 0, extraPixels = 0;
                for (let y = 0; y < h; y++) {
                    for (let x = 0; x < w; x++) {
                        const alpha = (y * w + x) * 4 + 3;
                        const a = speed[alpha] !== 0, b = extras[alpha] !== 0;
                        if (a) speedPixels++;
                        if (b) extraPixels++;
                        assert.ok(!(a && b), `${style} ${size} ${unit}: speed overlaps an indicator or battery`);
                        if (a || b) assert.ok(x > 0 && x < w - 1 && y > 0 && y < h - 1,
                            `${size}: content touches the layer edge`);
                    }
                }
                assert.ok(speedPixels > 0 && extraPixels > 0, `${size}: HUD content is empty`);
                overlay.stop();
            }
        }
    }
}
if (process.argv[3]) {
    targetSize = '353x203';
    const overlay = new OverlayController({ Client, Canvas, clock: () => 1000, log: { warn() {} } });
    overlay.setHudStyle('ix');
    overlay.setSpeed(50, 1000);
    overlay.setEnabled(true, false);
    const client = overlay.client;
    const layer = new Canvas(client.size.w, client.size.h);
    layer.d.set(client.frame);
    const background = new Canvas(layer.w, layer.h).clear('#050a12').blit(layer, 0, 0);
    const preview = new Canvas(layer.w * 4, layer.h * 4);
    preview.drawImage(background.d, layer.w, layer.h, 0, 0, preview.w, preview.h);
    fs.writeFileSync(process.argv[3], preview.png());
    overlay.stop();
}
console.log('Real canvas HUD layout: OK');
