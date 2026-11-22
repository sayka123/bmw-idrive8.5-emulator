'use strict';

const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const OverlayController = require('../overlays');

if (process.argv.length !== 4) {
    throw new Error('Usage: node test-protocol.js <cluster_render_client.js> <kit/runtime/canvas.js>');
}
const UpstreamClient = require(path.resolve(process.argv[2])).ClusterRender;
const Canvas = require(path.resolve(process.argv[3])).Canvas;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ix-hud-protocol-'));
const socket = path.join(dir, 'render.sock');
const messages = [];
let connections = 0;
let now = 1000;
const server = net.createServer((connection) => {
    let input = Buffer.alloc(0);
    const number = ++connections;
    connection.on('data', (data) => {
        input = Buffer.concat([input, data]);
        while (input.length >= 5) {
            const length = input.readUInt32LE(0);
            if (input.length < length + 4) break;
            const kind = input[4];
            const body = input.slice(5, 4 + length);
            input = input.slice(4 + length);
            if (kind === 0x4a) {
                const message = JSON.parse(body.toString('utf8'));
                message.connection = number;
                messages.push(message);
                if (message.op === 'hello') {
                    const hello = Buffer.from(JSON.stringify({
                        ev: 'hello', backend: 'id8', targets: 'hud:353x203,widget:2240x896'
                    }));
                    const frame = Buffer.alloc(5 + hello.length);
                    frame.writeUInt32LE(hello.length + 1, 0);
                    frame[4] = 0x4a;
                    hello.copy(frame, 5);
                    connection.write(frame);
                }
            } else if (kind === 0x46) {
                messages.push({ op: 'pixels', connection: number, ref: body.readUInt32LE(0),
                    bytes: body.length - 14, pixels: Buffer.from(body.slice(14)) });
            }
        }
    });
});
class Client extends UpstreamClient {
    constructor(name) { super(name, socket); }
}
const warnings = [];
const overlay = new OverlayController({
    Client, Canvas, clock: () => now, log: { warn: (s) => warnings.push(s) }
});
let check;
let reconnected = false;
const timer = setTimeout(() => {
    console.error('Renderer protocol test timed out');
    process.exitCode = 1;
    clearInterval(check);
    overlay.stop();
    server.close(() => {
        try { fs.unlinkSync(socket); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        fs.rmdirSync(dir);
    });
}, 5000);
server.listen(socket, () => {
    overlay.setSpeed(55, 1000);
    overlay.setEnabled(true, true);
    check = setInterval(() => {
        const layers = messages.filter((m) => m.op === 'layer' && m.connection === 1);
        const frames = messages.filter((m) => m.op === 'pixels' && m.connection === 1);
        if (layers.length < 2 || frames.length < 2) return;
        if (!reconnected) {
            reconnected = true;
            now = 4001;
            overlay.client.sock.destroy();
            return;
        }
        const newLayers = messages.filter((m) => m.op === 'layer' && m.connection === 2);
        const newFrames = messages.filter((m) => m.op === 'pixels' && m.connection === 2);
        if (newLayers.length < 2 || newFrames.length < 2) return;
        clearInterval(check);
        clearTimeout(timer);
        try {
            assert.deepStrictEqual(layers.map((l) => l.target).sort(), ['hud', 'widget']);
            assert.deepStrictEqual(frames.map((f) => f.bytes).sort((a, b) => a - b),
                [260 * 96 * 4, 320 * 128 * 4]);
            assert.ok(newLayers.every((l) => !layers.some((old) => old.ref === l.ref)));
            assert.ok(newFrames.every((f) => !frames.some((old) => old.ref === f.ref)));
            assert.ok(newFrames.every((f) => !frames.find((old) => old.bytes === f.bytes).pixels.equals(f.pixels)));
            assert.strictEqual(warnings.length, 1);
            console.log('Real cluster-render client protocol: OK');
        } catch (error) {
            console.error(error);
            process.exitCode = 1;
        }
        overlay.stop();
        server.close(() => {
            try { fs.unlinkSync(socket); } catch (error) { if (error.code !== 'ENOENT') throw error; }
            fs.rmdirSync(dir);
        });
    }, 20);
});
