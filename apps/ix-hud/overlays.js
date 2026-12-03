'use strict';

const { displayedSpeed, speedUnitLabel, displayedIndicators, displayedBattery, targetSizes } = require('./logic');

function layerSize(target, size, hudSize) {
    const compact = target === 'hud' && hudSize === 'compact';
    const width = target === 'hud' ? (compact ? 208 : 260) : 320;
    const height = target === 'hud' ? (compact ? 77 : 96) : 128;
    const scale = Math.min(1, size.w / width, size.h / height);
    return { w: Math.floor(width * scale), h: Math.floor(height * scale) };
}

function OverlayController(options) {
    this.Client = options.Client;
    this.Canvas = options.Canvas;
    this.log = options.log;
    this.onStatus = options.onStatus || function () {};
    this.clock = options.clock;
    this.client = null;
    this.layers = {};
    this.targets = {};
    this.enabled = { hud: false, widget: false };
    this.failed = {};
    this.sample = null;
    this.indicators = null;
    this.battery = null;
    this.batteryEnabled = false;
    this.theme = 'minimal';
    this.hudStyle = 'i7';
    this.hudSize = 'standard';
    this.hudSpeed = true;
    this.speedUnit = 'kmh';
    this.lastText = null;
}

OverlayController.prototype.setEnabled = function (hud, widget) {
    if (!hud || !this.enabled.hud) delete this.failed.hud;
    if (!widget || !this.enabled.widget) delete this.failed.widget;
    this.enabled = { hud: !!hud, widget: !!widget };
    if (!hud && !widget) {
        this.stop();
        return;
    }
    if (!this.client) {
        const cr = this.client = new this.Client('sayka_ix_display');
        this.onStatus('Renderer baglantisi bekleniyor');
        cr.on('ready', () => {
            if (cr !== this.client) return;
            if (cr.backend !== 'id8') {
                this.log.warn('Gosterge: yalnizca iDrive 8 desteklenir; gorunum acilmadi.');
                this.onStatus('Renderer iDrive 8 degil; gorunum kapali');
                this.stop();
                return;
            }
            this.targets = targetSizes(cr.targets);
            this.onStatus('Renderer bagli; gorunum onayi bekleniyor');
            this.sync();
        });
        cr.on('disconnected', () => {
            if (cr !== this.client) return;
            Object.keys(this.layers).forEach((target) => cr.drop(this.layers[target]));
            this.layers = {};
            this.targets = {};
            this.failed = {};
            this.lastText = null;
            this.log.warn('Gosterge: cluster-render baglantisi kesildi.');
            this.onStatus('Renderer baglantisi kesildi; yeniden baglaniyor');
        });
        cr.on('refused', (op, ref, reason) => {
            if (cr !== this.client) return;
            this.log.warn('Gosterge reddedildi: ' + op + ' ' + ref + ' ' + reason);
            this.onStatus('Renderer istegi reddetti; logu kontrol edin');
            this.failLayer(ref);
        });
        cr.on('layer', (ref, state, reason) => {
            if (cr !== this.client) return;
            if (state === 'error') {
                this.log.warn('Gosterge katmani ' + ref + ': ' + (reason || state));
                this.onStatus('Gosterge katmani hatasi; logu kontrol edin');
                this.failLayer(ref);
            }
        });
        cr.on('target', (name, state, holder, reason, guideDisabled, disabled) => {
            if (cr !== this.client || !this.enabled[name]) return;
            if (disabled) this.log.warn('Gosterge hedefi kapali: ' + name + ' ' + (reason || ''));
            if (!disabled && name === 'widget' && state === 'parked')
                this.onStatus('Widget bekliyor; gerekirse kadran menusunden yeniden secin');
            else this.onStatus('Hedef ' + name + ': ' + (disabled ? 'kapali' : state));
        });
        cr.connect();
    } else if (this.client.ready) this.sync();
};

OverlayController.prototype.setSpeed = function (value, now) {
    this.sample = value === null ? null : { value: value, time: now };
};

OverlayController.prototype.setIndicators = function (value, now) {
    this.indicators = value === null ? null : { value: value, time: now };
};

OverlayController.prototype.setBattery = function (sample) {
    this.battery = sample;
};

OverlayController.prototype.setBatteryEnabled = function (enabled) {
    this.batteryEnabled = !!enabled;
};

OverlayController.prototype.setTheme = function (theme) {
    const selected = theme === 'sport' || theme === 'id9' ? theme : 'minimal';
    if (this.theme !== selected) {
        this.theme = selected;
        this.lastText = null;
        this.render();
    }
};

OverlayController.prototype.setHudStyle = function (style) {
    const selected = style === 'classic' || style === 'modern' || style === 'ix' ? style : 'i7';
    if (this.hudStyle === selected) return;
    this.hudStyle = selected;
    this.lastText = null;
};

OverlayController.prototype.setHudSize = function (size) {
    const selected = size === 'compact' ? 'compact' : 'standard';
    if (this.hudSize === selected) return;
    this.hudSize = selected;
    if (this.client && this.layers.hud) {
        this.client.drop(this.layers.hud);
        delete this.layers.hud;
    }
    this.lastText = null;
};

OverlayController.prototype.setHudSpeed = function (enabled) {
    if (this.hudSpeed === !!enabled) return;
    this.hudSpeed = !!enabled;
    this.lastText = null;
};

OverlayController.prototype.setSpeedUnit = function (unit) {
    const selected = unit === 'mph' ? 'mph' : 'kmh';
    if (this.speedUnit === selected) return;
    this.speedUnit = selected;
    this.lastText = null;
    this.render();
};

OverlayController.prototype.sync = function () {
    const cr = this.client;
    if (!cr || !cr.ready) return;
    ['hud', 'widget'].forEach((target) => {
        if ((!this.enabled[target] || !this.targets[target]) && this.layers[target]) {
            cr.drop(this.layers[target]);
            delete this.layers[target];
        }
        if (!this.enabled[target] || this.layers[target] || this.failed[target]) return;
        const size = this.targets[target];
        if (!size) {
            this.log.warn('Gosterge hedefi bulunamadi: ' + target);
            this.onStatus('Gosterge hedefi bulunamadi: ' + target);
            return;
        }
        const { w, h } = layerSize(target, size, this.hudSize);
        const x = Math.round((size.w - w) / 2);
        const y = target === 'hud' ? Math.round((size.h - h) / 2) : Math.round((size.h - h) / 2);
        const ref = cr.image({ target: target, klass: 'overlay', x: x, y: y, w: w, h: h,
            iw: w, ih: h, fps: 2, contend: 0, yield: 1 });
        if (!ref) {
            this.log.warn('Gosterge katmani olusturulamadi: ' + target);
            this.onStatus('Gosterge katmani olusturulamadi: ' + target);
            this.failed[target] = true;
            return;
        }
        this.layers[target] = ref;
    });
    this.lastText = null;
    this.render();
};

OverlayController.prototype.failLayer = function (ref) {
    const target = Object.keys(this.layers).find((name) => this.layers[name] === ref);
    if (!target || !this.client) return;
    this.client.drop(ref);
    delete this.layers[target];
    this.failed[target] = true;
    this.lastText = null;
};

OverlayController.prototype.render = function () {
    const cr = this.client;
    if (!cr || !cr.ready) return;
    const now = this.clock();
    const text = displayedSpeed(this.sample, now, this.speedUnit);
    const unitLabel = speedUnitLabel(this.speedUnit);
    const indicators = displayedIndicators(this.indicators, now);
    const battery = this.batteryEnabled ? displayedBattery(this.battery, now) : null;
    const key = text + ':' + unitLabel + ':' + indicators + ':' + this.theme + ':' + this.hudStyle + ':' +
        this.hudSpeed + ':' + battery;
    if (key === this.lastText) return;
    this.lastText = key;
    Object.keys(this.layers).forEach((target) => {
        const size = this.targets[target];
        const { w, h } = layerSize(target, size, this.hudSize);
        const canvas = new this.Canvas(w, h);
        canvas.clear([0, 0, 0, 0]);
        if (target === 'hud' && this.hudStyle === 'i7') {
            const sx = w / 260, sy = h / 96;
            if (battery !== null)
                canvas.text('HV ' + battery + '%', w / 2, 20 * sy, 13 * sy, '#ffffff', { literal: true, align: 'center' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', w - 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true, align: 'right' });
            if (this.hudSpeed) {
                canvas.polyline([[32 * sx, 33 * sy], [228 * sx, 33 * sy]], 1 * sy, '#a4b8c5');
                canvas.text(text, 130 * sx, 78 * sy, 48 * sy, '#ffffff',
                    { literal: true, font: 'num', align: 'right' });
                canvas.text(unitLabel, 140 * sx, 78 * sy, 13 * sy, '#ffffff', { literal: true });
            }
        } else if (target === 'hud' && this.hudStyle === 'ix') {
            const sx = w / 260, sy = h / 96;
            if (battery !== null)
                canvas.text('HV ' + battery + '%', w / 2, 20 * sy, 13 * sy, '#ffffff', { literal: true, align: 'center' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', w - 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true, align: 'right' });
            if (this.hudSpeed) {
                canvas.polyline([[26 * sx, 34 * sy], [14 * sx, 34 * sy], [8 * sx, 46 * sy],
                    [14 * sx, 82 * sy], [26 * sx, 82 * sy]], 1 * sy, '#85c5ed');
                canvas.polyline([[234 * sx, 34 * sy], [246 * sx, 34 * sy], [252 * sx, 46 * sy],
                    [246 * sx, 82 * sy], [234 * sx, 82 * sy]], 1 * sy, '#85c5ed');
                canvas.text(text, 130 * sx, 78 * sy, 48 * sy, '#ffffff',
                    { literal: true, font: 'num', align: 'right' });
                canvas.text(unitLabel, 140 * sx, 78 * sy, 13 * sy, '#ffffff', { literal: true });
            }
        } else if (target === 'hud' && this.hudStyle === 'modern') {
            const sx = w / 260, sy = h / 96;
            if (battery !== null)
                canvas.text('HV ' + battery + '%', w / 2, 20 * sy, 13 * sy, '#ffffff', { literal: true, align: 'center' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', w - 18 * sx, 22 * sy, 20 * sy, '#53e084', { literal: true, align: 'right' });
            if (this.hudSpeed) {
                canvas.polyline([[26 * sx, 30 * sy], [234 * sx, 30 * sy]], 1 * sy, '#a4b8c5');
                canvas.text('HIZ', 15 * sx, 55 * sy, 13 * sy, '#ffffff', { literal: true });
                canvas.text(text, w / 2, 82 * sy, 50 * sy, '#ffffff',
                    { literal: true, font: 'num', align: 'center' });
                canvas.text(unitLabel, w - 15 * sx, 82 * sy, 14 * sy, '#ffffff', { literal: true, align: 'right' });
            }
        } else if (target === 'widget' && this.theme === 'id9') {
            const sx = w / 320, sy = h / 128;
            canvas.card(4 * sx, 8 * sy, 312 * sx, 116 * sy, 14 * sy,
                [[0, [8, 14, 23, 190]], [1, [4, 8, 15, 190]]]);
            canvas.card(4 * sx, 4 * sy, 312 * sx, 116 * sy, 14 * sy,
                [[0, [74, 100, 124, 230]], [1, [30, 45, 62, 230]]]);
            canvas.card(6 * sx, 6 * sy, 308 * sx, 112 * sy, 12 * sy,
                [[0, [43, 64, 84, 245]], [1, [19, 32, 47, 245]]]);
            canvas.fillRect(22 * sx, 7 * sy, 276 * sx, 1 * sy, '#7696ae');
            canvas.text('HIZ', 22 * sx, 28 * sy, 14 * sy, '#c2d0e0', { literal: true });
            if (battery !== null)
                canvas.text('HV ' + battery + '%', 298 * sx, 28 * sy, 13 * sy, '#ffffff', { literal: true, align: 'right' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', 94 * sx, 28 * sy, 20 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', 130 * sx, 28 * sy, 20 * sy, '#53e084', { literal: true });
            canvas.text(text, 160 * sx, 91 * sy, 52 * sy, '#ffffff',
                { literal: true, font: 'num', align: 'right' });
            canvas.text(unitLabel, 171 * sx, 91 * sy, 14 * sy, '#ffffff', { literal: true });
            canvas.polyline([[22 * sx, 110 * sy], [298 * sx, 110 * sy]], 2 * sy, '#72bdf2');
        } else if (target === 'widget' && this.theme === 'sport') {
            const sx = w / 320, sy = h / 128;
            canvas.polyline([[66 * sx, 16 * sy], [36 * sx, 16 * sy], [12 * sx, 64 * sy],
                [36 * sx, 112 * sy], [66 * sx, 112 * sy]], 3 * sx, '#368bd1');
            canvas.polyline([[254 * sx, 16 * sy], [284 * sx, 16 * sy], [308 * sx, 64 * sy],
                [284 * sx, 112 * sy], [254 * sx, 112 * sy]], 3 * sx, '#dd394f');
            canvas.text('HIZ', w / 2, 31 * sy, 16 * sy, '#ffffff', { literal: true, align: 'center' });
            canvas.text(text, w / 2, 88 * sy, 50 * sy, '#ffffff',
                { literal: true, font: 'num', align: 'center' });
            canvas.text(unitLabel, w / 2, 110 * sy, 15 * sy, '#ffffff', { literal: true, align: 'center' });
            if (battery !== null)
                canvas.text('BAT ' + battery + '%', w / 2, 14 * sy, 13 * sy, '#ffffff', { literal: true, align: 'center' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', 60 * sx, 35 * sy, 20 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', 245 * sx, 35 * sy, 20 * sy, '#53e084', { literal: true });
        } else {
            const sx = w / (target === 'hud' ? 260 : 320), sy = h / (target === 'hud' ? 96 : 128);
            if (target !== 'hud' || this.hudSpeed) {
                canvas.text('HIZ', 14 * sx, 24 * sy, 16 * sy, '#ffffff', { literal: true });
                canvas.text(text, 14 * sx, h - 15 * sy, (target === 'hud' ? 45 : 64) * sy, '#ffffff', { literal: true, font: 'num' });
                canvas.text(unitLabel, w - 12 * sx, h - 16 * sy, 16 * sy, '#ffffff', { literal: true, align: 'right' });
            }
            if (battery !== null)
                canvas.text('BAT ' + battery + '%', w / 2, 24 * sy, 13 * sy, '#ffffff', { literal: true, align: 'center' });
            if (indicators === 'left' || indicators === 'both')
                canvas.text('<', w - 76 * sx, 26 * sy, 22 * sy, '#53e084', { literal: true });
            if (indicators === 'right' || indicators === 'both')
                canvas.text('>', w - 35 * sx, 26 * sy, 22 * sy, '#53e084', { literal: true });
        }
        const pixels = Buffer.from(canvas.d.buffer, canvas.d.byteOffset, canvas.d.byteLength);
        if (!cr.pixels(this.layers[target], null, pixels)) {
            this.log.warn('Gosterge resmi gonderilemedi: ' + target);
            this.onStatus('Gosterge resmi gonderilemedi: ' + target);
            this.failLayer(this.layers[target]);
        }
    });
};

OverlayController.prototype.stop = function () {
    if (this.client) {
        Object.keys(this.layers).forEach((target) => this.client.drop(this.layers[target]));
        this.client.close();
    }
    this.client = null;
    this.layers = {};
    this.targets = {};
    this.failed = {};
    this.lastText = null;
};

module.exports = OverlayController;
