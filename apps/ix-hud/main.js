'use strict';

const mgu = require('./kit/mgu');
const { Canvas } = require('./kit/canvas');
const { setImage } = require('./kit/record');
const Car = require('./kit/car');
const { ReadOnlyDiag } = require('./kit/readonly-diag');
const { Battery } = require('./battery');
const { decodeSpeed, displayedSpeed, decodeIndicators, displayedBattery, driveReady } = require('./logic');
const OverlayController = require('./overlays');
const carArt = require('./car-art');
const zlib = require('zlib');

const ART_ID = 0x49584341;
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
        const x = 1536 - art.width;
        c.card(x - 4, 285, art.width + 8, art.height + 8, 8,
            [[0, '#0a101a'], [1, '#050910']]);
        c.card(x - 3, 282, art.width + 6, art.height + 6, 6,
            [[0, '#536b83'], [1, '#243247']]);
        drawPicture(c, x, 285, art.width, art.height);
        c.text('GONDERILEN GORSEL / DEKORATIF', 1536, 510, 16, '#c2d0e0',
            { literal: true, align: 'right' });
        return;
    }
    const side = [[1015, 368], [1043, 351], [1081, 343], [1112, 316], [1138, 303],
        [1200, 303], [1231, 334], [1252, 363], [1247, 418], [1218, 431],
        [1061, 426], [1010, 410], [1015, 368]];
    const front = [[1231, 351], [1351, 342], [1431, 351], [1467, 366],
        [1475, 394], [1469, 419], [1442, 432], [1244, 437], [1218, 421], [1231, 351]];
    c.fill(side, '#6d263b');
    c.fill(front, '#873047');
    c.fill([[1020, 394], [1247, 394], [1247, 418], [1218, 431],
        [1061, 426], [1010, 410]], '#421925');
    c.fill([[1241, 401], [1473, 399], [1469, 419], [1442, 432],
        [1244, 437], [1218, 421]], '#491927');
    c.fill([[1086, 342], [1118, 317], [1142, 311], [1167, 311],
        [1188, 340], [1169, 347]], '#1a2735');
    c.fill([[1177, 311], [1201, 311], [1229, 337], [1215, 347], [1196, 340]], '#1a2735');
    c.fill([[1210, 308], [1300, 308], [1351, 339], [1234, 342]], '#1a2735');
    c.fill([[1218, 344], [1354, 341], [1431, 351], [1445, 360],
        [1271, 369], [1231, 351]], '#a13c53');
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
    c.text('iX ESINTILI / DEKORATIF', 1472, 482, 16, '#c2d0e0', { literal: true, align: 'right' });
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

mgu.run({
    async start(ctx) {
        const { ui, settings, log } = ctx;
        let overlay = null;
        let sample = null;
        let indicatorSample = null;
        let batterySample = null;
        let conditionSample = null;
        let readySince = null;
        let batteryError = '';
        let status = 'HUD ve on gosterge kapali';
        const battery = new Battery({ signals: ctx.signals, log: log, clock: monotonicMs,
            conditionOf: Car.conditionOf, Link: ReadOnlyDiag,
            onSample: (value) => {
                batterySample = value;
                if (overlay) overlay.setBattery(value);
            },
            onError: (message) => { batteryError = message; } });

        function configureBattery() {
            const client = overlay && overlay.client;
            battery.setEnabled(settings.get('battery') === true && !!client && client.ready &&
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
            const c = ctx.canvas(1600, 520).clear('#0b111c');
            const now = monotonicMs();
            const light = driveReady(conditionSample, now) && readySince !== null ?
                Math.min(1, Math.max(0, (now - readySince) / 2000)) : 0;
            if (art && art.full) {
                drawPicture(c, 0, 0, 1600, 520);
                drawFullHeadlights(c, light);
                c.text('iX40 HUD', 40, 62, 42, '#edf8ff', { literal: true });
                c.text('KISISEL GORUNUM', 42, 91, 18, '#d7afbb', { literal: true });
                c.text('DEKORATIF GORSEL', 800, 25, 16, '#c2d0e0', { literal: true, align: 'center' });
                c.text('iDRIVE 8  /  UYGULAMA', 1558, 63, 20, '#b9d6e8', { literal: true, align: 'right' });
                c.text(displayedSpeed(sample, monotonicMs()), 220, 230, 88, '#ffffff',
                    { literal: true, font: 'num', align: 'center' });
                c.text('km/h', 220, 277, 26, '#e3b2bf', { literal: true, align: 'center' });
                const batteryEnabled = settings.get('battery') === true;
                const batteryValue = batteryEnabled ? displayedBattery(batterySample, monotonicMs()) : null;
                c.text((batteryValue === null ? '--' : batteryValue) + ' %', 1366, 230, 68, '#ffffff',
                    { literal: true, align: 'center' });
                c.text(batteryEnabled ? 'HV BATARYA' : 'HV BATARYA KAPALI', 1366, 277, 20, '#e3b2bf',
                    { literal: true, align: 'center' });
                c.fillRect(0, 426, 1600, 94, '#0b111c');
                c.text(status, 40, 449, 19, '#ffffff', { literal: true });
                if (batteryEnabled && batteryError)
                    c.text(batteryError, 40, 470, 19, '#ffffff', { literal: true });
                c.text('Deneysel: yalnizca park halinde test edin.', 40, 490, 19, '#ffffff', { literal: true });
                c.text('BMW gostergeleri ve uyarilari esas alin.', 40, 511, 19, '#ffffff', { literal: true });
                await ui.image('MAIN_GFX', c);
                return;
            }
            c.gradientRect(0, 0, 1600, 520, [[0, '#1a293b'], [0.5, '#0d1726'], [1, '#080e18']]);
            c.text('iX40 HUD', 40, 62, 42, '#ffffff', { literal: true });
            c.text('KISISEL GORUNUM', 42, 91, 20, '#c2d0e0', { literal: true });
            c.text('iDRIVE 8  /  UYGULAMA', 1558, 63, 20, '#c2d0e0', { literal: true, align: 'right' });
            drawCard(c, 32, 112, 1536, 168);
            c.fillRect(519, 138, 1, 116, '#536b83');
            c.fillRect(999, 138, 1, 116, '#536b83');
            c.text('HIZ', 56, 149, 22, '#c2d0e0', { literal: true });
            c.text(displayedSpeed(sample, monotonicMs()), 56, 235, 72, '#ffffff',
                { literal: true, font: 'num' });
            c.text('km/h', 246, 235, 26, '#c2d0e0', { literal: true });
            c.text('HV BATARYA', 552, 149, 22, '#c2d0e0', { literal: true });
            const batteryEnabled = settings.get('battery') === true;
            const batteryValue = batteryEnabled ? displayedBattery(batterySample, monotonicMs()) : null;
            c.text(batteryEnabled ? batteryValue + ' %' : 'Kapali', 552, 218, 48, '#ffffff', { literal: true });
            if (batteryValue !== null && batteryValue !== '--') {
                c.fillRect(552, 246, 416, 5, '#3c5269');
                c.fillRect(552, 246, Math.round(416 * Number(batteryValue) / 100), 5, '#85c5ed');
            } else {
                c.text(batteryEnabled ? 'VERI BEKLENIYOR' : 'ISTEGE BAGLI', 552, 254, 17, '#c2d0e0', { literal: true });
            }
            c.text('GORUNUM AYARLARI', 1032, 149, 22, '#c2d0e0', { literal: true });
            c.text('HUD', 1032, 194, 25, '#ffffff', { literal: true });
            c.text(settings.get('hud') === true ? 'Acik' : 'Kapali', 1540, 194, 25, '#ffffff', { literal: true, align: 'right' });
            c.text('On gosterge', 1032, 235, 25, '#ffffff', { literal: true });
            c.text(settings.get('cluster') === true ? 'Acik' : 'Kapali', 1540, 235, 25, '#ffffff', { literal: true, align: 'right' });
            c.text(status, 40, 322, 23, '#ffffff', { literal: true });
            if (settings.get('battery') === true && batteryError)
                c.text(batteryError, 40, 355, 22, '#ffffff', { literal: true });
            c.text('Deneysel: yalnizca park halinde test edin.', 40, 405, 24, '#ffffff', { literal: true });
            c.text('BMW gostergeleri ve uyarilari esas alin.', 40, 440, 24, '#ffffff', { literal: true });
            c.text('Ayarlar: HUD, on gosterge ve tema.', 40, 480, 24, '#c2d0e0', { literal: true });
            drawIllustration(c, light);
            await ui.image('MAIN_GFX', c);
        }
        ctx.loop('MAIN', 2, render);
        await render();
    }
});
