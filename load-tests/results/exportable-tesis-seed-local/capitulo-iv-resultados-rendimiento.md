# Resultados de las pruebas de rendimiento (OE3)

Se ejecutaron los escenarios E1 a E4 de la Tabla 3.14.1 contra el backend en modo producción y una base de datos PostgreSQL local con 154 activos y 47 custodios. Cada iteración simula un administrador autenticado que recorre el dashboard: estadísticas, listado paginado, búsqueda, detalle de activo, activos de un custodio y catálogo público. Los escenarios se ejecutaron de forma secuencial.

## Tabla resumen

| Escenario | Usuarios concurrentes | Duración (s) | Peticiones | Throughput (req/s) | Latencia promedio (ms) | Latencia p95 (ms) | Latencia máxima (ms) | Tasa de error (%) | Checks exitosos (%) |
|---|---|---|---|---|---|---|---|---|---|
| E1 | 1 | 127 | 85 | 0,67 | 6,44 | 12,42 | 48,49 | 0,00 | 100,00 |
| E2 | 10 | 128 | 829 | 6,45 | 3,52 | 7,09 | 52,19 | 0,00 | 100,00 |
| E3 | 50 | 158 | 4 645 | 29,40 | 3,16 | 6,46 | 55,35 | 0,00 | 100,00 |
| E4 | 20 (5 min sostenidos) | 310 | 4 033 | 13,03 | 3,94 | 7,76 | 52,69 | 0,00 | 100,00 |

## Interpretación

- **Éxito:** ninguno de los 4 escenarios presentó errores HTTP; la tasa de error fue 0 % y todas las verificaciones (checks) se cumplieron.
- **Latencia:** el p95 se mantuvo entre 6,5 y 12,4 ms. La latencia de E1 (12,42 ms) es mayor que la de E2, lo que se atribuye al arranque de la primera conexión en una muestra de solo 85 peticiones.
- **Escalabilidad:** al pasar de 1 a 50 usuarios concurrentes, el throughput aumentó de 0,67 a 29,40 req/s sin degradación de la latencia p95.
- **Disponibilidad (E4):** durante 5 minutos con 20 usuarios, el sistema respondió todas las peticiones sin errores.
- **Limitaciones:** las pruebas se ejecutaron en una sola máquina, donde k6, PostgreSQL y el backend comparten CPU y red de loopback. Por ello, las latencias son optimistas frente a un despliegue con red real. El arranque en frío no se mide en local.

## Detalle por endpoint

Las tablas por endpoint de cada escenario están en `e1-individual.md`, `e2-carga-ligera.md`, `e3-carga-moderada.md` y `e4-sostenida.md` de esta carpeta.
