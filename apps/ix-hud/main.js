'use strict';

const mgu = require('./kit/mgu');
const { Canvas } = require('./kit/canvas');
const { setImage } = require('./kit/record');
const Car = require('./kit/car');
const { ReadOnlyDiag } = require('./kit/readonly-diag');
const { Battery } = require('./battery');
const { decodeSpeed, displayedSpeed, speedUnitLabel, decodeIndicators, displayedBattery, driveReady,
    decodeOutsideTemperature, pressureUnit, decodePressure, displayedSensor, displayedPressure,
    decodeGearStage, decodePowertrainStage, reconciledGear, batteryBar } = require('./logic');
const OverlayController = require('./overlays');
const carArt = require('./car-art');
const zlib = require('zlib');

const ART_ID = 0x49584341;
const IX_PAINT = {
    side: '#732838',
    front: '#8a3144',
    lowerSide: '#421720',
    lowerFront: '#4a1922',
    upperHighlight: '#a43d50'
};
let art = null;
if (carArt) {
    const full = carArt.layout === 'full';
    if (carArt.layout !== undefined && !full) throw new Error('Arac gorseli yerlesimi gecersiz');
    if (!Number.isInteger(carArt.width) || !Number.isInteger(carArt.height) ||
        carArt.width < 1 || carArt.width > (full ? 800 : 376) ||
        carArt.height < 1 || carArt.height > (full ? 260 : 205))
        throw new Error('Arac gorseli gecersiz');
    const pixels = zlib.inflateSync(Buffer.from(carArt.data, 'base64'));
    if (pixels.length !== carArt.width * carArt.height * 4) throw new Error('Arac gorseli gecersiz');
    art = { width: carArt.width, height: carArt.height, pixels: pixels, full: full };
    setImage(ART_ID, art.width, art.height, pixels);
    process.env.MGU_RENDERER = 'software';
}

function drawPicture(c, x, y, w, h) {
    if (typeof c.image === 'function')
        c.image(ART_ID, x, y, w, h);
    else
        c.drawImage(art.pixels, art.width, art.height, x, y, w, h);
}

function monotonicMs() {
    const t = process.hrtime();
    return t[0] * 1000 + t[1] / 1000000;
}

function drawCard(c, x, y, w, h) {
    c.card(x, y + 7, w, h, 18, [[0, '#0a101a'], [1, '#050910']]);
    c.card(x, y, w, h, 18, [[0, '#536b83'], [1, '#243247']]);
    c.card(x + 2, y + 2, w - 4, h - 4, 16,
        [[0, '#30475e'], [0.45, '#203247'], [1, '#172638']]);
    c.fillRect(x + 22, y + 3, w - 44, 2, '#7696ae');
}

function drawIllustration(c, light) {
    if (art) {
        const scale = Math.min(1, 150 / art.height);
        const width = Math.round(art.width * scale), height = Math.round(art.height * scale);
        const x = 1536 - width;
        c.card(x - 4, 285, width + 8, height + 8, 8,
            [[0, '#0a101a'], [1, '#050910']]);
        c.card(x - 3, 282, width + 6, height + 6, 6,
            [[0, '#536b83'], [1, '#243247']]);
        drawPicture(c, x, 285, width, height);
        c.text('GONDERILEN GORSEL / DEKORATIF', 1536, 510, 16, '#c2d0e0',
            { literal: true, align: 'right' });
        return;
    }
    const side = [[1015, 368], [1043, 351], [1081, 343], [1112, 316], [1138, 303],
        [1200, 303], [1231, 334], [1252, 363], [1247, 418], [1218, 431],
        [1061, 426], [1010, 410], [1015, 368]];
    const front = [[1231, 351], [1351, 342], [1431, 351], [1467, 366],
        [1475, 394], [1469, 419], [1442, 432], [1244, 437], [1218, 421], [1231, 351]];
    c.fill(side, IX_PAINT.side);
    c.fill(front, IX_PAINT.front);
    c.fill([[1020, 394], [1247, 394], [1247, 418], [1218, 431],
        [1061, 426], [1010, 410]], IX_PAINT.lowerSide);
    c.fill([[1241, 401], [1473, 399], [1469, 419], [1442, 432],
        [1244, 437], [1218, 421]], IX_PAINT.lowerFront);
    c.fill([[1086, 342], [1118, 317], [1142, 311], [1167, 311],
        [1188, 340], [1169, 347]], '#1a2735');
    c.fill([[1177, 311], [1201, 311], [1229, 337], [1215, 347], [1196, 340]], '#1a2735');
    c.fill([[1210, 308], [1300, 308], [1351, 339], [1234, 342]], '#1a2735');
    c.fill([[1218, 344], [1354, 341], [1431, 351], [1445, 360],
        [1271, 369], [1231, 351]], IX_PAINT.upperHighlight);
    c.polyline(side, 2, '#cc96a3');
    c.polyline(front, 2, '#d3a0ac');
    c.polyline([[1086, 342], [1118, 317], [1142, 311], [1201, 311],
        [1229, 337], [1215, 347]], 2, '#a58696');
    c.polyline([[1210, 308], [1300, 308], [1351, 339], [1234, 342]], 2, '#a58696');
    c.polyline([[1044, 362], [1083, 357], [1122, 357]], 2, '#d7aeb7');
    c.polyline([[1130, 352], [1139, 409]], 1, '#bd8190');
    c.polyline([[1101, 360], [1114, 360]], 2, '#e6bec7');
    c.fill([[1276, 370], [1320, 367], [1335, 372], [1333, 413],
        [1325, 422], [1283, 422], [1275, 412]], '#161b25');
    c.fill([[1342, 372], [1355, 367], [1399, 369], [1406, 411],
        [1398, 420], [1354, 422], [1345, 414]], '#161b25');
    c.polyline([[1276, 370], [1320, 367], [1335, 372], [1333, 413],
        [1325, 422], [1283, 422], [1275, 412], [1276, 370]], 3, '#c6b8bf');
    c.polyline([[1342, 372], [1355, 367], [1399, 369], [1406, 411],
        [1398, 420], [1354, 422], [1345, 414], [1342, 372]], 3, '#c6b8bf');
    const color = [109 + 125 * light, 137 + 106 * light, 157 + 90 * light, 255];
    c.polyline([[1240, 364], [1274, 366], [1285, 373]], 4, color);
    c.polyline([[1405, 365], [1438, 365], [1456, 373]], 4, color);
    c.polyline([[1268, 428], [1422, 425]], 3, '#aa7080');
    [{ x: 1062, y: 405, r: 23 }, { x: 1193, y: 416, r: 32 }].forEach(({ x, y, r }) => {
        c.arc(x, y, 0, r + 4, 0, 360, '#281922');
        c.arc(x, y, 0, r, 0, 360, '#091420');
        c.arc(x, y, r * 0.67, r * 0.78, 0, 360, '#a4bfce');
        for (let i = 0; i < 5; i++) {
            const angle = i * Math.PI * 2 / 5;
            c.polyline([[x, y], [x + r * 0.67 * Math.cos(angle), y + r * 0.67 * Math.sin(angle)]], 3, '#89a9bb');
        }
        c.arc(x, y, 0, 5, 0, 360, '#b7ceda');
    });
    c.text('iX ESINTILI / DEKORATIF', 1472, 510, 16, '#c2d0e0', { literal: true, align: 'right' });
}

function drawFullHeadlights(c, light) {
    const lamps = [
        [[582, 197], [625, 204], [682, 208]],
        [[918, 208], [975, 204], [1018, 197]]
    ];
    lamps.forEach((points) => {
        c.polyline(points, 12, '#07101fee');
        if (light > 0) {
            c.polyline(points, 18, [92, 181, 255, Math.round(45 * light)]);
            c.polyline(points, 5, [210, 243, 255, Math.round(255 * light)]);
        }
    });
}

function drawMapPlaceholder(c, x, y, w, h) {
    c.card(x, y, w, h, 48, [[0, '#536d82'], [1, '#263a4d']]);
    c.card(x + 2, y + 2, w - 4, h - 4, 46, [[0, '#253b50'], [1, '#101e2c']]);
    c.text('HARITA', x + w / 2, y + 48, 20, '#c2d0e0', { literal: true, align: 'center' });
    c.text('HARITA BAGLI DEGIL', x + w / 2, y + 95, 23, '#ffffff', { literal: true, align: 'center' });
}

function drawBrand(c) {
    c.text('iX', 40, 62, 43, '#a3dfff', { literal: true });
    c.text('SPORT', 80, 62, 43, '#ff8491', { literal: true });
    c.fillRect(40, 69, 40, 3, '#4bb7ed');
    c.fillRect(80, 69, 122, 3, '#eb6478');
}

function drawSpeedLines(c, speed, full) {
    if (speed === '--') return;
    const count = Math.min(10, Math.ceil(Number(speed) / 15));
    const color = Number(speed) > 140 ? '#ff6876' : '#62c7ff';
    const point = (t) => {
        if (!full) return [48, 272 - 160 * t];
        if (t <= 0.7) return [146 - 107 * t / 0.7, 355 - 195 * t / 0.7];
        return [39 + 34 * (t - 0.7) / 0.3, 160 - 62 * (t - 0.7) / 0.3];
    };
    for (let i = 0; i < count; i++) {
        c.polyline([point(i / 10), point((i === 9 ? 10 : i + 0.35) / 10)], 9, color);
    }
}

function drawBattery(c, x, y, enabled, value, animated) {
    c.text('HV BATARYA', x, y, 20, '#c2d0e0', { literal: true });
    const status = !enabled ? 'KAPALI' : value === '--' ? 'VERI YOK' : value + ' %';
    c.text(status, x + 460, y, 26, '#ffffff', { literal: true, align: 'right' });
    c.roundRect(x, y + 9, 460, 16, 8, '#536f85');
    c.roundRect(x + 2, y + 11, 456, 12, 6, '#142738');
    if (animated !== null) {
        const width = Math.round(450 * animated / 100);
        if (width > 0) c.fillRect(x + 5, y + 13, width, 8, '#85c5ed');
    }
}

function drawTyre(c, x, y, label, value) {
    const cx = x + 14, cy = y - 8;
    c.arc(cx, cy, 0, 14, 0, 360, '#09121d');
    c.arc(cx, cy, 10, 13, 0, 360, '#617b8d');
    c.arc(cx, cy, 0, 9, 0, 360, '#1d3447');
    c.arc(cx, cy, 7, 9, 0, 360, '#8aa5b7');
    c.polyline([[cx - 6, cy], [cx + 6, cy]], 2, '#8aa5b7');
    c.polyline([[cx, cy - 6], [cx, cy + 6]], 2, '#8aa5b7');
    c.arc(cx, cy, 0, 2, 0, 360, '#d4e5ef');
    c.text(label, x + 38, y - 10, 15, '#c2d0e0', { literal: true });
    c.text(value + ' bar', x + 38, y + 13, 23, '#ffffff', { literal: true });
}

mgu.run({
    async start(ctx) {
        const { ui, settings, log } = ctx;
        let overlay = null;
        let sample = null;
        let indicatorSample = null;
        let batterySample = null;
        let conditionSample = null;
        let selectorSample = null;
        let powertrainSample = null;
        let outsideSample = null;
        let pressureUnits = null;
        let tyreSamples = {};
        let batteryAnimation = null;
        let speedAnimation = null;
        let readySince = null;
        let batteryError = '';
        let status = 'HUD ve on gosterge kapali';
        let lastFrameKey = null;
        let lastFrameTime = 0;
        let frameGeneration = 0;
        const invalidateFrame = () => { lastFrameKey = null; frameGeneration++; };
        ctx.onLayout(invalidateFrame);
        ui.onVisible((name, visible) => {
            if (name === 'MAIN' && visible) invalidateFrame();
        });
        const battery = new Battery({ signals: ctx.signals, log: log, clock: monotonicMs,
            conditionOf: Car.conditionOf, Link: ReadOnlyDiag,
            onSample: (value) => {
                batterySample = value;
                if (overlay) overlay.setBattery(value);
            },
            onError: (message) => { batteryError = message; },
            onReady: () => { batteryError = ''; } });

        function configureBattery() {
            const client = overlay && overlay.client;
            battery.setEnabled(settings.get('battery') === true && settings.get('bevConfirmed') === true &&
                !!client && client.ready &&
                client.backend === 'id8' && Object.keys(overlay.layers).length > 0);
        }

        function configure() {
            const hud = settings.get('hud') === true;
            const cluster = settings.get('cluster') === true;
            const showBattery = settings.get('battery') === true;
            if (!hud && !cluster) {
                battery.setEnabled(false);
                if (overlay) overlay.stop();
                status = 'HUD ve on gosterge kapali';
                return;
            }
            if (!overlay) {
                let Client;
                try {
                    Client = require('/var/opt/cluster-render/current/cluster_render_client.js').ClusterRender;
                } catch (e) {
                    status = 'Cluster renderer bulunamadi';
                    log.warn(status + ': ' + e.message);
                    return;
                }
                overlay = new OverlayController({ Client: Client, Canvas: Canvas, log: log, clock: monotonicMs,
                    onStatus: (value) => { status = value; } });
            }
            if (sample) overlay.setSpeed(sample.value, sample.time);
            if (indicatorSample) overlay.setIndicators(indicatorSample.value, indicatorSample.time);
            overlay.setBattery(batterySample);
            overlay.setBatteryEnabled(showBattery);
            overlay.setTheme(settings.get('theme'));
            overlay.setHudStyle(settings.get('hudStyle'));
            overlay.setHudSize(settings.get('hudSize'));
            overlay.setHudSpeed(settings.get('hudSpeed') !== false);
            overlay.setSpeedUnit(settings.get('speedUnit'));
            overlay.setEnabled(hud, cluster);
            configureBattery();
        }

        ctx.signals.watch('de.bmw.infotainment.vehicle.Vehicle2', '1', {
            statusCarSpeed2: (value) => {
                const speed = decodeSpeed(value), now = monotonicMs();
                sample = speed === null ? null : { value: speed, time: now };
                if (overlay) overlay.setSpeed(speed, now);
            }
        }, log, { pollMs: 1000 }).then((subscription) => {
            if (subscription.error) log.warn('Hiz sinyali: ' + subscription.error);
        }).catch((e) => log.warn('Hiz sinyali: ' + e.message));

        ctx.signals.watch('de.bmw.body.Light', '1', {
            StatusFunctionsIndicators: (value) => {
                const side = decodeIndicators(value), now = monotonicMs();
                indicatorSample = side === null ? null : { value: side, time: now };
                if (overlay) overlay.setIndicators(side, now);
            }
        }, log).then((subscription) => {
            if (subscription.error) log.warn('Sinyal oklari: ' + subscription.error);
        }).catch((e) => log.warn('Sinyal oklari: ' + e.message));

        ctx.signals.watch('de.bmw.infrastructure.VehicleInformation', '1', {
            statusGearboxDrive: (value) => {
                const stage = decodeGearStage(value);
                selectorSample = { value: stage, time: monotonicMs() };
            },
            DataPowerTrain2: (value) => {
                const stage = decodePowertrainStage(value);
                powertrainSample = { value: stage, time: monotonicMs() };
            }
        }, log).then((subscription) => {
            if (subscription.error) log.warn('Vites konumu: ' + subscription.error);
        }).catch((e) => log.warn('Vites konumu: ' + e.message));

        ctx.signals.watch('de.bmw.infrastructure.EnvironmentalInformation', '1', {
            ExteriorTemperature: (value) => {
                const temperature = decodeOutsideTemperature(value);
                outsideSample = temperature === null ? null : { value: temperature, time: monotonicMs() };
            }
        }, log).then((subscription) => {
            if (subscription.error) log.warn('Dis hava: ' + subscription.error);
        }).catch((e) => log.warn('Dis hava: ' + e.message));

        ctx.signals.watch('de.bmw.infotainment.vehicle.Vehicle', '1', {
            statusNewCurrentUnitsStatusExt: (value) => {
                const unit = pressureUnit(value);
                if (!pressureUnits || pressureUnits.value !== unit) tyreSamples = {};
                pressureUnits = unit ? { value: unit, time: monotonicMs() } : null;
            }
        }, log, { pollMs: 30000 }).then((subscription) => {
            if (subscription.error) log.warn('Lastik birimi: ' + subscription.error);
        }).catch((e) => log.warn('Lastik birimi: ' + e.message));

        ctx.signals.watch('de.bmw.infotainment.vehicle.TPMS', '1', {
            statusTyrePressure: (value) => {
                const now = monotonicMs();
                ['FLH', 'FRH', 'RLH', 'RRH'].forEach((wheel) => {
                    const unit = pressureUnits && pressureUnits.value;
                    const pressure = decodePressure(value && value['actualValuePressureTyre' + wheel], unit);
                    tyreSamples[wheel] = pressure === null ? null : { value: pressure, time: now, unit: unit };
                });
            }
        }, log, { pollMs: 10000 }).then((subscription) => {
            if (subscription.error) log.warn('Lastik basinci: ' + subscription.error);
        }).catch((e) => log.warn('Lastik basinci: ' + e.message));

        ctx.signals.watch('de.bmw.infrastructure.VehicleCondition', '1', {
            VehicleCondition: (value) => {
                const now = monotonicMs();
                const wasReady = driveReady(conditionSample, now);
                const condition = Car.conditionOf(value && value.statusConditionVehicle);
                conditionSample = { value: condition, time: now };
                if (!driveReady(conditionSample, now)) readySince = null;
                else if (!wasReady) readySince = now;
            }
        }, log, { pollMs: 30000 }).then((subscription) => {
            if (subscription.error) log.warn('Arac durumu: ' + subscription.error);
        }).catch((e) => log.warn('Arac durumu: ' + e.message));

        settings.onChange(configure);
        configure();
        const timer = setInterval(() => {
            configureBattery();
            battery.tick();
            if (overlay) overlay.render();
        }, 500);
        process.on('exit', () => { clearInterval(timer); battery.setEnabled(false); if (overlay) overlay.stop(); });

        async function render() {
            const now = monotonicMs();
            const outside = displayedSensor(outsideSample, now, 1);
            const tyres = ['FLH', 'FRH', 'RLH', 'RRH'].map((wheel) =>
                displayedPressure(tyreSamples[wheel], pressureUnits, now));
            const speedKmh = displayedSpeed(sample, now);
            const speedUnit = settings.get('speedUnit');
            const speedLabel = speedUnitLabel(speedUnit);
            const speed = displayedSpeed(sample, now, speedUnit);
            const gear = reconciledGear(selectorSample, powertrainSample, now);
            const speedColor = speedKmh !== '--' && Number(speedKmh) > 140 ? '#ff6876' : '#ffffff';
            if (speedKmh === '--') speedAnimation = null;
            else {
                if (!speedAnimation) speedAnimation = { from: 0, target: 0, start: now, value: 0 };
                speedAnimation = batteryBar(speedAnimation, Number(speedKmh) > 140 ? 100 : 0, now);
            }
            const speedEmphasis = speedAnimation ? speedAnimation.value / 100 : 0;
            const batteryEnabled = settings.get('battery') === true;
            const batteryValue = batteryEnabled ? displayedBattery(batterySample, now) : '--';
            batteryAnimation = batteryBar(batteryAnimation,
                batteryEnabled && batteryValue !== '--' ? Number(batteryValue) : null, now);
            const batteryFill = batteryAnimation ? batteryAnimation.value : null;
            const light = driveReady(conditionSample, now) && readySince !== null ?
                Math.min(1, Math.max(0, (now - readySince) / 2000)) : 0;
            const message = batteryEnabled && settings.get('bevConfirmed') !== true ?
                'Batarya icin tam elektrikli arac onayi gerekli' :
                batteryEnabled && batteryError ? batteryError : status;
            const key = JSON.stringify([speed, speedKmh, speedLabel, gear, outside, tyres, batteryEnabled,
                batteryValue, batteryFill, speedEmphasis, light, message]);
            if (key === lastFrameKey && now >= lastFrameTime && now - lastFrameTime < 1000) return;
            const generation = frameGeneration;
            const c = ctx.canvas(1600, 520).clear('#0b111c');
            if (art && art.full) {
                drawPicture(c, 0, 0, 1600, 520);
                drawFullHeadlights(c, light);
                if (speedKmh !== '--' && Number(speedKmh) >= 150) drawBrand(c);
                c.text('DEKORATIF GORSEL', 800, 25, 16, '#c2d0e0', { literal: true, align: 'center' });
                c.text(speed, 220, 239, Math.round(112 + 20 * speedEmphasis), speedColor,
                    { literal: true, font: 'num', align: 'center' });
                c.text(speedLabel, 220, 282, 26, '#e3b2bf', { literal: true, align: 'center' });
                drawSpeedLines(c, speedKmh, true);
                drawBattery(c, 40, 385, batteryEnabled, batteryValue, batteryFill);
                drawMapPlaceholder(c, 1128, 125, 412, 150);
                c.fillRect(0, 426, 1600, 94, '#0b111c');
                c.text('DIS HAVA  ' + outside + ' C', 40, 449, 24, '#ffffff', { literal: true });
                c.text(message, 40, 469, 19, '#ffffff', { literal: true });
                c.text('Deneysel: yalnizca park halinde test edin.', 40, 490, 19, '#ffffff', { literal: true });
                c.text('BMW gostergeleri ve uyarilari esas alin.', 40, 511, 19, '#ffffff', { literal: true });
                c.text(gear, 800, 495, 64, '#ffffff', { literal: true, font: 'bold', align: 'center' });
                drawTyre(c, 1090, 449, 'ON SOL', tyres[0]);
                drawTyre(c, 1340, 449, 'ON SAG', tyres[1]);
                drawTyre(c, 1090, 492, 'ARKA SOL', tyres[2]);
                drawTyre(c, 1340, 492, 'ARKA SAG', tyres[3]);
                await ui.image('MAIN_GFX', c);
                if (generation === frameGeneration) {
                    lastFrameKey = key;
                    lastFrameTime = now;
                }
                return;
            }
            c.gradientRect(0, 0, 1600, 520, [[0, '#1a293b'], [0.5, '#0d1726'], [1, '#080e18']]);
            if (speedKmh !== '--' && Number(speedKmh) >= 150) drawBrand(c);
            drawCard(c, 32, 112, 1536, 168);
            c.fillRect(519, 138, 1, 116, '#536b83');
            c.fillRect(999, 138, 1, 116, '#536b83');
            c.text('HIZ', 56, 140, 20, '#c2d0e0', { literal: true });
            c.text(speed, 56, 240, Math.round(92 + 16 * speedEmphasis), speedColor,
                { literal: true, font: 'num' });
            c.text(speedLabel, 300, 240, 26, '#c2d0e0', { literal: true });
            drawSpeedLines(c, speedKmh, false);
            drawMapPlaceholder(c, 532, 120, 454, 148);
            c.text('LASTIK BASINCI', 1032, 149, 22, '#c2d0e0', { literal: true });
            drawTyre(c, 1032, 199, 'ON SOL', tyres[0]);
            drawTyre(c, 1285, 199, 'ON SAG', tyres[1]);
            drawTyre(c, 1032, 247, 'ARKA SOL', tyres[2]);
            drawTyre(c, 1285, 247, 'ARKA SAG', tyres[3]);
            c.text(message, 40, 322, 23, '#ffffff', { literal: true });
            drawBattery(c, 40, 355, batteryEnabled, batteryValue, batteryFill);
            c.text('Deneysel: yalnizca park halinde test edin.', 40, 405, 24, '#ffffff', { literal: true });
            c.text('BMW gostergeleri ve uyarilari esas alin.', 40, 440, 24, '#ffffff', { literal: true });
            c.text('DIS HAVA  ' + outside + ' C', 40, 480, 24, '#c2d0e0', { literal: true });
            drawIllustration(c, light);
            c.text(gear, art ? 1536 - Math.round(art.width * Math.min(1, 150 / art.height)) / 2 : 1240,
                490, 64, '#ffffff', { literal: true, font: 'bold', align: 'center' });
            await ui.image('MAIN_GFX', c);
            if (generation === frameGeneration) {
                lastFrameKey = key;
                lastFrameTime = now;
            }
        }
        ctx.loop('MAIN', 8, render);
        await render();
    }
});
