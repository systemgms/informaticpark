# Resultados contra producción (2026-10-13)

Corrida de E1 a E4 contra el despliegue real (frontend `parqueinformatico.com`,
backend en Vercel `/api`, base de datos Supabase). No son comparables
directamente con las corridas locales de `../`: aquí hay red real, serverless
y la base remota.

| Escenario | Peticiones | p95 (ms) | Error | Throughput (req/s) |
|---|---|---|---|---|
| E1 (1 usuario) | 73 | 441.90 | 0.00 % | 0.57 |
| E2 (10 usuarios) | 709 | 438.36 | 0.28 % | 5.42 |
| E3 (50 usuarios) | 4111 | 278.51 | 37.44 % | 25.92 |
| E4 (20 usuarios, 5 min) | 3577 | 289.26 | 25.58 % | 11.57 |

## Observaciones

- E1 y E2 miden la API real sin incidencias relevantes. En E2,
  `assets_stats` llegó a p95 de 2472.94 ms (posible arranque en frío de la
  función serverless) y cruzó el umbral del escenario.
- **E3 y E4 no son válidos como medición de capacidad de la API.** Sus errores
  (37.44 % y 25.58 %) los produce la protección DDoS automática de Vercel, no
  el backend.

## Causa de los errores en E3 y E4 (verificada)

- Una sonda de 70 peticiones secuenciales a `GET /api/public/assets` con un
  `X-Forwarded-For` distinto en cada una devolvió 34 respuestas 200 y 36
  respuestas **403**, ninguna 429.
- Las respuestas 403 traen `server: Vercel`, `x-vercel-mitigated: challenge` y
  un cuerpo HTML "Vercel Security Checkpoint". El backend no genera ese
  cuerpo, por lo que el throttler de NestJS (que respondería 429) no
  interviene.
- El log de Firewall de Vercel registra una **System Rule** con acción
  `challenge` sobre la IP del cliente k6, con 38 peticiones y una duración de
  10 minutos (15:59 a 16:09 del 2026-10-13).
- Se descarta la hipótesis inicial de que Vercel reemplazaba el
  `X-Forwarded-For`: el bloqueo no es por el throttler de la aplicación.

## Limitación

Vercel desafía a una IP que envía ráfagas rápidas y sostenidas. E3 (50
usuarios, ~26 req/s) y E4 desde una sola máquina entran en ese patrón. En el
plan gratuito la regla del sistema no se puede desactivar y las reglas de
bypass por IP requieren Pro. Para medir 50 usuarios simultáneos en producción
haría falta un plan Pro con bypass, o generar la carga desde varias IP.

Los valores de capacidad (E3, E4) del capítulo IV se toman de las corridas
locales de `../`. Los de producción (E1, E2) se reportan como referencia con
red real, serverless y base remota.

Detalle por endpoint en los `e*.md` de esta carpeta.
