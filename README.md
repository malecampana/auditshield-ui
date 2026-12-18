# AuditShield UI

Prototipo frontend de **auditoría, cumplimiento y riesgo de datos** desarrollado con HTML, CSS moderno y JavaScript sin dependencias. Pensado para demostrar criterios de revisión de datasets, priorización de hallazgos y reportes listos para presentar.

## Qué incluye
- **Panel de KPIs y Risk Score:** resumen visual de exposición, PII detectada y controles.
- **Buscador y filtros en vivo:** filtrado por texto, severidad y estado con panel lateral (*drawer*) de detalle.
- **Validador CSV / PII en el navegador:** lectura local (sin backend) con detección de separador (`,` o `;`), celdas vacías, emails, DNI, filas desalineadas y cálculo ponderado de *Risk Score*.
- **CSS moderno:** custom properties (`light` / `dark`), `Grid`, `@container`, `:has()` para selección/validación visual y `@media print` para exportar a PDF.
- **Exportación CSV:** descarga de hallazgos visibles o seleccionados.

## Cómo probarlo en local
Abrí `index.html` en el navegador o levantá un servidor estático:

```bash
python -m http.server 8080
