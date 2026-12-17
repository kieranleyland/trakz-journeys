import test from 'node:test';
import assert from 'node:assert/strict';
import { trustReason } from '../public/js/reasons.js';

test('TRUST cancellation codes turn into Network Rail wording', () => {
  assert.equal(trustReason('TG'), 'Driver');
  assert.equal(trustReason(' xa '), 'Trespass');
  assert.equal(trustReason('Q9'), null); // unknown: no reason rather than a guess
  assert.equal(trustReason(null), null);
});

import { shortReason } from '../public/js/ldb.js';
test('Darwin reasons are cut to the cause', () => {
  assert.equal(shortReason('This train has been cancelled because of a shortage of train crew'), 'Shortage of train crew');
  assert.equal(shortReason('This train has been delayed by a points failure between Ely and Cambridge.'), 'Points failure between Ely and Cambridge');
  assert.equal(shortReason('This service is delayed because of an earlier signalling problem'), 'Earlier signalling problem');
  assert.equal(shortReason('Urgent repairs to the track'), 'Urgent repairs to the track');
  assert.equal(shortReason(null), '');
});
