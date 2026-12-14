import dataSourcesData from '../../data/dataSources.json';
import datasetVersionData from '../../data/datasetVersion.json';
import faqsData from '../../data/faqs.json';
import municipalitiesData from '../../data/municipalities.json';
import transportRecordsData from '../../data/transportRecords.json';
import transportationTypesData from '../../data/transportationTypes.json';
import type { DatasetBundle } from '../../services/validationService';

export type MutableDataset = {
  dataSources: unknown[];
  datasetVersion: unknown;
  faqs: unknown[];
  municipalities: unknown[];
  transportRecords: {
    operators: unknown[];
    routes: unknown[];
    schedules: unknown[];
    fares: unknown[];
    terminals: unknown[];
  };
  transportationTypes: unknown[];
};

/** Deep, mutable copy of the real datasets for negative tests. */
export function createDatasetFixture(): MutableDataset {
  return structuredClone({
    dataSources: dataSourcesData,
    datasetVersion: datasetVersionData,
    faqs: faqsData,
    municipalities: municipalitiesData,
    transportRecords: transportRecordsData,
    transportationTypes: transportationTypesData,
  }) as MutableDataset;
}

export function asBundle(fixture: MutableDataset): DatasetBundle {
  return fixture as unknown as DatasetBundle;
}

export function findRoute(fixture: MutableDataset, routeId: string) {
  return fixture.transportRecords.routes.find(
    (route) => (route as { route_id: string }).route_id === routeId
  ) as Record<string, unknown>;
}

