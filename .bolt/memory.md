# Project memory

## Product intent & audience

- Sistema de gestión escolar (calificaciones de aulas/alumnos), en español.
- Usuarios manejan calificaciones por bimestre (1°–4°) y necesitan reportes en Excel diferenciados: por bimestre individual y anual (4 bimestres en columnas, suma total, promedio anual y nota en letra).
- La pantalla de "Reportes" accede a exportaciones: Reporte por Bimestre, Reporte Anual, Reporte Completo, y Reporte de Faltas y Disciplina.
- El Dashboard incluye un "Panel de Alertas" que muestra alumnos en riesgo (nota C / rojo).

## Brand personality & voice

- Español, terminología escolar del contexto: "bimestre", "aula", "grado", "sección", "calificaciones".
- El usuario dice "importar" para referirse a descargar/exportar Excel.
- Copys de UI breves y funcionales, orientados a acciones.

## Visual design & UX direction

- Vite + React + Tailwind, iconos Lucide; JSX y hooks; alias `@/` (ver `.bolt/prompt`).
- Botones de acción con el sistema de diseño existente (no hay variante "warning").
- Panel de Alertas: debajo de las tarjetas resumen, lista completa de alumnos con nota C ordenada por grado y sección (puntaje, nota letra y aula visibles); botón de descarga de Excel visible solo si hay alumnos en riesgo.
- Excel exportado: una hoja por grado, solo grados que tienen alumnos en rojo (grados sin riesgo se omiten); dentro de cada hoja alumnos en orden con sección, grado, puntaje y nota letra.

## Decisions, constraints & rationale

- Reportes de Excel divididos en dos: "Importar Bimestre" (solo notas de ese bimestre) e "Importar Año" (4 bimestres + total + promedio + nota en letra), para evitar que todo se sumara en un solo Excel.
- Panel de Alertas ampliado: lista de alumnos con nota C + botón para descargar Excel segmentado por grado (hoja por grado, solo grados con alumnos en rojo).
- Mantener reportes existentes (Completo, Faltas y Disciplina).
- Sin paquetes extra de UI/iconos/temas salvo necesidad real (ver `.bolt/prompt`).

## Open questions & assumptions

- Se asume año escolar de 4 bimestres.
- "Importar" se interpreta como exportar/descargar Excel; aclarar si también espera carga de datos desde Excel.
- No confirmado si el reporte anual debe filtrar por aula o abarcar todas.
- Sin confirmar qué umbral exacto define "nota C" / alumno en rojo, ni si la lista del Panel de Alertas debe incluir otros niveles de alerta.