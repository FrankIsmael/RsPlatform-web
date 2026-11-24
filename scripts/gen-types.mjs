// Regenera types/api.d.ts desde el OpenAPI del API (URL o ruta de archivo).
import { spawnSync } from 'node:child_process';

const source = process.env.OPENAPI_URL || 'http://localhost:3001/api-json';
const result = spawnSync(
  'pnpm',
  ['exec', 'openapi-typescript', source, '-o', 'types/api.d.ts'],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
