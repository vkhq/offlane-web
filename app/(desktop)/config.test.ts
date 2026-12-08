// What the pages make of the environment they were built in: which project
// they start for, when they refuse to start, and when they may talk to the
// emulators.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'vitest';
import {
  configFrom,
  EMULATORS,
  emulatorsOn,
  knownProject,
  REGION,
  type Environment,
} from './config';

const complete: Environment = {
  apiKey: 'a-web-api-key',
  authDomain: 'www.offlane.app',
  projectId: 'offlane-73431',
  appId: 'an-app-id',
};

test('a page starts for production, and for staging with its mark', () => {
  assert.deepEqual(configFrom(complete), {
    firebase: complete,
    appCheckKey: null,
    emulators: false,
    staging: false,
  });
  const staging = configFrom({
    ...complete,
    projectId: 'offlane-staging',
    authDomain: 'staging.offlane.app',
  });
  assert.equal(staging?.firebase.projectId, 'offlane-staging');
  assert.equal(staging?.staging, true);
});

test('a missing or unknown project id refuses to start', () => {
  for (const projectId of [
    undefined,
    '',
    ' ',
    'offlane',
    'offlane-73431 ',
    'OFFLANE-73431',
    'offlane-staging-2',
    'offlane-73431.firebaseapp.com',
    'demo-offlane',
    'toString',
  ]) {
    assert.equal(configFrom({ ...complete, projectId }), null, String(projectId));
    assert.equal(knownProject(projectId), null, String(projectId));
  }
  assert.equal(knownProject('offlane-73431'), 'offlane-73431');
  assert.equal(knownProject('offlane-staging'), 'offlane-staging');
  for (const other of [null, 42, ['offlane-staging'], {}]) assert.equal(knownProject(other), null);
});

test('any other missing value refuses to start', () => {
  assert.equal(configFrom({}), null);
  for (const name of ['apiKey', 'authDomain', 'appId'] as const) {
    assert.equal(configFrom({ ...complete, [name]: undefined }), null, name);
    assert.equal(configFrom({ ...complete, [name]: '' }), null, name);
    assert.equal(configFrom({ ...complete, [name]: '  ' }), null, name);
  }
});

test('the auth domain is a host and nothing more', () => {
  for (const authDomain of ['www.offlane.app', 'staging.offlane.app', 'localhost']) {
    assert.equal(configFrom({ ...complete, authDomain })?.firebase.authDomain, authDomain);
  }
  for (const authDomain of [
    'https://www.offlane.app',
    'www.offlane.app/',
    'www.offlane.app/path',
    'www.offlane.app:8443',
    'person@www.offlane.app',
    'www.offlane.app?x=1',
    'www offlane app',
    '.offlane.app',
  ]) {
    assert.equal(configFrom({ ...complete, authDomain }), null, authDomain);
  }
});

test('the emulator switch is ignored in a production build', () => {
  assert.equal(emulatorsOn('1', 'development'), true);
  assert.equal(emulatorsOn('1', 'test'), true);
  assert.equal(emulatorsOn('1', 'production'), false);
  for (const value of [undefined, '', '0', 'true', 'yes', ' 1', 1, true]) {
    assert.equal(emulatorsOn(value, 'development'), false, String(value));
  }
  assert.equal(configFrom({ ...complete, emulators: '1', mode: 'development' })?.emulators, true);
  assert.equal(configFrom({ ...complete, emulators: '1', mode: 'production' })?.emulators, false);
  assert.equal(configFrom({ ...complete, mode: 'development' })?.emulators, false);
});

test('the emulators are on this computer, at their fixed ports', () => {
  assert.deepEqual(EMULATORS, { host: '127.0.0.1', auth: 9099, functions: 5001, firestore: 8080 });
});

test('App Check starts only when its key is set', () => {
  assert.equal(configFrom(complete)?.appCheckKey, null);
  assert.equal(configFrom({ ...complete, appCheckKey: '' })?.appCheckKey, null);
  assert.equal(configFrom({ ...complete, appCheckKey: '  ' })?.appCheckKey, null);
  assert.equal(configFrom({ ...complete, appCheckKey: 'a-site-key' })?.appCheckKey, 'a-site-key');
});

test('the region of the functions is named once', async () => {
  assert.equal(REGION, 'europe-west1');
  const folder = new URL('./', import.meta.url);
  const names = (await readdir(folder, { recursive: true })).filter(
    (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name),
  );
  const naming: string[] = [];
  for (const name of names) {
    const source = await readFile(new URL(name, folder), 'utf8');
    naming.push(...(source.match(/europe-west1/g) ?? []).map(() => name));
  }
  assert.deepEqual(naming, ['config.ts']);
});
