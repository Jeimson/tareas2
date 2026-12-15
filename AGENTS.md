# Contexto del Proyecto — Gestión de Tareas (`tareas2`)

Este archivo conserva el contexto de arquitectura, diseño y reglas de trabajo del proyecto para continuar el desarrollo desde cualquier PC con **Antigravity**.

## Reglas de Trabajo Obligatorias
1. **Siempre probar primero en testing (local):** Cualquier cambio debe desarrollarse, verificarse (`npm run typecheck`, `npm run build`, `npm test`) y mostrarse en local (`http://localhost:3000`) antes de desplegar.
2. **Aprobación explícita antes de producción:** **Nunca** ejecutar `netlify deploy --prod` sin autorización explícita del usuario.
3. **Sin dependencias innecesarias:** No instalar librerías externas si se puede resolver con React, Tailwind CSS v4, SVGs inline o módulos nativos de Node.js (`node:crypto`, `node:fs/promises`, `node:test`).
4. **Conservar ambas interfaces intactas:** No alterar el diseño visual original de **Material Design 3** al modificar o ampliar **Shadcn Admin UI** (y viceversa), salvo petición explícita.

## Stack Tecnológico
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript estricto
- **Estilos:** Tailwind CSS v4 (`src/app/globals.css` para M3 + `src/app/shadcn-theme.css` aislado bajo `.sm-shell` para Shadcn Admin)
- **Fuentes (`next/font/google` en `src/app/layout.tsx`):** `Outfit` + `Plus Jakarta Sans` (M3) e `Inter` + `Manrope` (Shadcn)
- **Persistencia:** Archivo JSON local `data/tasks.json` en desarrollo/pruebas (`TASKS_FILE_PATH`) y almacenamiento persistente en la nube **`@netlify/blobs`** (`store: "gestion-de-tareas"`, `consistency: "strong"`) en producción sobre Netlify (`src/lib/tasks-store.ts`).
- **Pruebas:** `node:test` nativo en `tests/api.test.mjs` (`npm test`).

## Autenticación y Usuarios
- Cookie firmada `HttpOnly` HMAC-SHA256 (`flujo_diario_session`), lógica en `src/lib/auth.ts` y endpoints:
  - `POST /api/auth/login`
  - `POST /api/auth/logout`
  - `GET /api/auth/me`
- Usuarios configurados:
  - `Jeimson` / `1234`
  - `Luz` / `1234`

## API REST de Tareas
- `GET /api/tasks` (filtros opcionales `category` y `status=pending|completed|all`)
- `POST /api/tasks`
- `GET /api/tasks/[id]`
- `PATCH /api/tasks/[id]`
- `DELETE /api/tasks/[id]`
- Tipos compartidos en `src/types/task.ts` (`category`: `personal | trabajo | casa`, `priority`: `alta | media | baja`, `dueDate`: `YYYY-MM-DD`, `dueTime`: `HH:MM`). Validación centralizada en `src/lib/task-validation.ts`.

## Interfaces Implementadas (Dual UI)
Controladas desde `src/components/AppShell.tsx` con persistencia en `localStorage` (`ui_style`: `"m3"` | `"shadcn"`) y modo oscuro/claro (`theme`: `"dark"` | `"light"`):

1. **Material Design 3 (Original):**
   - `src/components/LoginScreen.tsx`, `src/components/TaskManager.tsx`, `src/components/StatsHeader.tsx`, `src/components/TaskForm.tsx`, `src/components/TaskCard.tsx`.
2. **Shadcn Admin UI (basada en `C:\PROYECTOS_REACT\sm`):**
   - `src/components/shadcn/ShadcnLoginScreen.tsx`, `src/components/shadcn/ShadcnTaskDashboard.tsx`, `src/components/shadcn/ShadcnFacetedFilter.tsx`, `src/components/shadcn/ShadcnDashboardCharts.tsx`, `src/components/shadcn/ShadcnCalendarView.tsx`, `src/components/shadcn/ShadcnTablePagination.tsx`, `src/app/shadcn-theme.css`.
   - Subtítulo de marca: **Más Productivo y Proactivo** (visible únicamente en el header del menú principal); headers alineados en `h-16`.
   - Menú izquierdo con tamaño de letra `+2pt` (`text-sm` / `13px`), colapsable a barra de íconos (`w-16`) en pantallas `>= 1024px`, botones `Dashboard`, `Ver Tareas` y `Calendario`, y secciones colapsables con íconos (`Por período`, `Estado`, `Categorías`) expandidas por defecto con animación tipo `CollapsibleContent`.
   - **Dashboard:** KPIs superiores (`text-[28px]`), 3 gráficos (barras por mes + pie por categoría totales/completadas/pendientes + líneas estilo *Traffic Overview* a ancho completo por semana con selector de semana) y listado de **tareas creadas en el día en curso**.
   - **Ver Tareas:** listado completo paginado (`ShadcnTablePagination`) con barra de búsqueda y 4 filtros desplegables estilo Users (`Período`, `Categoría`, `Estado`, `Prioridad`) y total de resultados a la derecha; **Estado** y **Prioridad** con badges `outline` estilo Users Status en tabla, modal de detalle y drawer de creación/edición; botón de tema `variant="shadcn"` unificado con el header y botón flotante solo-ícono `+` abajo a la derecha.
   - Sección **Calendario** interactivo (modos `Mes y día` y `Día y hora`), filas completadas con fondo gris muy claro (`--sm-completed-row`).
   - Categorías con colores claros sólidos, texto blanco e íconos consistentes en filtros, creación/edición, tabla y menú: Personal (`#9b72f8`), Trabajo (`#4f94f8`), Casa (`#2ec290`).

### Componentes Compartidos Clave
- `src/components/InterfaceSwitcher.tsx`: botón **solo-ícono** en ambos headers unificados (estructura de referencia del header M3 respetando el estilo de cada interfaz).
- `src/components/CalendarTimePicker.tsx`: selector visual tipo **Calendar Time** usado para crear y editar tareas en ambas interfaces.
- `src/components/TaskDetailModal.tsx`: vista de detalle completo al hacer clic en una tarea, con botón **Editar tarea** (con ícono) y opción para volver a marcar una tarea completada como **no realizada**.
- `src/components/FeedbackModal.tsx`: modal centrado con botón **Aceptar** (ícono verde al guardar/editar, ícono rojo al eliminar).
- `src/lib/use-animated-modal.ts`: hook de transiciones suaves de **apertura y cierre** aplicado a todos los modales y drawers en ambas interfaces.
- `src/lib/task-dates.ts`: helpers de fecha y filtros por período (**Día**, **Semana**, **Mes**, **Todas**), disponibles tanto en el menú como en la pantalla principal.

## Personalizaciones Incluidas en el Repositorio
- **MCP Context7 (nivel de proyecto):** `.agents/plugins/context7/`
- **Skill de diseño:** `.agents/skills/frontend-design/`
- **Subagentes personalizados:** `.opencode/agents/{frontend,backend,testing}.md`

## Comandos y Despliegue (Netlify)
- Desarrollo local: `npm run dev`
- Verificaciones: `npm run typecheck`, `npm run build`, `npm test`
- **Netlify (Producción):**
  - Proyecto: `gestion-de-tareas-889` (equipo `ICODE`)
  - URL: https://gestion-de-tareas-889.netlify.app
  - En una PC nueva: `netlify login` -> `netlify link` (seleccionar `gestion-de-tareas-889`).
  - Publicar (solo con aprobación del usuario): `netlify deploy --prod`
