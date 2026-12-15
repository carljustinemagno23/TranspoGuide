import type { ZodType } from 'zod';
import {
  dataSourceSchema,
  datasetVersionSchema,
  faqSchema,
  fareSchema,
  municipalitySchema,
  operatorSchema,
  routeSchema,
  scheduleSchema,
  terminalSchema,
  transportationTypeSchema,
} from '../schemas/databaseSchemas';
import type {
  DataSource,
  DatasetVersion,
  FAQRecord,
  FareRecord,
  Municipality,
  Operator,
  RouteRecord,
  TerminalRecord,
  TransportationSchedule,
  TransportationType,
} from '../types/database';

export interface TransportRecordsBundle {
  operators: Operator[];
  routes: RouteRecord[];
  schedules: TransportationSchedule[];
  fares: FareRecord[];
  terminals: TerminalRecord[];
}

export interface DatasetBundle {
  municipalities: Municipality[];
  transportationTypes: TransportationType[];
  transportRecords: TransportRecordsBundle;
  faqs: FAQRecord[];
  dataSources: DataSource[];
  datasetVersion: DatasetVersion;
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  severity: ValidationSeverity;
  /** Dot/bracket path such as `routes[3].operator_id`. Never includes PII. */
  path: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  issues: ValidationIssue[];
  counts: {
    municipalities: number;
    transportationTypes: number;
    operators: number;
    routes: number;
    schedules: number;
    fares: number;
    terminals: number;
    faqs: number;
    dataSources: number;
  };
}

export class DatasetValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const errors = issues.filter((issue) => issue.severity === 'error');
    const shown = errors.slice(0, 25);
    const lines = shown.map(
      (issue) => `  - ${issue.path}: ${issue.message}`
    );
    const more =
      errors.length > shown.length
        ? `\n  ...and ${errors.length - shown.length} more error(s)`
        : '';
    super(
      `TranspoGuide dataset validation failed with ${errors.length} error(s):\n${lines.join('\n')}${more}`
    );
    this.name = 'DatasetValidationError';
    this.issues = issues;
  }
}

function collectZodIssues<T>(
  collection: string,
  schema: ZodType<T>,
  items: unknown[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  items.forEach((item, index) => {
    const result = schema.safeParse(item);
    if (result.success) return;
    for (const zodIssue of result.error.issues) {
      const field = zodIssue.path.length > 0 ? `.${zodIssue.path.join('.')}` : '';
      issues.push({
        severity: 'error',
        path: `${collection}[${index}]${field}`,
        message: zodIssue.message,
      });
    }
  });
  return issues;
}

function checkDuplicateIds(
  collection: string,
  items: Array<Record<string, unknown>>,
  idField: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Map<string, number>();
  items.forEach((item, index) => {
    const id = item[idField];
    if (typeof id !== 'string' || id.length === 0) return;
    const firstIndex = seen.get(id);
    if (firstIndex === undefined) {
      seen.set(id, index);
      return;
    }
    issues.push({
      severity: 'error',
      path: `${collection}[${index}].${idField}`,
      message: `Duplicate identifier "${id}" (first seen at ${collection}[${firstIndex}])`,
    });
  });
  return issues;
}

interface ReferenceCheck {
  collection: string;
  index: number;
  value: string | null | undefined;
  field: string;
  target: Set<string>;
  targetName: string;
  required?: boolean;
}

function checkReference(check: ReferenceCheck): ValidationIssue | null {
  const { collection, index, value, field, target, targetName, required = true } = check;
  if (value === null || value === undefined) {
    return required
      ? {
          severity: 'error',
          path: `${collection}[${index}].${field}`,
          message: `Missing reference to ${targetName}`,
        }
      : null;
  }
  if (!target.has(value)) {
    return {
      severity: 'error',
      path: `${collection}[${index}].${field}`,
      message: `Broken foreign key "${value}" — no matching ${targetName} record`,
    };
  }
  return null;
}

/**
 * Validate a complete dataset bundle.
 *
 * Errors are blocking (the app refuses to start). Warnings are reported for
 * review but do not block. Diagnostics contain identifiers only, never
 * personal or secret data.
 */
export function validateDatasets(bundle: DatasetBundle): ValidationReport {
  const issues: ValidationIssue[] = [];
  const { municipalities, transportationTypes, transportRecords, faqs, dataSources } = bundle;
  const { operators, routes, schedules, fares, terminals } = transportRecords;

  issues.push(...collectZodIssues('dataSources', dataSourceSchema, dataSources));
  issues.push(...collectZodIssues('municipalities', municipalitySchema, municipalities));
  issues.push(
    ...collectZodIssues('transportationTypes', transportationTypeSchema, transportationTypes)
  );
  issues.push(...collectZodIssues('operators', operatorSchema, operators));
  issues.push(...collectZodIssues('routes', routeSchema, routes));
  issues.push(...collectZodIssues('schedules', scheduleSchema, schedules));
  issues.push(...collectZodIssues('fares', fareSchema, fares));
  issues.push(...collectZodIssues('terminals', terminalSchema, terminals));
  issues.push(...collectZodIssues('faqs', faqSchema, faqs));
  issues.push(...collectZodIssues('datasetVersion', datasetVersionSchema, [bundle.datasetVersion]));

  const asRecords = (items: unknown[]) => items as Array<Record<string, unknown>>;
  issues.push(...checkDuplicateIds('municipalities', asRecords(municipalities), 'municipality_id'));
  issues.push(
    ...checkDuplicateIds('transportationTypes', asRecords(transportationTypes), 'transportation_type_id')
  );
  issues.push(...checkDuplicateIds('operators', asRecords(operators), 'operator_id'));
  issues.push(...checkDuplicateIds('routes', asRecords(routes), 'route_id'));
  issues.push(...checkDuplicateIds('schedules', asRecords(schedules), 'schedule_id'));
  issues.push(...checkDuplicateIds('fares', asRecords(fares), 'fare_id'));
  issues.push(...checkDuplicateIds('terminals', asRecords(terminals), 'terminal_id'));
  issues.push(...checkDuplicateIds('faqs', asRecords(faqs), 'faq_id'));
  issues.push(...checkDuplicateIds('dataSources', asRecords(dataSources), 'source_id'));

  const municipalityIds = new Set(municipalities.map((m) => m.municipality_id));
  const typeIds = new Set(transportationTypes.map((t) => t.transportation_type_id));
  const operatorIds = new Set(operators.map((o) => o.operator_id));
  const routeIds = new Set(routes.map((r) => r.route_id));
  const terminalIds = new Set(terminals.map((t) => t.terminal_id));
  const sourceIds = new Set(dataSources.map((s) => s.source_id));

  municipalities.forEach((m, index) => {
    const issue = checkReference({
      collection: 'municipalities',
      index,
      value: m.source_id,
      field: 'source_id',
      target: sourceIds,
      targetName: 'dataSources',
    });
    if (issue) issues.push(issue);

    if ((m.latitude === null) !== (m.longitude === null)) {
      issues.push({
        severity: 'warning',
        path: `municipalities[${index}]`,
        message: 'Only one of latitude/longitude is present; coordinates must be collected as a pair',
      });
    }
  });

  operators.forEach((o, index) => {
    const issue = checkReference({
      collection: 'operators',
      index,
      value: o.transportation_type_id,
      field: 'transportation_type_id',
      target: typeIds,
      targetName: 'transportationTypes',
    });
    if (issue) issues.push(issue);
  });

  routes.forEach((route, index) => {
    const refs: Array<[string, string, Set<string>, string]> = [
      ['origin_municipality_id', route.origin_municipality_id, municipalityIds, 'municipalities'],
      ['destination_municipality_id', route.destination_municipality_id, municipalityIds, 'municipalities'],
      ['transportation_type_id', route.transportation_type_id, typeIds, 'transportationTypes'],
      ['operator_id', route.operator_id, operatorIds, 'operators'],
      ['source_id', route.source_id, sourceIds, 'dataSources'],
    ];
    for (const [field, value, target, targetName] of refs) {
      const issue = checkReference({
        collection: 'routes',
        index,
        value,
        field,
        target,
        targetName,
      });
      if (issue) issues.push(issue);
    }

    route.stops.forEach((stop, stopIndex) => {
      const issue = checkReference({
        collection: 'routes',
        index,
        value: stop.municipality_id,
        field: `stops[${stopIndex}].municipality_id`,
        target: municipalityIds,
        targetName: 'municipalities',
        required: false,
      });
      if (issue) issues.push(issue);
    });

    const isSelfRoute = route.origin_municipality_id === route.destination_municipality_id;
    if (isSelfRoute && route.direction !== 'intra_municipality') {
      issues.push({
        severity: 'error',
        path: `routes[${index}].direction`,
        message:
          'Self-route (origin equals destination) must be declared "intra_municipality" so it is never treated as an invalid inter-municipal record',
      });
    }
    if (!isSelfRoute && route.direction === 'intra_municipality') {
      issues.push({
        severity: 'error',
        path: `routes[${index}].direction`,
        message: 'direction "intra_municipality" requires identical origin and destination',
      });
    }

    const first = route.stops[0];
    const last = route.stops[route.stops.length - 1];
    if (first?.kind !== 'origin') {
      issues.push({
        severity: 'error',
        path: `routes[${index}].stops[0].kind`,
        message: 'First stop must be of kind "origin"',
      });
    }
    if (last?.kind !== 'destination') {
      issues.push({
        severity: 'error',
        path: `routes[${index}].stops[${route.stops.length - 1}].kind`,
        message: 'Last stop must be of kind "destination"',
      });
    }
    const sequences = route.stops.map((s) => s.sequence);
    const ordered = sequences.every((seq, i) => i === 0 || seq > sequences[i - 1]);
    if (!ordered) {
      issues.push({
        severity: 'error',
        path: `routes[${index}].stops`,
        message: 'Stop sequences must be strictly increasing',
      });
    }

    const dimensions = [
      ['corridor', route.verification.corridor],
      ['operational', route.verification.operational],
      ['tariff', route.verification.tariff],
    ] as const;
    for (const [name, dimension] of dimensions) {
      if (dimension.status === 'Verified' && dimension.evidence.source_id === null) {
        issues.push({
          severity: 'warning',
          path: `routes[${index}].verification.${name}`,
          message: 'Marked Verified without an evidence source_id',
        });
      }
    }
  });

  schedules.forEach((schedule, index) => {
    const routeIssue = checkReference({
      collection: 'schedules',
      index,
      value: schedule.route_id,
      field: 'route_id',
      target: routeIds,
      targetName: 'routes',
    });
    if (routeIssue) issues.push(routeIssue);
    const operatorIssue = checkReference({
      collection: 'schedules',
      index,
      value: schedule.operator_id,
      field: 'operator_id',
      target: operatorIds,
      targetName: 'operators',
    });
    if (operatorIssue) issues.push(operatorIssue);

    const route = routes.find((r) => r.route_id === schedule.route_id);
    if (route && Boolean(route.is_sample_demo) !== Boolean(schedule.is_sample_demo)) {
      issues.push({
        severity: 'warning',
        path: `schedules[${index}].is_sample_demo`,
        message: `Demo flag does not match route ${route.route_id}`,
      });
    }
  });

  fares.forEach((fare, index) => {
    const routeIssue = checkReference({
      collection: 'fares',
      index,
      value: fare.route_id,
      field: 'route_id',
      target: routeIds,
      targetName: 'routes',
    });
    if (routeIssue) issues.push(routeIssue);
    const operatorIssue = checkReference({
      collection: 'fares',
      index,
      value: fare.operator_id,
      field: 'operator_id',
      target: operatorIds,
      targetName: 'operators',
    });
    if (operatorIssue) issues.push(operatorIssue);
    const sourceIssue = checkReference({
      collection: 'fares',
      index,
      value: fare.source_id,
      field: 'source_id',
      target: sourceIds,
      targetName: 'dataSources',
      required: false,
    });
    if (sourceIssue) issues.push(sourceIssue);

    if (fare.amount !== null && fare.currency === null) {
      issues.push({
        severity: 'warning',
        path: `fares[${index}].currency`,
        message: 'Numeric amount present without a currency',
      });
    }

    const route = routes.find((r) => r.route_id === fare.route_id);
    if (route && Boolean(route.is_sample_demo) !== Boolean(fare.is_sample_demo)) {
      issues.push({
        severity: 'warning',
        path: `fares[${index}].is_sample_demo`,
        message: `Demo flag does not match route ${route.route_id}`,
      });
    }
  });

  terminals.forEach((terminal, index) => {
    const refs: Array<[string, string, Set<string>, string]> = [
      ['municipality_id', terminal.municipality_id, municipalityIds, 'municipalities'],
      ['transportation_type_id', terminal.transportation_type_id, typeIds, 'transportationTypes'],
      ['source_id', terminal.source_id, sourceIds, 'dataSources'],
    ];
    for (const [field, value, target, targetName] of refs) {
      const issue = checkReference({
        collection: 'terminals',
        index,
        value,
        field,
        target,
        targetName,
      });
      if (issue) issues.push(issue);
    }
    if ((terminal.latitude === null) !== (terminal.longitude === null)) {
      issues.push({
        severity: 'warning',
        path: `terminals[${index}]`,
        message: 'Only one of latitude/longitude is present; coordinates must be collected as a pair',
      });
    }
  });

  faqs.forEach((faq, index) => {
    const sourceIssue = checkReference({
      collection: 'faqs',
      index,
      value: faq.source_id,
      field: 'source_id',
      target: sourceIds,
      targetName: 'dataSources',
    });
    if (sourceIssue) issues.push(sourceIssue);

    const optionalRefs: Array<[string, string | null | undefined, Set<string>, string]> = [
      ['municipality_id', faq.municipality_id, municipalityIds, 'municipalities'],
      ['related_route_id', faq.related_route_id, routeIds, 'routes'],
      ['related_terminal_id', faq.related_terminal_id, terminalIds, 'terminals'],
    ];
    for (const [field, value, target, targetName] of optionalRefs) {
      const issue = checkReference({
        collection: 'faqs',
        index,
        value,
        field,
        target,
        targetName,
        required: false,
      });
      if (issue) issues.push(issue);
    }
  });

  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    counts: {
      municipalities: municipalities.length,
      transportationTypes: transportationTypes.length,
      operators: operators.length,
      routes: routes.length,
      schedules: schedules.length,
      fares: fares.length,
      terminals: terminals.length,
      faqs: faqs.length,
      dataSources: dataSources.length,
    },
  };
}

/** Throws a DatasetValidationError when any blocking error exists. */
export function assertValidDatasets(bundle: DatasetBundle): ValidationReport {
  const report = validateDatasets(bundle);
  if (!report.ok) {
    throw new DatasetValidationError(report.issues);
  }
  return report;
}
