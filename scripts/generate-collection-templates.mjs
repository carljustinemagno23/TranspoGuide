#!/usr/bin/env node
/**
 * Regenerates the geographic data-collection templates from the current
 * datasets. Blank coordinate/contact cells are intentional: they are the
 * fieldwork checklist, not missing values to be guessed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(import.meta.url), '../..');
const dataDir = path.join(root, 'src/data');
const outDir = path.join(root, 'docs/data-collection');

const municipalities = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'municipalities.json'), 'utf8')
);
const records = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'transportRecords.json'), 'utf8')
);

fs.mkdirSync(outDir, { recursive: true });

const csv = (rows) =>
  `${rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')}\n`;

const municipalityRows = [
  [
    'municipality_id',
    'municipality_name',
    'district_zone',
    'poblacion_barangay',
    'latitude',
    'longitude',
    'coordinate_source',
    'verified_by',
    'verified_on',
  ],
  ...municipalities.map((m) => [
    m.municipality_id,
    m.municipality_name,
    m.district_zone,
    m.poblacion_barangay ?? '',
    '',
    '',
    '',
    '',
    '',
  ]),
];

const terminalRows = [
  [
    'terminal_id',
    'terminal_name',
    'municipality_id',
    'address_or_location',
    'barangay',
    'latitude',
    'longitude',
    'contact_phone',
    'contact_email',
    'office_hours',
    'source_id',
    'verified_by',
    'verified_on',
  ],
  ...records.terminals.map((t) => [
    t.terminal_id,
    t.terminal_name,
    t.municipality_id,
    t.address_or_location,
    t.barangay ?? '',
    '',
    '',
    '',
    '',
    '',
    t.source_id,
    '',
    '',
  ]),
];

const withTerminal = new Set(records.terminals.map((t) => t.municipality_id));
const missingTerminalRows = [
  [
    'municipality_id',
    'municipality_name',
    'district_zone',
    'candidate_locations_to_survey',
    'notes',
  ],
  ...municipalities
    .filter((m) => !withTerminal.has(m.municipality_id))
    .map((m) => [
      m.municipality_id,
      m.municipality_name,
      m.district_zone,
      'Public market / poblacion highway stop / municipal transport terminal',
      'No terminal record exists. Survey on site; do not infer an address.',
    ]),
];

fs.writeFileSync(path.join(outDir, 'municipality-coordinates.csv'), csv(municipalityRows));
fs.writeFileSync(path.join(outDir, 'terminal-coordinates.csv'), csv(terminalRows));
fs.writeFileSync(path.join(outDir, 'missing-terminals.csv'), csv(missingTerminalRows));

console.log(
  `Templates written: ${municipalities.length} municipalities, ` +
    `${records.terminals.length} terminals, ` +
    `${missingTerminalRows.length - 1} municipalities without a terminal record.`
);
