# Resultados de las pruebas de rendimiento (OE3)

Se ejecutaron los escenarios E1 a E4 de la Tabla 3.14.1 contra el backend en modo producción, conectado a una copia local de la base de datos de producción (153 activos y 46 custodios). Cada iteración simula un administrador autenticado que recorre el dashboard: estadísticas, listado paginado, búsqueda, detalle de activo, activos de un custodio y catálogo público. Los escenarios se ejecutaron de forma secuencial.

## Tabla resumen

| Escenario | Usuarios concurrentes | Duración (s) | Peticiones | Throughput (req/s) | Latencia promedio (ms) | Latencia p95 (ms) | Latencia máxima (ms) | Tasa de error (%) | Checks exitosos (%) |
|---|---|---|---|---|---|---|---|---|---|
| E1 | 1 | 122 | 85 | 0,70 | 7,61 | 13,82 | 68,27 | 0,00 | 100,00 |
| E2 | 10 | 129 | 841 | 6,50 | 4,83 | 8,84 | 55,07 | 0,00 | 100,00 |
| E3 | 50 | 157 | 4 633 | 29,45 | 4,23 | 8,31 | 55,13 | 0,00 | 100,00 |
| E4 | 20 (5 min sostenidos) | 309 | 4 051 | 13,11 | 4,36 | 8,27 | 60,55 | 0,00 | 100,00 |

## Interpretación

- **Éxito:** ninguno de los 4 escenarios presentó errores HTTP; la tasa de error fue 0 % y todas las verificaciones (checks) se cumplieron.
- **Latencia:** el p95 se mantuvo entre 8,3 y 13,8 ms. E1 tiene el p95 más alto por tener solo 85 peticiones; la muestra es pequeña.
- **Escalabilidad:** al pasar de 1 a 50 usuarios concurrentes, el throughput aumentó de 0,70 a 29,45 req/s sin degradación de la latencia p95.
- **Disponibilidad (E4):** durante 5 minutos con 20 usuarios, el sistema respondió todas las peticiones sin errores.
- **Limitaciones:** las pruebas se ejecutaron en una sola máquina, donde k6, PostgreSQL y el backend comparten CPU y red de loopback. Por ello, las latencias son optimistas frente a un despliegue con red real. El arranque en frío no se mide en local. La base es una copia local de producción; las búsquedas usaron el término `Computador`.

## Detalle por endpoint

Las tablas por endpoint de cada escenario están en `e1-individual.md`, `e2-carga-ligera.md`, `e3-carga-moderada.md` y `e4-sostenida.md` de esta carpeta.
