// What the website passes through to another server, and what it sends with
// the pages: two paths and three headers, and nothing else.
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { afterEach, test } from 'vitest';
import nextConfig from '../../next.config';
import { DESKTOP_HEADERS, desktopRewrites, originFrom } from './routing';

const production = {
  BACKEND_ORIGIN: 'https://offlane-73431.web.app',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'offlane-73431',
};

test('/api goes to the backend and /__/auth to the project, and nothing else', () => {
  assert.deepEqual(desktopRewrites(production), [
    { source: '/api/:path*', destination: 'https://offlane-73431.web.app/api/:path*' },
    {
      source: '/__/auth/:path*',
      destination: 'https://offlane-73431.firebaseapp.com/__/auth/:path*',
    },
  ]);
  assert.deepEqual(
    desktopRewrites({
      BACKEND_ORIGIN: 'https://offlane-staging.web.app',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'offlane-staging',
    }),
    [
      { source: '/api/:path*', destination: 'https://offlane-staging.web.app/api/:path*' },
      {
        source: '/__/auth/:path*',
        destination: 'https://offlane-staging.firebaseapp.com/__/auth/:path*',
      },
    ],
  );
  // With the emulators, the backend is this computer's own.
  assert.deepEqual(
    desktopRewrites({ ...production, BACKEND_ORIGIN: 'http://127.0.0.1:5050' })[0],
    { source: '/api/:path*', destination: 'http://127.0.0.1:5050/api/:path*' },
  );
});

test('an unknown project id, or none, makes no /__/auth rewrite', () => {
  for (const id of [
    undefined,
    '',
    'offlane',
    'offlane-73431.evil.example',
    'offlane-staging/',
    'evil.example/x?',
    'OFFLANE-STAGING',
    ' offlane-staging',
  ]) {
    const rewrites = desktopRewrites({ ...production, NEXT_PUBLIC_FIREBASE_PROJECT_ID: id });
    assert.deepEqual(
      rewrites.map((rewrite) => rewrite.source),
      ['/api/:path*'],
      String(id),
    );
  }
});

test('the backend is an origin and nothing more, or /api is not forwarded', () => {
  assert.equal(originFrom('https://offlane-staging.web.app'), 'https://offlane-staging.web.app');
  assert.equal(originFrom('https://offlane-staging.web.app/'), 'https://offlane-staging.web.app');
  assert.equal(originFrom('http://localhost:5050'), 'http://localhost:5050');
  for (const origin of [
    undefined,
    '',
    'offlane-staging.web.app',
    'https://offlane-staging.web.app/api',
    'https://offlane-staging.web.app?x=1',
    'https://person@offlane-staging.web.app',
    'http://offlane-staging.web.app',
    'ftp://127.0.0.1',
    'javascript:alert(1)',
    '//offlane-staging.web.app',
  ]) {
    assert.equal(originFrom(origin), null, String(origin));
    assert.deepEqual(
      desktopRewrites({ ...production, BACKEND_ORIGIN: origin }).map((rewrite) => rewrite.source),
      ['/__/auth/:path*'],
      String(origin),
    );
  }
  assert.deepEqual(desktopRewrites({}), []);
});

test('every destination is on another origin, so it is passed through, not redirected to', () => {
  for (const { source, destination } of desktopRewrites(production)) {
    assert.match(destination, /^https:\/\/[a-z0-9.-]+\/(?:api|__\/auth)\/:path\*$/);
    // Each path is handed on as it came, under the same name.
    assert.equal(new URL(destination).pathname, source);
  }
});

const THREE = [
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Robots-Tag', value: 'noindex' },
];

test('the pages are sent with three headers', () => {
  assert.deepEqual(DESKTOP_HEADERS, [
    { source: '/sign-in', headers: THREE },
    { source: '/sign-in/:path*', headers: THREE },
    { source: '/account', headers: THREE },
  ]);
});

/** Whether any header rule matches a path, by Next's own matching. */
const headed = (path: string): boolean =>
  DESKTOP_HEADERS.some(({ source }) => getPathMatch(source)(path) !== false);

test('the headers go on the three pages, and on no other page of the site', () => {
  for (const path of ['/sign-in', '/sign-in/x', '/account']) assert.ok(headed(path), path);
  for (const path of ['/', '/privacy', '/terms', '/sign-inx', '/accounts', '/api/x', '/__/auth/handler']) {
    assert.equal(headed(path), false, path);
  }
});

test('the pages are served at their new addresses, and none under /desktop', async () => {
  const app = new URL('../', import.meta.url);
  const pages = (await readdir(app, { recursive: true }))
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => /(?:^|\/)page\.tsx?$/.test(name));
  // A folder in parentheses is a group, and not part of the address.
  const addresses = pages
    .map((name) => `/${name.split('/').slice(0, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`)
    .sort();
  assert.deepEqual(addresses, ['/', '/account', '/privacy', '/sign-in', '/sign-in/x', '/terms']);
});

const before = { ...process.env };
afterEach(() => {
  process.env = { ...before };
});

test('the site itself uses exactly these, and redirects nothing', async () => {
  Object.assign(process.env, production);
  assert.deepEqual(await nextConfig.rewrites?.(), desktopRewrites(production));
  assert.deepEqual(await nextConfig.headers?.(), DESKTOP_HEADERS);
  assert.equal(nextConfig.redirects, undefined);

  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'some-other-project';
  assert.deepEqual(await nextConfig.rewrites?.(), [
    { source: '/api/:path*', destination: 'https://offlane-73431.web.app/api/:path*' },
  ]);
  delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  delete process.env.BACKEND_ORIGIN;
  assert.deepEqual(await nextConfig.rewrites?.(), []);
});
