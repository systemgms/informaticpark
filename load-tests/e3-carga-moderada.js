// E3 — 20 usuarios concurrentes (mm1 §3.14, revisado). 400 iteraciones fijas
// repartidas entre 20 VUs (shared-iterations): 400 x 6 peticiones + 1 login
// de setup = 2 401 peticiones. Criterio: p95 < 1 000 ms, errores < 1 %.
import { login, runJourney, xffForVU } from './journey.js';
import { buildHandleSummary, buildEndpointThresholds } from './summary.js';

export const options = {
  scenarios: {
    e3_carga_moderada: {
      executor: 'shared-iterations',
      vus: 20,
      iterations: 400,
      maxDuration: '10m',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    checks: ['rate>0.99'],
    ...buildEndpointThresholds(1000, 0.01),
  },
};

export function setup() {
  const token = login(xffForVU(1));
  if (!token) {
    throw new Error('Setup login failed: no accessToken returned. Is the backend up and seeded?');
  }
  return { token };
}

export default function (data) {
  runJourney(data.token, __VU);
}

export const handleSummary = buildHandleSummary('e3-carga-moderada');
