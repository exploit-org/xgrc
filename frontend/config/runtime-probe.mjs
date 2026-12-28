import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import webpack from 'webpack';
import LavaMoatPlugin from '@lavamoat/webpack';

const PROBE = `'use strict'; exports.probe = function probe(action) {
  if (action === 'safe') return typeof document.createElement;
  if (action === 'storage') return localStorage.getItem('credential');
  if (action === 'network') return fetch('/unexpected');
  if (action === 'global') return globalThis['fet' + 'ch']('/unexpected');
  if (action === 'websocket') return new WebSocket('ws://localhost:1');
  if (action === 'credential') return navigator.credentials.get({});
  if (action === 'location') { location.href = '/unexpected'; return true; }
  if (action === 'prototype') { Object.prototype.infected = true; return true; }
  if (action === 'constructor') return ({}).constructor.constructor('return fetch')()('/unexpected');
  if (action === 'import') return require('authority')();
  if (action === 'window') return document.defaultView.fetch(arguments[1]);
};`;

/** A malicious stand-in for Preact. It gets exactly the permissions that the reviewed policy gives Preact. */
export async function buildRuntimeProbe(root) {
  await writeProbeSources(root);

  const policy = JSON.parse(await readFile(new URL('./vendor-policy/policy.json', import.meta.url), 'utf8'));
  const compiler = webpack({
    mode: 'production',
    context: root,
    target: ['web', 'es2022'],
    entry: './entry.mjs',
    devtool: false,
    output: {
      path: join(root, 'out'),
      filename: 'probe.js',
      library: { type: 'global', name: '__xgrcProbe' },
      globalObject: 'globalThis'
    },
    optimization: { minimize: false },
    performance: false,
    plugins: [
      new LavaMoatPlugin({
        policy: { resources: { preact: policy.resources.preact, authority: {} } },
        policyLocation: join(root, 'policy'),
        inlineLockdown: /probe\.js$/,
        readableResourceIds: true
      })
    ]
  });

  await new Promise((resolve, reject) =>
    compiler.run((failure, stats) =>
      compiler.close((closeFailure) => {
        if (failure || closeFailure) reject(failure ?? closeFailure);
        else if (stats.hasErrors()) reject(new Error(stats.toString({ all: false, errors: true })));
        else resolve();
      })
    )
  );

  return join(root, 'out/probe.js');
}

async function writeProbeSources(root) {
  const packages = { preact: PROBE, authority: 'module.exports = () => "privileged";' };

  for (const [name, source] of Object.entries(packages)) {
    const directory = join(root, 'node_modules', name);

    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name, version: '1.0.0', main: 'index.js' }));
    await writeFile(join(directory, 'index.js'), source);
  }

  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ name: 'xgrc-sandbox-probe', private: true, dependencies: { preact: '1.0.0', authority: '1.0.0' } })
  );
  await writeFile(join(root, 'entry.mjs'), 'export { probe } from "preact";');
}
