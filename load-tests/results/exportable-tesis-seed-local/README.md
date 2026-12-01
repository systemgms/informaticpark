# Exportación de resultados OE3

Carpeta generada a partir de la corrida local de E1 a E4 (`load-tests/`).

| Archivo | Uso |
|---|---|
| `capitulo-iv-resultados-rendimiento.md` | Texto y tabla resumen listos para el capítulo IV |
| `resumen-escenarios.csv` | Tabla resumen para Excel, hojas de cálculo o gráficas |
| `e1-individual.md` ... `e4-sostenida.md` | Tablas por escenario y por endpoint |
| `json/` | Resumen crudo de k6 por escenario (fuente de los números) |

Los números de la tabla resumen se calcularon desde `json/` con `jq`. Son los mismos valores que aparecen en las tablas `.md`.
