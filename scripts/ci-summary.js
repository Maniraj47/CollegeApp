/**
 * Writes test results to the GitHub run page. Every number comes from a real run.
 * CLI: node scripts/ci-summary.js <jest-results.json>
 */
const fs = require('fs');

const cell = (text) => String(text).replace(/\x1b\[[0-9;]*m/g, '').split('\n')[0].replace(/\|/g, '\\|').slice(0, 200);

const addToSummary = (markdown) => {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
};

/** rows: [{ suite, title, passed, error }] */
const writeTestSummary = (heading, rows) => {
  const passed = rows.filter((row) => row.passed).length;
  addToSummary([
    `# ${heading}`,
    '',
    `**${passed} of ${rows.length} tests passed**`,
    '',
    '| Group | Test | Result |',
    '|---|---|---|',
    ...rows.map((row) => `| ${cell(row.suite)} | ${cell(row.title)} | ${row.passed ? '✅ Passed' : `❌ Failed: ${cell(row.error || 'no message')}`} |`),
    '',
  ].join('\n'));
};

const jestRows = (report) => report.testResults.flatMap((file) => {
  const suite = file.name.split('/').pop();
  // A file that crashes has no tests of its own, so it gets one failed row.
  if (file.assertionResults.length === 0) return [{ suite, title: 'File could not run', passed: false, error: file.message }];
  return file.assertionResults.map((test) => ({
    suite,
    title: test.fullName,
    passed: test.status === 'passed',
    error: (test.failureMessages || [])[0] || test.status,
  }));
});

if (require.main === module) {
  writeTestSummary('Unit tests', jestRows(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
}

module.exports = { addToSummary, writeTestSummary };
