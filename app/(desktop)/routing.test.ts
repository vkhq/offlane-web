// What the website passes through to another server, what it sends with the
// pages, and where their old addresses go: two paths, three headers and three
// redirects, and nothing else.
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { afterEach, test } from 'vitest';
import nextConfig from '../../next.config';
import { DESKTOP_HEADERS, DESKTOP_REDIRECTS, desktopRewrites, originFrom } from './routing';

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
    { source: '/desktop/:path*', headers: THREE },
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
  // The old addresses are given them too, for their redirects.
  for (const path of ['/desktop/sign-in', '/desktop/account', '/desktop/x-callback']) {
    assert.ok(headed(path), path);
  }
});

test('each old address is sent on for good to its new one', () => {
  assert.deepEqual(DESKTOP_REDIRECTS, [
    { source: '/desktop/sign-in', destination: '/sign-in', permanent: true },
    { source: '/desktop/account', destination: '/account', permanent: true },
    { source: '/desktop/x-callback', destination: '/sign-in/x', permanent: true },
  ]);
});

test('a redirect keeps the query as it came, and lands on its new path', () => {
  const landing = (path: string, query: Record<string, string>): string | null => {
    for (const { source, destination } of DESKTOP_REDIRECTS) {
      const params = getPathMatch(source)(path);
      if (params === false) continue;
      // As Next does it for a redirect: the request's query goes along.
      const { parsedDestination } = prepareDestination({
        appendParamsToQuery: false,
        destination,
        params,
        query,
      });
      const search = new URLSearchParams(parsedDestination.query as Record<string, string>);
      return `${parsedDestination.pathname}?${search}`;
    }
    return null;
  };
  const query = { state: 'a', challenge: 'b', v: '2' };
  assert.equal(landing('/desktop/sign-in', query), '/sign-in?state=a&challenge=b&v=2');
  assert.equal(landing('/desktop/account', { v: '2' }), '/account?v=2');
  assert.equal(landing('/desktop/x-callback', { state: 'a', code: 'c' }), '/sign-in/x?state=a&code=c');
  // Nothing else is redirected, the new addresses least of all.
  for (const path of ['/', '/sign-in', '/account', '/sign-in/x', '/desktop', '/desktop/other']) {
    assert.equal(landing(path, query), null, path);
  }
  // No redirect asks for anything more than its path, or adds to the query.
  for (const redirect of DESKTOP_REDIRECTS) {
    assert.deepEqual(Object.keys(redirect).sort(), ['destination', 'permanent', 'source']);
    assert.doesNotMatch(redirect.destination, /[?#:]/);
  }
});

test('the pages are served at their new addresses, and none under /desktop', async () => {
  const app = new URL('../', import.meta.url);
  const pages = (await readdir(app, { recursive: true }))
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => /(?:^|\/)page\.tsx?$/.test(name));
  // A folder in parentheses is a group, and not part of the address. The docs'
  // pages, under /docs, are checked by their own tests in lib/docs.
  const addresses = pages
    .map((name) => `/${name.split('/').slice(0, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/')}`)
    .filter((address) => address !== '/docs' && !address.startsWith('/docs/'))
    .sort();
  assert.deepEqual(addresses, ['/', '/account', '/privacy', '/sign-in', '/sign-in/x', '/terms']);
});

const before = { ...process.env };
afterEach(() => {
  process.env = { ...before };
});

test('the site itself uses exactly these, and redirects only the old addresses', async () => {
  Object.assign(process.env, production);
  assert.deepEqual(await nextConfig.rewrites?.(), desktopRewrites(production));
  assert.deepEqual(await nextConfig.headers?.(), DESKTOP_HEADERS);
  assert.deepEqual(await nextConfig.redirects?.(), DESKTOP_REDIRECTS);

  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'some-other-project';
  assert.deepEqual(await nextConfig.rewrites?.(), [
    { source: '/api/:path*', destination: 'https://offlane-73431.web.app/api/:path*' },
  ]);
  delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  delete process.env.BACKEND_ORIGIN;
  assert.deepEqual(await nextConfig.rewrites?.(), []);
});
