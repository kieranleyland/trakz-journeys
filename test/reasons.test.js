import test from 'node:test';
import assert from 'node:assert/strict';
import { trustReason } from '../public/js/reasons.js';

test('TRUST cancellation codes turn into Network Rail wording', () => {
  assert.equal(trustReason('TG'), 'Network Rail cancellation reason: Driver (code TG)');
  assert.equal(trustReason(' xa '), 'Network Rail cancellation reason: Trespass (Including non-intentional) (code XA)');
  assert.equal(trustReason('Q9'), null); // unknown: no reason rather than a guess
  assert.equal(trustReason(null), null);
});
