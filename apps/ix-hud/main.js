'use strict';

const mgu = require('./kit/mgu');
const { Canvas } = require('./kit/canvas');
const Car = require('./kit/car');
const { ReadOnlyDiag } = require('./kit/readonly-diag');
const { Battery } = require('./battery');
const { decodeSpeed, displayedSpeed, decodeIndicators, displayedBattery } = require('./logic');
const OverlayController = require('./overlays');

function monotonicMs() {
    const t = process.hrtime();
    return t[0] * 1000 + t[1] / 1000000;
}

mgu.run({
    async start(ctx) {
        const { ui, settings, log } = ctx;
        let overlay = null;
        let sample = null;
        let indicatorSample = null;
        let batterySample = null;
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

        settings.onChange(configure);
        configure();
        const timer = setInterval(() => {
            configureBattery();
            battery.tick();
            if (overlay) overlay.render();
        }, 500);
        process.on('exit', () => { clearInterval(timer); battery.setEnabled(false); if (overlay) overlay.stop(); });

        async function render() {
            const c = ctx.canvas(1600, 520).clear('#10151d');
            c.text('iX40 HUD', 48, 86, 45, '#ffffff', { literal: true });
            c.text('HIZ: ' + displayedSpeed(sample, monotonicMs()) + ' km/h', 48, 185, 52, '#ffffff', { literal: true });
            if (settings.get('battery') === true)
                c.text('HV BATARYA: ' + displayedBattery(batterySample, monotonicMs()) + ' %', 600, 185, 36, '#ffffff', { literal: true });
            if (settings.get('battery') === true && batteryError)
                c.text(batteryError, 600, 225, 22, '#ffffff', { literal: true });
            c.text(status, 48, 265, 26, '#ffffff', { literal: true });
            c.text('Deneysel: yalnizca park halinde test edin.', 48, 340, 26, '#ffffff', { literal: true });
            c.text('BMW gostergeleri ve uyarilari esas alin.', 48, 390, 26, '#ffffff', { literal: true });
            c.text('Ayarlar: HUD boyutu, on gosterge ve tema.', 48, 440, 26, '#ffffff', { literal: true });
            await ui.image('MAIN_GFX', c);
        }
        ctx.loop('MAIN', 2, render);
        await render();
    }
});
