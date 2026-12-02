'use strict';

const POLL_MS = 10000;
const MAX_REPLY_MS = 5000;
const MAX_CONDITION_AGE_MS = 60000;
const SILENT_RETRY_MS = 300000;

function activeCondition(condition) {
    return condition === 5 || condition === 7 || condition === 8 ||
        condition === 10 || condition === 12;
}

function decodeReply(reply) {
    if (!reply || reply.length < 5 || reply[0] !== 0x62 || reply[1] !== 0xE5 || reply[2] !== 0xCE ||
        !Number.isInteger(reply[3]) || reply[3] < 0 || reply[3] > 255 ||
        !Number.isInteger(reply[4]) || reply[4] < 0 || reply[4] > 255) return null;
    const value = (reply[3] * 256 + reply[4]) / 100;
    return value <= 100 ? value : null;
}

class Battery {
    constructor(options) {
        this.signals = options.signals;
        this.log = options.log;
        this.clock = options.clock;
        this.conditionOf = options.conditionOf;
        this.Link = options.Link;
        this.onSample = options.onSample;
        this.onError = options.onError || function () {};
        this.onReady = options.onReady || function () {};
        this.enabled = false;
        this.generation = 0;
        this.condition = undefined;
        this.conditionAt = null;
        this.subscription = null;
        this.link = null;
        this.initializing = null;
        this.busy = false;
        this.lastAttempt = null;
        this.silentSince = null;
    }

    setEnabled(enabled) {
        if (this.enabled === enabled) return;
        this.enabled = enabled;
        this.generation++;
        this.lastAttempt = null;
        this.silentSince = null;
        this.condition = undefined;
        this.conditionAt = null;
        if (!enabled) {
            if (this.link) this.link.cancel();
            this.onSample(null);
            return;
        }
        if (this.link) this.link.wake(7);
        this.initialize();
    }

    initialize() {
        if (this.initializing || this.link) return;
        this.initializing = Promise.all([
            this.signals.watch('de.bmw.infrastructure.VehicleCondition', '1', {
                VehicleCondition: (v) => {
                    if (!this.enabled || (this.subscription && !this.subscription.available)) return;
                    const condition = this.conditionOf(v && v.statusConditionVehicle);
                    if (condition !== this.condition) this.generation++;
                    this.condition = condition;
                    this.conditionAt = this.clock();
                    if (!activeCondition(this.condition)) this.onSample(null);
                }
            }, this.log, { pollMs: 30000 }),
            new this.Link(this.signals, this.log).init()
        ]).then(([subscription, link]) => {
            this.subscription = subscription;
            this.link = link;
            if (subscription.error) this.log.warn('Batarya arac durumu: ' + subscription.error);
            if (link.error) this.log.warn('Batarya tanilama: ' + link.error);
            if (subscription.error || link.error) this.onError('Batarya servisi baslatilamadi; uygulamayi yeniden baslatin');
            else this.onReady();
        }).catch((e) => {
            this.log.warn('Batarya baslatilamadi: ' + (e.message || e));
            this.onError('Batarya servisi baslatilamadi; uygulamayi yeniden baslatin');
        }).then(() => { this.initializing = null; });
    }

    async tick() {
        const now = this.clock();
        if (this.enabled && this.subscription && !this.subscription.available) {
            if (this.conditionAt !== null || this.busy) this.generation++;
            this.condition = undefined;
            this.conditionAt = null;
        } else if (this.enabled && this.link && !this.link.available && this.busy) {
            this.generation++;
        }
        if (!this.enabled || !this.link || !this.subscription || this.subscription.error ||
            !this.subscription.available || !activeCondition(this.condition) || !this.link.available ||
            typeof now !== 'number' || !isFinite(now) || typeof this.conditionAt !== 'number' ||
            !isFinite(this.conditionAt) || now < this.conditionAt || now - this.conditionAt > MAX_CONDITION_AGE_MS) {
            this.onSample(null);
            return;
        }
        if (this.busy) return;
        if (typeof this.link.silent === 'function' && this.link.silent(7)) {
            if (this.silentSince === null || now < this.silentSince) {
                this.silentSince = now;
                this.log.warn('Batarya yanit vermiyor; yeniden deneme 5 dakika sonra.');
            }
            this.onSample(null);
            if (now - this.silentSince < SILENT_RETRY_MS) return;
            this.link.wake(7);
        }
        this.silentSince = null;
        if (this.lastAttempt !== null && now - this.lastAttempt < POLL_MS) return;
        this.busy = true;
        this.lastAttempt = now;
        const generation = this.generation;
        try {
            const reply = await this.link.read(7, 0xE5CE, 1500);
            const elapsed = this.clock() - now;
            if (!this.enabled || generation !== this.generation || !this.subscription.available ||
                !activeCondition(this.condition) || !this.link.available || this.conditionAt === null ||
                !isFinite(this.conditionAt) || this.clock() < this.conditionAt ||
                this.clock() - this.conditionAt > MAX_CONDITION_AGE_MS) return;
            const value = elapsed >= 0 && elapsed <= MAX_REPLY_MS ? decodeReply(reply) : null;
            if (value === null) this.log.warn('Batarya sarji okunamadi veya gecersiz.');
            this.onSample(value === null ? null : { value: value, time: now });
        } catch (e) {
            if (this.enabled && generation === this.generation) {
                this.log.warn('Batarya sarji: ' + (e.message || e));
                this.onSample(null);
            }
        } finally {
            this.busy = false;
        }
    }
}

module.exports = { Battery, decodeReply };
