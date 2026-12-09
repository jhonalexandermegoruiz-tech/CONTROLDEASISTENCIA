# Project memory

## Product intent & audience

- Sistema de gestión escolar (calificaciones de aulas/alumnos), en español.
- Usuarios manejan calificaciones por bimestre (1°–4°) y necesitan reportes en Excel diferenciados: por bimestre individual y anual (los 4 bimestres en columnas, suma total, promedio anual y nota en letra).
- La pantalla de "Reportes" es el punto de acceso a las exportaciones: Reporte por Bimestre, Reporte Anual, Reporte Completo, y Reporte de Faltas y Disciplina.

## Brand personality & voice

- Español, terminología escolar del contexto: "bimestre", "aula", "calificaciones", "importar" (usado para descargar/exportar Excel según el usuario).
- Copys de UI breves y funcionales, enfocados en acciones de importación/exportación.

## Visual design & UX direction

- Vite + React + Tailwind, iconos Lucide; JSX y hooks; alias `@/` para imports (ver `.bolt/prompt`).
- Botones de acción estilizados con el sistema de diseño existente (no hay variante "warning"; usar estilos estándar).
- Cada aula se exporta como hoja separada dentro del Excel.
- Flujo de exportación por bimestre incluye un selector del bimestre (1°–4°) antes de descargar.

## Decisions, constraints & rationale

- La importación/exportación se dividió en dos reportes distintos (decisión explícita del usuario): "Importar Bimestre" (solo notas de ese bimestre) e "Importar Año" (4 bimestres en columnas + total + promedio + nota en letra), porque antes todo se sumaba en un solo Excel.
- Mantener los reportes existentes (Completo, Faltas y Disciplina) junto a los nuevos.
- Sin paquetes extra para UI/iconos/temas salvo necesidad real (ver `.bolt/prompt`).

## Open questions & assumptions

- Se asume que el año escolar tiene 4 bimestres.
- "Importar" del usuario se interpreta como exportar/descargar Excel; aclarar si también espera funcionalidad de carga/ingreso de datos desde Excel.
- No confirmado si el reporte anual debe permitir filtrar por aula o abarcar todas.