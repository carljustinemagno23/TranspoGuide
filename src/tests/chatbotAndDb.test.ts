import { runAllVerificationTests } from './runSuite';

const results = runAllVerificationTests();
let failures = 0;

for (const r of results) {
  const badge = r.passed ? 'PASS' : 'FAIL';
  console.log(`[${badge}] ${r.id} - ${r.name}: ${r.details}`);
  if (!r.passed) failures += 1;
}

if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
} else {
  console.log(`\nAll ${results.length} automated verification tests passed.`);
}
