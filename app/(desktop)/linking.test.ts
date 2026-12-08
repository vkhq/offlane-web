// One person, several buttons: what the page keeps when a button is refused
// because its address already has an account, and what becomes of it.
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { addKept, KEPT_FOR_MS, linkStep, type Kept } from './linking';

// A stand-in for what a provider hands over. The rules never look inside it.
const proof = { from: 'github' };
const email = 'person@example.com';
const NOW = 1_800_000_000_000;

function refused(): Kept<typeof proof> {
  const { kept, toLink } = linkStep<typeof proof>(null, {
    kind: 'refused',
    provider: 'github.com',
    credential: proof,
    email,
    at: NOW,
  });
  assert.equal(toLink, null);
  assert.ok(kept !== null);
  return kept;
}

test('a refused sign-in is kept, and added to nothing yet', () => {
  assert.deepEqual(refused(), {
    credential: proof,
    provider: 'github.com',
    email,
    keptAt: NOW,
  });
});

test('after the next sign-in to that address it is added, and no longer kept', () => {
  const kept = refused();
  const step = linkStep(kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW + 1000 });
  assert.equal(step.toLink, kept);
  assert.equal(step.kept, null);
  // It was used once: the sign-in after that adds nothing.
  assert.deepEqual(linkStep(step.kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW + 1000 }), {
    kept: null,
    toLink: null,
  });
});

test('the address is the same however it is written', () => {
  const { kept } = linkStep<typeof proof>(null, {
    kind: 'refused',
    provider: 'github.com',
    credential: proof,
    email: ' Person@Example.com ',
    at: NOW,
  });
  assert.equal(
    linkStep(kept, { kind: 'signedIn', provider: 'google.com', email: 'PERSON@example.com', at: NOW }).toLink,
    kept,
  );
});

test('it is never added to an account with another address, or with none', () => {
  for (const other of ['person+other@example.com', 'person@example.com.example', '', null]) {
    const step = linkStep(refused(), { kind: 'signedIn', provider: 'google.com', email: other, at: NOW });
    assert.equal(step.toLink, null, String(other));
    // It is dropped all the same, so it can't wait for a later sign-in.
    assert.equal(step.kept, null, String(other));
  }
});

test('it waits ten minutes to be added, and no longer', () => {
  assert.equal(KEPT_FOR_MS, 600_000);
  const kept = refused();
  assert.equal(linkStep(kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW }).toLink, kept);
  assert.equal(linkStep(kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW + KEPT_FOR_MS - 1 }).toLink, kept);
  for (const at of [NOW + KEPT_FOR_MS, NOW + 24 * 60 * 60 * 1000, NOW - 1, NaN]) {
    // Someone who signs in to a tab left open long after a refusal gets
    // nobody else's button added to their account.
    const step = linkStep(kept, { kind: 'signedIn', provider: 'google.com', email, at });
    assert.deepEqual(step, { kept: null, toLink: null }, String(at));
  }
});

test('it is dropped when the person signs out, chooses another account or leaves', () => {
  const step = linkStep(refused(), { kind: 'forgotten' });
  assert.deepEqual(step, { kept: null, toLink: null });
  assert.deepEqual(linkStep(step.kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW + 1000 }), {
    kept: null,
    toLink: null,
  });
});

test('a new refusal takes the place of the one before', () => {
  const second = { from: 'x' };
  const step = linkStep<{ from: string }>(refused(), {
    kind: 'refused',
    provider: 'apple.com',
    credential: second,
    email: 'person+other@example.com',
    at: NOW + 5,
  });
  assert.deepEqual(step.kept, {
    credential: second,
    provider: 'apple.com',
    email: 'person+other@example.com',
    keptAt: NOW + 5,
  });
  assert.equal(linkStep(step.kept, { kind: 'signedIn', provider: 'google.com', email, at: NOW + 1000 }).toLink, null);
});

test('a refusal with no proof or no address keeps nothing, and clears what was kept', () => {
  for (const event of [
    { credential: null, email },
    { credential: proof, email: undefined },
    { credential: proof, email: '' },
    { credential: proof, email: '  ' },
    { credential: proof, email: 42 },
    { credential: proof, email: [email] },
  ]) {
    const step = linkStep(refused(), {
      kind: 'refused',
      provider: 'apple.com',
      at: NOW,
      ...event,
    });
    assert.deepEqual(step, { kept: null, toLink: null }, JSON.stringify(event));
  }
});

test('adding hands over the kept proof, and a failure stops nothing', async () => {
  const kept = refused();
  const handed: unknown[] = [];
  assert.equal(
    await addKept(kept, async (credential) => {
      handed.push(credential);
    }),
    true,
  );
  assert.deepEqual(handed, [proof]);

  // The person is signed in either way, so a failure is only reported.
  assert.equal(await addKept(kept, () => Promise.reject(new Error('refused'))), false);
  assert.equal(
    await addKept(kept, () => {
      throw new Error('refused');
    }),
    false,
  );
});

test('with nothing kept, nothing is added', async () => {
  let called = false;
  assert.equal(
    await addKept(null, async () => {
      called = true;
    }),
    false,
  );
  assert.equal(called, false);
});

test('after a sign-in with X to that address it is added, as with any other button', () => {
  // The X account keeps X's address, so GitHub, refused for it, joins it.
  const kept = refused();
  const step = linkStep(kept, { kind: 'signedIn', provider: 'x', email, at: NOW + 1000 });
  assert.deepEqual(step, { kept: null, toLink: kept });
});

test('a sign-in with X to another address, or with none, adds nothing and drops it', () => {
  for (const other of ['person+other@example.com', null]) {
    const step = linkStep(refused(), { kind: 'signedIn', provider: 'x', email: other, at: NOW + 1000 });
    assert.deepEqual(step, { kept: null, toLink: null }, String(other));
  }
});

test('a sign-in with X ten minutes or more after the refusal adds nothing', () => {
  for (const at of [NOW + KEPT_FOR_MS, NOW + KEPT_FOR_MS + 1, NOW + 24 * 60 * 60 * 1000]) {
    const step = linkStep(refused(), { kind: 'signedIn', provider: 'x', email, at });
    assert.deepEqual(step, { kept: null, toLink: null }, String(at));
  }
});
