'use strict';

const assert = require('assert');
const { Battery, decodeReply } = require('../battery');
const { displayedBattery } = require('../logic');

assert.strictEqual(decodeReply([0x62, 0xE5, 0xCE, 0x21, 0xEE]), 86.86);
assert.strictEqual(decodeReply([0x62, 0xE5, 0xCE, 0, 0]), 0);
assert.strictEqual(decodeReply([0x62, 0xE5, 0xCE, 0x27, 0x10]), 100);
assert.strictEqual(decodeReply([0x62, 0xE5, 0xCE, 0x27, 0x11]), null);
assert.strictEqual(decodeReply([0x7F, 0x22, 0x31]), null);
assert.strictEqual(decodeReply([0x62, 0xE5, 0xCE, 1]), null);
assert.strictEqual(displayedBattery({ value: 86.86, time: 1000 }, 26000), '87');
assert.strictEqual(displayedBattery({ value: 86.86, time: 1000 }, 26001), '--');
assert.strictEqual(displayedBattery({ value: 101, time: 1000 }, 1000), '--');
assert.strictEqual(displayedBattery({ value: 20, time: 1000 }, NaN), '--');

let now = 1000;
let handler;
let link;
let pending;
const samples = [];
const warnings = [];
const subscription = { available: true };
const signals = { watch: (iface, instance, handlers) => {
    assert.strictEqual(iface, 'de.bmw.infrastructure.VehicleCondition');
    handler = handlers.VehicleCondition;
    return Promise.resolve(subscription);
} };
class Link {
    constructor() { link = this; this.available = true; this.reads = []; }
    init() { return Promise.resolve(this); }
    wake() {}
    cancel() { this.cancelled = true; }
    read(ecu, did) {
        this.reads.push([ecu, did]);
        return new Promise((resolve) => { pending = resolve; });
    }
}

async function run() {
    const battery = new Battery({ signals, Link, clock: () => now, conditionOf: (v) => v,
        log: { warn: (s) => warnings.push(s) }, onSample: (s) => samples.push(s) });
    await battery.tick();
    assert.strictEqual(link, undefined);
    battery.setEnabled(true);
    await battery.initializing;
    await battery.tick();
    assert.strictEqual(link.reads.length, 0);
    handler({ statusConditionVehicle: 2 });
    await battery.tick();
    assert.strictEqual(link.reads.length, 0);
    for (const condition of [6, 9, 11, 5.5, undefined]) {
        handler({ statusConditionVehicle: condition });
        await battery.tick();
        assert.strictEqual(link.reads.length, 0);
        assert.strictEqual(samples[samples.length - 1], null);
    }
    handler({ statusConditionVehicle: 5 });
    const first = battery.tick();
    assert.deepStrictEqual(link.reads, [[7, 0xE5CE]]);
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await first;
    assert.deepStrictEqual(samples[samples.length - 1], { value: 86.86, time: 1000 });
    await battery.tick();
    assert.strictEqual(link.reads.length, 1);
    now += 10000;
    const second = battery.tick();
    now += 5001;
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await second;
    assert.strictEqual(samples[samples.length - 1], null);
    assert.ok(warnings.length);
    now += 5000;
    const third = battery.tick();
    battery.setEnabled(false);
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await third;
    assert.strictEqual(samples[samples.length - 1], null);
    assert.strictEqual(link.cancelled, true);
    battery.setEnabled(true);
    subscription.available = false;
    await battery.tick();
    assert.strictEqual(link.reads.length, 3);
    subscription.available = true;
    now += 60001;
    await battery.tick();
    assert.strictEqual(link.reads.length, 3);
    handler({ statusConditionVehicle: 5 });
    const fourth = battery.tick();
    handler({ statusConditionVehicle: 2 });
    handler({ statusConditionVehicle: 5 });
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await fourth;
    assert.strictEqual(samples[samples.length - 1], null);
    for (const condition of [7, 8, 10, 12]) {
        now += 10000;
        handler({ statusConditionVehicle: condition });
        const request = battery.tick();
        pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
        await request;
        assert.strictEqual(samples[samples.length - 1].value, 86.86);
    }
    now += 10000;
    handler({ statusConditionVehicle: 5 });
    const interrupted = battery.tick();
    handler({ statusConditionVehicle: 6 });
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await interrupted;
    assert.strictEqual(samples[samples.length - 1], null);

    handler({ statusConditionVehicle: 5 });
    battery.setEnabled(false);
    handler({ statusConditionVehicle: 5 });
    battery.setEnabled(true);
    const readsBeforeRestart = link.reads.length;
    const waitingForRestartCondition = battery.tick();
    assert.strictEqual(link.reads.length, readsBeforeRestart, 're-enabling requires a new vehicle condition');
    await waitingForRestartCondition;
    handler({ statusConditionVehicle: 5 });
    const afterRestart = battery.tick();
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await afterRestart;
    assert.strictEqual(samples[samples.length - 1].value, 86.86);

    now += 10000;
    const beforeDisconnect = battery.tick();
    subscription.available = false;
    await battery.tick();
    subscription.available = true;
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await beforeDisconnect;
    assert.strictEqual(samples[samples.length - 1], null, 'reply across observed outage must be discarded');
    now += 10000;
    const readsBeforeCondition = link.reads.length;
    const waitingForReconnectionCondition = battery.tick();
    assert.strictEqual(link.reads.length, readsBeforeCondition, 'reconnection requires a new vehicle condition');
    await waitingForReconnectionCondition;
    handler({ statusConditionVehicle: 5 });
    const afterReconnect = battery.tick();
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await afterReconnect;
    assert.strictEqual(samples[samples.length - 1].value, 86.86);

    now += 10000;
    handler({ statusConditionVehicle: 5 });
    const beforeLinkLoss = battery.tick();
    link.available = false;
    await battery.tick();
    link.available = true;
    pending([0x62, 0xE5, 0xCE, 0x21, 0xEE]);
    await beforeLinkLoss;
    assert.strictEqual(samples[samples.length - 1], null, 'reply across observed diagnostic outage must be discarded');

    class SilentLink extends Link {
        constructor() { super(); this.quiet = true; this.wakes = 0; }
        silent() { return this.quiet; }
        wake() { this.quiet = false; this.wakes++; }
        read() { this.reads.push([7, 0xE5CE]); return Promise.resolve([0x62, 0xE5, 0xCE, 0x21, 0xEE]); }
    }
    const retrySamples = [];
    const retry = new Battery({ signals, Link: SilentLink, clock: () => now, conditionOf: (v) => v,
        log: { warn: () => {} }, onSample: (s) => retrySamples.push(s) });
    retry.setEnabled(true);
    await retry.initializing;
    handler({ statusConditionVehicle: 5 });
    await retry.tick();
    assert.strictEqual(link.reads.length, 0);
    now += 299999;
    handler({ statusConditionVehicle: 5 });
    await retry.tick();
    assert.strictEqual(link.reads.length, 0, 'silent unit must not be retried before cooldown');
    now++;
    handler({ statusConditionVehicle: 5 });
    await retry.tick();
    assert.strictEqual(link.wakes, 1);
    assert.strictEqual(link.reads.length, 1);
    assert.strictEqual(retrySamples[retrySamples.length - 1].value, 86.86);

    const errors = [];
    const failed = new Battery({ signals: { watch: () => Promise.resolve({ error: 'unavailable' }) },
        Link, clock: () => now, conditionOf: (v) => v,
        log: { warn: () => {} }, onSample: () => {}, onError: (s) => errors.push(s) });
    failed.setEnabled(true);
    await failed.initializing;
    assert.ok(errors[0].includes('yeniden baslatin'));
    class FailedLink extends Link {
        init() { this.error = 'setup failed'; return Promise.resolve(this); }
    }
    const failedLink = new Battery({ signals, Link: FailedLink, clock: () => now, conditionOf: (v) => v,
        log: { warn: () => {} }, onSample: () => {}, onError: (s) => errors.push(s) });
    failedLink.setEnabled(true);
    await failedLink.initializing;
    assert.strictEqual(errors.length, 2);

    let attempts = 0, serviceError = '';
    const recovering = new Battery({
        signals: { watch: () => ++attempts === 1 ?
            Promise.reject(new Error('temporary setup failure')) : Promise.resolve({ available: true }) },
        Link, clock: () => now, conditionOf: (v) => v,
        log: { warn: () => {} }, onSample: () => {},
        onError: (message) => { serviceError = message; },
        onReady: () => { serviceError = ''; }
    });
    recovering.setEnabled(true);
    await recovering.initializing;
    assert.ok(serviceError.includes('yeniden baslatin'));
    recovering.setEnabled(false);
    recovering.setEnabled(true);
    await recovering.initializing;
    assert.strictEqual(serviceError, '', 'successful reinitialization clears the previous service error');
    console.log('HV battery read-only and freshness behavior: OK');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
