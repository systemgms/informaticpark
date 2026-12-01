# Resultados — Pruebas de carga OE3

Resultados actuales: corrida del 12 de octubre de 2026 sobre una copia local
de la base de datos de producción (153 activos, 46 custodios). Las tablas
por escenario y por endpoint están en `e1-individual.md`,
`e2-carga-ligera.md`, `e3-carga-moderada.md` y `e4-sostenida.md`. El capítulo IV listo para la tesis está en `capitulo-iv-resultados-rendimiento.md` y la tabla en `resumen-escenarios.csv`.

## Entorno

| Componente | Detalle |
|---|---|
| CPU | Intel Core i7-1355U (13th Gen), 12 hilos (`nproc`) |
| RAM | 38 GiB total |
| Sistema operativo | Linux 7.2.5-3-omarchy (x86_64) |
| Bun | 1.3.14 |
| PostgreSQL | 16.14 (contenedor local `informaticpark-db`) |
| Backend | NestJS 11, build de producción (`bun run build` + `node dist/src/main.js`), puerto 4000 |
| k6 | v2.3.0 |
| Datos | Copia local de producción: 153 activos, 46 custodios, 41 ubicaciones, 1 usuario admin |
| Cliente y servidor | La misma máquina (k6, PostgreSQL y el backend comparten CPU y loopback) |

## Resultados por escenario

| Escenario | VUs (pico) | Duración | Peticiones totales | Throughput (req/s) | Latencia promedio (ms) | p95 (ms) | Máx (ms) | Tasa de error % | Errores 5xx | Checks exitosos % |
|---|---|---|---|---|---|---|---|---|---|---|
| E1 — 1 usuario | 1 | 122 s | 85 | 0,70 | 7,61 | 13,82 | 68,27 | 0,00 | 0 | 100,00 |
| E2 — 10 concurrentes | 10 | 129 s | 841 | 6,50 | 4,83 | 8,84 | 55,07 | 0,00 | 0 | 100,00 |
| E3 — 50 concurrentes | 50 | 157 s (20 s rampa + 2 min pico + 10 s bajada) | 4 633 | 29,45 | 4,23 | 8,31 | 55,13 | 0,00 | 0 | 100,00 |
| E4 — 20 usuarios / 5 min | 20 | 309 s | 4 051 | 13,11 | 4,36 | 8,27 | 60,55 | 0,00 | 0 | 100,00 |

Los umbrales de cada script (`http_req_failed`, p95, `checks` y los umbrales
por endpoint) se cumplieron en los cuatro escenarios; los cuatro terminaron
con código 0.

## Latencia p95 por endpoint — E3 (50 concurrentes)

| Endpoint | Peticiones | p95 (ms) | Error % |
|---|---|---|---|
| `GET /assets/stats` | 772 | 6,80 | 0,00 |
| `GET /assets?page=1&limit=20` | 772 | 8,99 | 0,00 |
| `GET /assets?search=Computador` | 772 | 9,71 | 0,00 |
| `GET /assets/:id` | 772 | 7,98 | 0,00 |
| `GET /custodians/:id` (equipos del custodio) | 772 | 7,95 | 0,00 |
| `GET /public/assets?limit=20` | 772 | 7,02 | 0,00 |

## Observaciones

- **Cero errores en los cuatro escenarios**, incluido E3 con 50 usuarios: no
  hubo 5xx ni 429. La estrategia de `X-Forwarded-For` distinto por VU
  (`journey.js#xffForVU`) evita que el throttler global (60 req/min por IP y
  por ruta) trate a los clientes simulados como uno solo.
- **La latencia casi no escala con la concurrencia**: el p95 va de 13,8 ms con
  1 usuario a 8,3 ms con 50. Es un entorno de una sola máquina y el volumen
  de datos es moderado; no debe leerse como el comportamiento en producción con
  latencia de red real.
- **El throughput escala con las VUs** (0,70 → 6,50 → 29,45 req/s de E1 a E3).
  El cuello de botella del script es el "think time" de 1 a 2 s por paso, no la
  capacidad del backend.
- **E4 (20 usuarios, 5 minutos)** mantuvo la latencia y la tasa de error
  estables durante toda la ventana.
- **Cold start (E2)**: no aplica en este entorno. El backend se compiló una vez
  y quedó caliente durante los cuatro escenarios.
- **Configuración, no rendimiento**: `backend/.env` apunta a Supabase, no a la
  base local. Las pruebas usaron la URL local explícita por entorno, sin
  modificar `backend/.env`. El script `start:prod` del backend no coincide con
  la ruta de compilación real (`dist/src/main.js`); se lanzó el compilado
  directamente.

## Corridas anteriores (archivo histórico)

- **Seed sintético `LT`, 12 de octubre** (152 activos + 14 custodios de prueba,
  antes de restaurar la copia de producción): ver
  `exportable-tesis-seed-local/`. E1 p95 12,42 ms; E3 p95 6,46 ms; 0 % de error.
- **Seed sintético `LT`, 26 de septiembre**: las cifras de esa corrida están en
  el historial de git de este archivo. E1 p95 10,11 ms; E3 p95 7,68 ms; 0 % de
  error.

## Limpieza

La copia de producción no se limpia con `cleanup.sql`. Ese script solo borra
las filas `LT` del seed sintético. Para reproducir la corrida, sigue el flujo
de la sección "Base de datos: copia local de producción" de `load-tests/README.md`.
