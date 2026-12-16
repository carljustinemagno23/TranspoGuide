import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { runAllVerificationTests } from './runSuite';

/**
 * Legacy behavioural suite, executed through the Node test runner instead of
 * the browser. These checks cover chatbot honesty, scope guarding and search.
 */
describe('legacy chatbot and database behaviour', () => {
  const results = runAllVerificationTests();

  for (const result of results) {
    test(`${result.id} — ${result.name}`, () => {
      assert.equal(result.passed, true, result.details);
    });
  }
});
