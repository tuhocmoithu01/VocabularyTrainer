import test from 'node:test';
import assert from 'node:assert/strict';
import { splitTextIntoTokens } from '../pronunciation-viewer.js';

test('splitTextIntoTokens breaks a single word into syllable-like pronunciation units', () => {
  const tokens = splitTextIntoTokens('Architect');

  assert.deepEqual(tokens.map((token) => token.text), ['Ar', 'chi', 'tect']);
});
