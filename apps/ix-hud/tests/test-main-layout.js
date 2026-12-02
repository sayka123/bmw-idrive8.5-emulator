'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const logic = require('../logic');

if (process.argv.length < 3 || process.argv.length > 5)
    throw new Error('Usage: node test-main-layout.js <kit/runtime/canvas.js> [preview.png] [car-art.js]');
const Canvas = require(path.resolve(process.argv[2])).Canvas;
const record = require(path.join(path.dirname(path.resolve(process.argv[2])), 'record.js'));
const { Recorder, play } = record;
const environment = {};
const artData = process.argv[4] ? require(path.resolve(process.argv[4])) : null;

class RecordingCanvas extends Canvas {
    constructor(w, h) { super(w, h); this.textLayers = []; this.cards = 0; this.tyreRings = 0; this.speedLines = []; }
    card(...args) { this.cards++; return super.card(...args); }
    polyline(...args) {
        if (args[1] === 9 && (args[2] === '#62c7ff' || args[2] === '#ff6876'))
            this.speedLines.push(args);
        return super.polyline(...args);
    }
    arc(...args) {
        if (args[6] === '#8aa5b7') this.tyreRings++;
        return super.arc(...args);
    }
    text(value, x, y, size, color, options) {
        const layer = new Canvas(this.w, this.h).clear([0, 0, 0, 0]);
        layer.text(value, x, y, size, color, options);
        this.textLayers.push({ value, x, y, color, pixels: layer.d });
        return super.text(value, x, y, size, color, options);
    }
}

const settings = { hud: true, cluster: true, battery: true, speedUnit: 'kmh' };
let start, render, battery, lastCanvas, invalidate;
let now = 10000;
const callbacks = {};
class Overlay {
    constructor(options) {
        this.client = { ready: true, backend: 'id8' };
        this.layers = { hud: 1, widget: 2 };
        options.onStatus('Renderer bagli; gorunum onayi bekleniyor');
    }
    setSpeed() {}
    setIndicators() {}
    setBattery() {}
    setBatteryEnabled() {}
    setTheme() {}
    setHudStyle() {}
    setHudSize() {}
    setHudSpeed() {}
    setSpeedUnit() {}
    setEnabled() {}
    render() {}
    stop() {}
}
class Battery {
    constructor(options) { battery = options; }
    setEnabled() {}
    tick() {}
}
const ctx = {
    ui: { image: (id, canvas) => { lastCanvas = canvas; return Promise.resolve(); }, onVisible() {} },
    settings: { get: (name) => settings[name], onChange() {} },
    log: { warn() {} },
    signals: { watch: (name, instance, handlers) => { Object.assign(callbacks, handlers); return Promise.resolve({}); } },
    canvas: (w, h) => new RecordingCanvas(w, h),
    onLayout: (fn) => { invalidate = fn; },
    loop: (name, fps, fn) => { render = () => { invalidate(); return fn(); }; }
};
const dependencies = {
    './kit/mgu': { run: (app) => { start = app.start(ctx); } },
    './kit/canvas': { Canvas },
    './kit/record': record,
    './kit/car': { conditionOf: (value) => value },
    './kit/readonly-diag': { ReadOnlyDiag: function () {} },
    './battery': { Battery },
    './logic': logic,
    './overlays': Overlay,
    './car-art': artData,
    'zlib': require('zlib'),
    '/var/opt/cluster-render/current/cluster_render_client.js': { ClusterRender: function () {} }
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../main.js'), 'utf8'), {
    require: (name) => {
        if (!Object.prototype.hasOwnProperty.call(dependencies, name)) throw new Error('Unexpected dependency ' + name);
        return dependencies[name];
    },
    process: { hrtime: () => [Math.floor(now / 1000), (now % 1000) * 1000000], on() {}, env: environment },
    Buffer,
    setInterval: () => 1,
    clearInterval() {}
});
start.then(async () => {
    callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 25600 });
    callbacks.ExteriorTemperature({ temperatureExterior: 0 });
    callbacks.statusGearboxDrive({ statusActualStageDrive: 'D' });
    callbacks.statusNewCurrentUnitsStatusExt({ unitOfMeasurementAirPressure: 'BAR' });
    callbacks.statusTyrePressure({ actualValuePressureTyreFLH: 60, actualValuePressureTyreFRH: 60,
        actualValuePressureTyreRLH: 60, actualValuePressureTyreRRH: 60 });
    battery.onSample({ value: 100, time: 10000 });
    battery.onError('Batarya servisi baslatilamadi; uygulamayi yeniden baslatin');
    await render();
    now = 11000;
    await render();
    const { w, h, textLayers } = lastCanvas;
    assert.ok(textLayers.some((layer) => layer.value === '400' && layer.color === '#ff6876'));
    assert.strictEqual(lastCanvas.speedLines.length, 10);
    assert.ok(lastCanvas.speedLines.every((line) => line[2] === '#ff6876' &&
        line[0][0][0] < 150 && line[0][1][1] < line[0][0][1]));
    assert.strictEqual(lastCanvas.tyreRings, 4);
    assert.ok(textLayers.some((layer) => layer.value === 'DIS HAVA  -40.0 C'));
    assert.ok(textLayers.some((layer) => layer.value === 'D'));
    for (const label of ['ON SOL', 'ON SAG', 'ARKA SOL', 'ARKA SAG'])
        assert.ok(textLayers.some((layer) => layer.value === label));
    assert.strictEqual(textLayers.filter((layer) => layer.value === '6.0 bar').length, 4);
    for (let i = 0; i < textLayers.length; i++) {
        let visible = 0;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const alpha = (y * w + x) * 4 + 3;
                if (!textLayers[i].pixels[alpha]) continue;
                visible++;
                assert.ok(x > 0 && x < w - 1 && y > 0 && y < h - 1, `${textLayers[i].value}: touches edge`);
                for (let j = 0; j < i; j++)
                    assert.ok(!textLayers[j].pixels[alpha], `${textLayers[i].value} overlaps ${textLayers[j].value}`);
            }
        }
        assert.ok(visible > 0, `${textLayers[i].value}: not visible`);
    }
    callbacks.statusTyrePressure({ actualValuePressureTyreFLH: 24, actualValuePressureTyreFRH: 25,
        actualValuePressureTyreRLH: 26, actualValuePressureTyreRRH: 27 });
    await render();
    for (const [label, value] of [['ON SOL', '2.4 bar'], ['ON SAG', '2.5 bar'],
        ['ARKA SOL', '2.6 bar'], ['ARKA SAG', '2.7 bar']]) {
        const labelLayer = lastCanvas.textLayers.find((layer) => layer.value === label);
        const valueLayer = lastCanvas.textLayers.find((layer) => layer.value === value);
        assert.ok(labelLayer && valueLayer, `${label}: missing value`);
        assert.strictEqual(valueLayer.x, labelLayer.x);
        assert.strictEqual(valueLayer.y - labelLayer.y, 23);
    }
    callbacks.statusTyrePressure({ actualValuePressureTyreFLH: 60, actualValuePressureTyreFRH: 60,
        actualValuePressureTyreRLH: 60, actualValuePressureTyreRRH: 60 });
    now = 10000;
    if (artData && artData.layout === 'full') {
        assert.ok(textLayers.some((layer) => layer.value === '400'));
        assert.ok(textLayers.some((layer) => layer.value === '100 %'));
        assert.ok(textLayers.some((layer) => layer.value === 'HARITA BAGLI DEGIL'));
        battery.onSample({ value: 82, time: 10000 });
        await render();
        assert.ok(lastCanvas.textLayers.some((layer) => layer.value === '82 %'));
        settings.battery = false;
        await render();
        assert.ok(lastCanvas.textLayers.some((layer) => layer.value === 'KAPALI'));
        settings.battery = true;
        battery.onSample(null);
        await render();
        assert.ok(lastCanvas.textLayers.some((layer) => layer.value === 'VERI YOK'));
        battery.onSample({ value: 100, time: 10000 });
    }
    if (!artData || artData.layout === 'full') {
        const areas = artData ? [[578, 190, 110, 25], [915, 190, 110, 25]] :
            [[1236, 359, 54, 20], [1401, 359, 60, 20]];
        const lampPixels = () => areas.map(([x, y, width, height]) => {
            const values = [];
            for (let row = y; row < y + height; row++)
                for (let col = x; col < x + width; col++) {
                    const p = (row * w + col) * 4;
                    values.push(lastCanvas.d[p], lastCanvas.d[p + 1], lastCanvas.d[p + 2]);
                }
            return Buffer.from(values);
        });
        const off = lampPixels();
        callbacks.VehicleCondition({ statusConditionVehicle: 10 });
        now = 11000;
        await render();
        const halfway = lampPixels();
        callbacks.VehicleCondition({ statusConditionVehicle: 10 });
        now = 12000;
        await render();
        const on = lampPixels();
        for (let i = 0; i < areas.length; i++) {
            assert.ok(!off[i].equals(halfway[i]), 'headlight did not begin its animation');
            assert.ok(!halfway[i].equals(on[i]), 'headlight did not complete its animation');
        }
        callbacks.VehicleCondition({ statusConditionVehicle: 7 });
        await render();
        const stopped = lampPixels();
        for (let i = 0; i < areas.length; i++) assert.ok(off[i].equals(stopped[i]), 'headlight stayed on');
        callbacks.VehicleCondition({ statusConditionVehicle: 10 });
        now = 73001;
        await render();
        const stale = lampPixels();
        for (let i = 0; i < areas.length; i++) assert.ok(off[i].equals(stale[i]), 'stale state lit headlight');
        callbacks.VehicleCondition({ statusConditionVehicle: 10 });
        now = 75001;
        await render();
        const renewed = lampPixels();
        for (let i = 0; i < areas.length; i++) assert.ok(on[i].equals(renewed[i]), 'fresh state did not relight headlight');
        now = 10000;
    }
    ctx.canvas = (width, height) => new Recorder(width, height);
    await render();
    const recorded = new Canvas(w, h);
    play(lastCanvas.words(), recorded);
    if (process.argv[4]) {
        assert.ok(lastCanvas.images.has(0x49584341), 'image missing from recorder');
        const image = record.imageById.get(0x49584341);
        assert.strictEqual(image.data.length, image.w * image.h * 4);
        assert.strictEqual(environment.MGU_RENDERER, 'software');
        if (artData.layout === 'full') {
            for (const [left, right, rows] of [[100, 166, [95, 120, 140]], [635, 705, [95, 120, 155]]]) {
                for (const y of rows) {
                    const x = Math.floor((left + right) / 2);
                    const a = (y * image.w + left - 1) * 4;
                    const b = (y * image.w + right) * 4;
                    const center = (y * image.w + x) * 4;
                    const fraction = (x - left + 1) / (right - left + 1);
                    for (let channel = 0; channel < 4; channel++) {
                        const expected = image.data[a + channel] +
                            (image.data[b + channel] - image.data[a + channel]) * fraction;
                        assert.ok(Math.abs(image.data[center + channel] - expected) <= 0.5,
                            'background still contains static text');
                    }
                }
            }
            for (const [x, y] of [[500, 80], [800, 300], [1100, 80]]) {
                const sx = Math.floor((x + 0.5) * image.w / w);
                const sy = Math.floor((y + 0.5) * image.h / h);
                const imageOffset = (sy * image.w + sx) * 4;
                const screenOffset = (y * w + x) * 4;
                assert.deepStrictEqual(Array.from(recorded.d.slice(screenOffset, screenOffset + 4)),
                    Array.from(image.data.slice(imageOffset, imageOffset + 4)), 'background pixels changed');
            }
        } else {
            const scale = Math.min(1, 150 / image.h);
            const width = Math.round(image.w * scale), height = Math.round(image.h * scale);
            for (const [x, y] of [[0, 0], [Math.floor(width / 2), Math.floor(height / 2)], [width - 1, height - 1]]) {
                const sx = Math.floor((x + 0.5) * image.w / width);
                const sy = Math.floor((y + 0.5) * image.h / height);
                const imageOffset = (sy * image.w + sx) * 4;
                const screenOffset = ((285 + y) * w + 1536 - width + x) * 4;
                assert.deepStrictEqual(Array.from(recorded.d.slice(screenOffset, screenOffset + 4)),
                    Array.from(image.data.slice(imageOffset, imageOffset + 4)), 'image pixels changed');
            }
        }
    }
    if (!artData || artData.layout !== 'full') {
        const cardPixel = (160 * w + 200) * 4;
        const backgroundPixel = (100 * w + 200) * 4;
        assert.notDeepStrictEqual(Array.from(recorded.d.slice(cardPixel, cardPixel + 3)),
            Array.from(recorded.d.slice(backgroundPixel, backgroundPixel + 3)), 'recorded card missing');
    }
    if (process.argv[3]) {
        callbacks.statusCarSpeed2({ speedVehicleCentreOfGravity: 3200 });
        battery.onSample({ value: 82, time: 10000 });
        battery.onError('');
        callbacks.VehicleCondition({ statusConditionVehicle: 10 });
        now = 12000;
        await render();
        const preview = new Canvas(w, h);
        play(lastCanvas.words(), preview);
        fs.writeFileSync(process.argv[3], preview.png());
    }
    console.log('Real canvas and recorder main screen layout: OK');
}).catch((error) => { console.error(error); process.exitCode = 1; });
