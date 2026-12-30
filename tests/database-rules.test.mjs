// Realtime Database rules tests. Run with `pnpm test:rules` (starts the emulator).
// Covers every app that shares this database: chess-online (games/), chain (chain/), bingo (signals/) and vaikuntapali (vaikuntapali/games/).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';

const host = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const ns = 'chess-nandanvarma-default-rtdb';
const base = `http://${host}`;

// The emulator accepts unsigned ID tokens, so each "user" is just a uid.
const token = (uid) => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${enc({ alg: 'none', typ: 'JWT' })}.${enc({ sub: uid, user_id: uid, iat: now, exp: now + 3600, aud: 'chess-nandanvarma', iss: 'https://securetoken.google.com/chess-nandanvarma', firebase: { sign_in_provider: 'anonymous' } })}.`;
};

async function req(method, path, uid, body) {
  // "owner" is the emulator's admin bearer token; real users pass an ID token in auth=.
  const headers = { 'Content-Type': 'application/json' };
  if (uid === 'owner') headers.Authorization = 'Bearer owner';
  const auth = uid && uid !== 'owner' ? `&auth=${token(uid)}` : '';
  const res = await fetch(`${base}/${path}.json?ns=${ns}${auth}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return res.status;
}
const ok = async (p) => assert.equal(await p, 200);
const denied = async (p) => assert.equal(await p, 401);

before(async () => {
  assert.ok(
    host,
    'FIREBASE_DATABASE_EMULATOR_HOST is not set; run via pnpm test:rules'
  );
  const rules = await readFile(
    new URL('../database.rules.json', import.meta.url),
    'utf8'
  );
  const res = await fetch(`${base}/.settings/rules.json?ns=${ns}`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: rules,
  });
  assert.equal(res.status, 200, 'loading rules into the emulator failed');
  await ok(req('PUT', '', 'owner', { legacy: { x: 1 } }));
});

test('unauthenticated clients can do nothing', async () => {
  await denied(req('GET', 'games/g0', null));
  await denied(req('PUT', 'games/g0', null, { createdBy: 'x', FEN: 'f' }));
  await denied(req('GET', 'chain/c0', null));
  await denied(req('PUT', 'chain/c0', null, { hostUid: 'x' }));
  await denied(req('GET', 'signals/s0', null));
  await denied(req('GET', 'vaikuntapali/games/V0', null));
});

test('paths outside games/, chain/, signals/ and vaikuntapali/ are closed', async () => {
  await denied(req('GET', 'legacy', 'alice'));
  await denied(req('PUT', 'legacy/x', 'alice', 1));
  await denied(req('GET', '', 'alice'));
});

test('chess: create, join, move, and outsiders are blocked', async () => {
  await denied(
    req('PUT', 'games/g1', 'alice', {
      id: 'g1',
      FEN: 'start',
      createdBy: 'bob',
    })
  );
  await ok(
    req('PUT', 'games/g1', 'alice', {
      id: 'g1',
      FEN: 'start',
      createdBy: 'alice',
    })
  );
  await ok(req('GET', 'games/g1', 'carol'));
  await denied(req('PATCH', 'games/g1', 'bob', { opponent: 'carol' }));
  await ok(req('PATCH', 'games/g1', 'bob', { opponent: 'bob' }));
  await denied(req('PATCH', 'games/g1', 'carol', { opponent: 'carol' }));
  await denied(req('PATCH', 'games/g1', 'alice', { opponent: 'carol' }));
  await denied(req('PATCH', 'games/g1', 'alice', { opponent: null }));
  await denied(req('PATCH', 'games/g1', 'bob', { opponent: 'carol' }));
  await denied(
    req('PUT', 'games/g1', 'carol', {
      id: 'g1',
      FEN: 'hack',
      createdBy: 'alice',
      opponent: 'bob',
    })
  );
  await ok(
    req('PUT', 'games/g1', 'bob', {
      id: 'g1',
      FEN: 'm1',
      createdBy: 'alice',
      opponent: 'bob',
    })
  );
  await ok(
    req('PUT', 'games/g1', 'alice', {
      id: 'g1',
      FEN: 'm2',
      createdBy: 'alice',
      opponent: 'bob',
    })
  );
  await denied(req('PATCH', 'games/g1', 'bob', { createdBy: 'bob' }));
  await denied(req('DELETE', 'games/g1', 'alice'));
});

test('chain: create, join, move, presence, and outsiders are blocked', async () => {
  await denied(
    req('PUT', 'chain/c1', 'alice', { hostUid: 'bob', gameStatus: 'waiting' })
  );
  await denied(
    req('PUT', 'chain/c1', 'alice', {
      hostUid: 'alice',
      joinerUid: 'bob',
      gameStatus: 'waiting',
    })
  );
  await denied(
    req('PUT', 'chain/c1', 'alice', {
      hostUid: 'alice',
      joinerUid: 'alice',
      gameStatus: 'waiting',
    })
  );
  await ok(
    req('PUT', 'chain/c1', 'alice', {
      hostUid: 'alice',
      gameStatus: 'waiting',
      hostConnected: true,
    })
  );
  await ok(req('GET', 'chain/c1', 'bob'));
  await ok(
    req('PATCH', 'chain/c1', 'bob', {
      joinerUid: 'bob',
      joinerConnected: true,
      gameStatus: 'playing',
    })
  );
  await denied(req('PATCH', 'chain/c1', 'carol', { joinerUid: 'carol' }));
  await denied(req('PATCH', 'chain/c1', 'alice', { joinerUid: 'alice' }));
  await denied(req('PATCH', 'chain/c1', 'bob', { joinerUid: 'alice' }));
  await denied(req('PATCH', 'chain/c1', 'bob', { joinerUid: null }));
  await denied(req('PATCH', 'chain/c1', 'carol', { moveCount: 9 }));
  await ok(req('PATCH', 'chain/c1', 'bob', { moveCount: 1, currentPlayer: 1 }));
  await ok(req('PATCH', 'chain/c1', 'alice', { hostConnected: false }));
  await denied(req('PATCH', 'chain/c1', 'bob', { hostUid: 'bob' }));
  await denied(req('DELETE', 'chain/c1', 'alice'));
});

test('bingo signals: seats gate offer, answer and candidates; seated players clean up', async () => {
  await ok(req('PUT', 'signals/b1/hostUid', 'alice', 'alice'));
  await ok(req('PUT', 'signals/b1/hostUid', 'alice', 'alice'));
  await denied(req('PUT', 'signals/b1/hostUid', 'carol', 'carol'));
  await denied(req('PUT', 'signals/b2/hostUid', 'alice', 'bob'));
  await ok(
    req('PUT', 'signals/b1/offer', 'alice', { type: 'offer', sdp: 's' })
  );
  await denied(
    req('PUT', 'signals/b1/offer', 'bob', { type: 'offer', sdp: 'x' })
  );
  await ok(
    req('POST', 'signals/b1/candidates/host', 'alice', { candidate: 'c' })
  );
  await ok(req('PUT', 'signals/b1/guestUid', 'bob', 'bob'));
  await denied(req('PUT', 'signals/b1/guestUid', 'carol', 'carol'));
  await ok(req('GET', 'signals/b1/offer', 'bob'));
  await ok(
    req('PUT', 'signals/b1/answer', 'bob', { type: 'answer', sdp: 's' })
  );
  await denied(
    req('PUT', 'signals/b1/answer', 'carol', { type: 'answer', sdp: 'x' })
  );
  await ok(
    req('POST', 'signals/b1/candidates/guest', 'bob', { candidate: 'c' })
  );
  await denied(
    req('POST', 'signals/b1/candidates/guest', 'alice', { candidate: 'x' })
  );
  await denied(req('PUT', 'signals/b1', 'bob', { hostUid: 'bob' }));
  await denied(req('DELETE', 'signals/b1', 'carol'));
  await ok(req('DELETE', 'signals/b1', 'bob'));
});

test('bingo signals: seat owners can release their own seat and re-claim', async () => {
  await ok(req('PUT', 'signals/b3/hostUid', 'alice', 'alice'));
  await ok(req('PUT', 'signals/b3/guestUid', 'bob', 'bob'));
  await denied(req('DELETE', 'signals/b3/hostUid', 'bob'));
  await denied(req('DELETE', 'signals/b3/guestUid', 'alice'));
  await ok(req('DELETE', 'signals/b3/guestUid', 'bob'));
  await ok(req('PUT', 'signals/b3/guestUid', 'bob', 'bob'));
  await ok(req('DELETE', 'signals/b3/guestUid', 'bob'));
  await ok(req('PUT', 'signals/b3/guestUid', 'carol', 'carol'));
  await denied(req('PUT', 'signals/b3/guestUid', 'bob', 'bob'));
});

test('vaikuntapali: create, claim a free slot, play, restart; outsiders blocked', async () => {
  const p = 'vaikuntapali/games/V1';
  const room = {
    positions: [1, 1],
    currentPlayer: 0,
    hostUid: 'alice',
    players: { alice: { slot: 0, joinedAt: 1 } },
    createdAt: 1,
    updatedAt: 1,
  };
  await denied(
    req('PUT', p, 'alice', {
      ...room,
      players: { bob: { slot: 0, joinedAt: 1 } },
    })
  );
  await denied(req('PUT', p, 'alice', { ...room, hostUid: 'bob' }));
  await ok(req('PUT', p, 'alice', room));
  await ok(req('GET', p, 'bob'));
  await denied(
    req('PATCH', p, 'bob', { 'players/bob': { slot: 1, joinedAt: 2 } })
  );
  await denied(
    req('PATCH', p, 'bob', {
      guestUid: 'bob',
      'players/bob': { slot: 0, joinedAt: 2 },
    })
  );
  await ok(
    req('PATCH', p, 'bob', {
      guestUid: 'bob',
      'players/bob': { slot: 1, joinedAt: 2 },
    })
  );
  await denied(
    req('PATCH', p, 'carol', {
      guestUid: 'carol',
      'players/carol': { slot: 1, joinedAt: 3 },
    })
  );
  await denied(
    req('PUT', `${p}/players`, 'carol', { carol: { slot: 0, joinedAt: 3 } })
  );
  await denied(req('PATCH', p, 'alice', { guestUid: 'mallory' }));
  await denied(req('DELETE', `${p}/guestUid`, 'alice'));
  await denied(req('DELETE', `${p}/guestUid`, 'bob'));
  await denied(
    req('PATCH', p, 'alice', { 'players/carol': { slot: 1, joinedAt: 9 } })
  );
  await denied(
    req('PATCH', p, 'bob', { 'players/carol': { slot: 1, joinedAt: 9 } })
  );
  await denied(
    req('PUT', `${p}/players/carol`, 'carol', { slot: 1, joinedAt: 9 })
  );
  await denied(req('DELETE', `${p}/players/alice/joinedAt`, 'alice'));
  await denied(req('DELETE', `${p}/players/bob/slot`, 'bob'));
  await ok(
    req('PATCH', '', 'bob', {
      [`${p}/positions/1`]: 5,
      [`${p}/currentPlayer`]: 0,
      [`${p}/lastTurn`]: { turnId: 1 },
      [`${p}/updatedAt`]: 2,
    })
  );
  await denied(req('PATCH', '', 'carol', { [`${p}/positions/1`]: 100 }));
  await ok(
    req('PATCH', p, 'alice', {
      positions: [1, 1],
      currentPlayer: 0,
      updatedAt: 3,
    })
  );
  await denied(
    req('PATCH', p, 'alice', { players: { alice: { slot: 0, joinedAt: 1 } } })
  );
  await denied(req('PATCH', p, 'alice', { 'players/bob/slot': 0 }));
  await denied(req('PATCH', p, 'bob', { 'players/alice': null }));
  await denied(req('PATCH', p, 'bob', { hostUid: 'bob' }));
  await denied(req('DELETE', p, 'alice'));
  await ok(
    req('PUT', 'vaikuntapali/games/OLD', 'owner', {
      players: { alice: { slot: 0, joinedAt: 1 } },
    })
  );
  await denied(
    req('PATCH', 'vaikuntapali/games/OLD', 'alice', { currentPlayer: 1 })
  );
  await denied(
    req('PATCH', 'vaikuntapali/games/OLD', 'alice', {
      guestUid: 'alice',
      'players/alice': { slot: 1, joinedAt: 2 },
    })
  );
  await denied(req('PUT', 'vaikuntapali/games/OLD/guestUid', 'alice', 'alice'));
});

test('chain: games created before uids existed are read-only', async () => {
  await ok(
    req('PUT', 'chain/old', 'owner', {
      createdBy: 'host',
      gameStatus: 'waiting',
    })
  );
  await ok(req('GET', 'chain/old', 'alice'));
  await denied(req('PATCH', 'chain/old', 'alice', { gameStatus: 'playing' }));
  await denied(req('PATCH', 'chain/old', 'alice', { joinerUid: 'alice' }));
});
