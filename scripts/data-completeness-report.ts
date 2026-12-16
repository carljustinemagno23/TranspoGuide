/**
 * Phase 5 — regenerate docs/data/DATA_COMPLETENESS_REPORT.md from the shipped
 * datasets. Usage: npm run report:data
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import dataSourcesData from '../src/data/dataSources.json';
import datasetVersionData from '../src/data/datasetVersion.json';
import faqsData from '../src/data/faqs.json';
import municipalitiesData from '../src/data/municipalities.json';
import transportRecordsData from '../src/data/transportRecords.json';
import transportationTypesData from '../src/data/transportationTypes.json';
import {
  computeDataCompleteness,
} from '../src/services/dataCompletenessService';
import { renderDataCompletenessMarkdown } from '../src/services/dataCompletenessMarkdown';
import type { DatasetBundle } from '../src/services/validationService';

const bundle = {
  dataSources: dataSourcesData,
  datasetVersion: datasetVersionData,
  faqs: faqsData,
  municipalities: municipalitiesData,
  transportRecords: transportRecordsData,
  transportationTypes: transportationTypesData,
} as unknown as DatasetBundle;

const report = computeDataCompleteness(bundle);
const target = resolve('docs/data/DATA_COMPLETENESS_REPORT.md');
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, renderDataCompletenessMarkdown(report), 'utf8');

console.log(`Wrote ${target}`);
console.log(
  `Production routes=${report.generatedFrom.routesProduction} · verified corridors=${report.inventory.verifiedCorridors} · routes missing fare=${report.inventory.routesMissingFare} · routes missing schedule=${report.inventory.routesMissingSchedule}`
);
