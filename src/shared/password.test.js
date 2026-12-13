import assert from 'node:assert/strict';
import test from 'node:test';
import { validPassword } from './password.js';

test('any two password classes and 9–128 code points', () => {
  for (const value of ['abcdefghI', 'abcdefgh1', 'abcdefgh。', 'ABCDEFGH1', 'ABCDEFGH+', '12345678!', 'a'.repeat(127) + '1']) {
    assert.equal(validPassword(value), true);
  }
  for (const value of ['abcdefg1', 'abcdefgh ', 'ABCDEFGHI', '123456789', 'abcdef🙂1', 'a'.repeat(128) + '1']) {
    assert.equal(validPassword(value), false);
  }
});
