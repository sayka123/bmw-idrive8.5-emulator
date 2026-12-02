'use strict';

const assert = require('assert');
const path = require('path');
const { Battery } = require('../battery');

if (process.argv.length !== 3) {
    throw new Error('Usage: node test-battery-protocol.js <kit/runtime/readonly-diag.js>');
}
const { ReadOnlyDiag } = require(path.resolve(process.argv[2]));
let condition;
let receiver;
let requests = 0;
let now = 1000;
const samples = [];
const signals = {
    watch: (iface, instance, handlers) => {
        condition = handlers.VehicleCondition;
        return Promise.resolve({ available: true });
    },
    proxy: () => Promise.resolve({}),
    on: (proxy, name, callback) => { receiver = callback; return Promise.resolve(); },
    onAvailable: (proxy, callback) => { callback(true); return Promise.resolve(); },
    call: (proxy, method, request) => {
        assert.strictEqual(method, 'sendTasuRequest');
        assert.strictEqual(request.targetAddress, 7);
        assert.strictEqual(request.serviceID, 0x22);
        assert.deepStrictEqual(Array.from(request.udsData), [0xE5, 0xCE]);
        requests++;
        const frame = Buffer.alloc(14);
        frame[6] = 7;
        Buffer.from([0x62, 0xE5, 0xCE, 0x21, 0xEE]).copy(frame, 9);
        setImmediate(() => receiver({ errorCode: 0, udsResponse: frame }));
        return Promise.resolve({ TasuErrorEnum: 'NO_ERROR' });
    }
};
const log = { info() {}, warn() {}, error() {} };
async function run() {
    const battery = new Battery({ signals, log, clock: () => now, conditionOf: (v) => v,
        Link: ReadOnlyDiag, onSample: (sample) => samples.push(sample) });
    battery.setEnabled(true);
    await battery.initializing;
    await battery.tick();
    assert.strictEqual(requests, 0);
    condition({ statusConditionVehicle: 5 });
    await battery.tick();
    assert.strictEqual(requests, 1);
    assert.deepStrictEqual(samples[samples.length - 1], { value: 86.86, time: 1000 });
    battery.link.misses[7] = battery.link.silentAfter;
    now += 10000;
    condition({ statusConditionVehicle: 5 });
    await battery.tick();
    assert.strictEqual(requests, 1);
    now += 300000;
    condition({ statusConditionVehicle: 5 });
    await battery.tick();
    assert.strictEqual(requests, 2, 'a silent battery unit should be retried after cooldown');
    assert.strictEqual(samples[samples.length - 1].value, 86.86);
    battery.setEnabled(false);
    await battery.tick();
    assert.strictEqual(requests, 2);
    console.log('HV battery real read-only diagnostic protocol: OK');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
