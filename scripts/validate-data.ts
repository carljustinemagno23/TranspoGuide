/**
 * CLI data validation.
 *
 * Usage: npm run validate:data
 * Exit code 1 when any blocking error is found.
 */
import dataSourcesData from '../src/data/dataSources.json';
import datasetVersionData from '../src/data/datasetVersion.json';
import faqsData from '../src/data/faqs.json';
import municipalitiesData from '../src/data/municipalities.json';
import transportRecordsData from '../src/data/transportRecords.json';
import transportationTypesData from '../src/data/transportationTypes.json';
import {
  validateDatasets,
  type DatasetBundle,
} from '../src/services/validationService';

const bundle = {
  dataSources: dataSourcesData,
  datasetVersion: datasetVersionData,
  faqs: faqsData,
  municipalities: municipalitiesData,
  transportRecords: transportRecordsData,
  transportationTypes: transportationTypesData,
} as unknown as DatasetBundle;

const report = validateDatasets(bundle);

console.log(`Schema version: ${datasetVersionData.schema_version}`);
console.log(
  `Records: ${Object.entries(report.counts)
    .map(([name, count]) => `${name}=${count}`)
    .join(' ')}`
);
console.log(`Errors: ${report.errorCount} · Warnings: ${report.warningCount}`);

for (const issue of report.issues) {
  const prefix = issue.severity === 'error' ? 'ERROR' : 'WARN ';
  console.log(`  [${prefix}] ${issue.path}: ${issue.message}`);
}

if (!report.ok) {
  console.error('\nDataset validation failed. Fix the errors above.');
  process.exit(1);
}

console.log('\nDataset validation passed.');
