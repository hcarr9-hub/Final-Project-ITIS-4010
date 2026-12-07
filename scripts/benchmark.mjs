import http from 'node:http';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';
import { cpus, availableParallelism, platform, arch } from 'node:os';
import { createStore } from '../src/store.js';
import { createServer } from '../src/server.js';
import { hashPassword } from '../src/auth.js';

const store = createStore(':memory:');
let server;
try {
  const user = store.createUser({
    email: 'benchmark@example.test', display_name: 'Benchmark fixture',
    password_record: await hashPassword('Isolated benchmark fixture passphrase'),
  });
  const areas = store.listAreas();
  for (let index = 0; index < 100; index++) {
    const kind = index % 3 === 0 ? 'request' : 'offer';
    store.createListing(user.id, {
      kind, material: index % 2 ? 'Gravel' : 'Dirt',
      quantity: 1 + index / 10, title: 'Fictional benchmark material ' + index,
      area_id: areas[index % areas.length].id, transport: 'Either',
      description: 'Synthetic performance fixture.',
      ...(kind === 'offer' ? { condition_notes: 'Fictional unused material.', material_declared: true } : {}),
    });
  }
  server = createServer(store);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const path = '/api/listings?material=Gravel&min_quantity=2&max_quantity=10&origin_area_id=demo-central&radius_miles=50&limit=20';
  const durations = [];
  let expectedTotal;
  for (let index = 0; index < 20; index++) {
    const began = performance.now();
    const response = await new Promise((resolve, reject) => {
      const request = http.get({
        hostname: '127.0.0.1', port, path,
        headers: { Host: 'localhost:' + port, Connection: 'close' },
      }, result => {
        const chunks = [];
        result.on('data', chunk => chunks.push(chunk));
        result.on('end', () => resolve({ status: result.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
        result.on('error', reject);
      });
      request.on('error', reject);
      request.setTimeout(10000, () => request.destroy(new Error('Benchmark request timed out.')));
    });
    const elapsed = performance.now() - began;
    if (response.status !== 200) throw new Error('Benchmark API returned ' + response.status);
    const data = JSON.parse(response.body);
    expectedTotal ??= data.total;
    if (data.total !== expectedTotal || data.items.length !== 20 || data.items.some(item => typeof item.distance_miles !== 'number')) {
      throw new Error('Benchmark result differs from the expected fixture/query.');
    }
    durations.push(Number(elapsed.toFixed(3)));
  }
  const underOneSecond = durations.filter(value => value < 1000).length;
  console.log(JSON.stringify({
    benchmark: 'NFR-05: 100 listings; 20 consecutive filtered HTTP requests',
    recorded_at_utc: new Date().toISOString(),
    node: process.version, platform: platform(), architecture: arch(),
    cpu_model: cpus()[0]?.model || 'unreported', available_cpus: availableParallelism(),
    storage: 'isolated in-memory SQLite', data: '100 synthetic listings; no user database opened',
    query: path, matching_total: expectedTotal, returned_per_page: 20,
    durations_ms: durations, below_one_second: underOneSecond, requests: 20,
    target: 'At least 19 of 20 requests below 1000 ms',
    passed: underOneSecond >= 19,
    limits: 'Local academic fixture, not a load test or production capacity guarantee.',
  }, null, 2));
  if (underOneSecond < 19) process.exitCode = 1;
} finally {
  if (server?.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  store.close();
}
