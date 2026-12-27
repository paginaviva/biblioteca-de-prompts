# Registro de cambios

Todas las versiones publicadas de la aplicación se registran en este archivo. La versión vigente se toma de `package.json` y de la etiqueta publicada en GitHub; este documento recoge las notas de cada versión.

## [2.1.1] — 2026-12-27

### Corregido

- `update_prompt` y las actualizaciones parciales de prompts conservan las relaciones de muchos a muchos (etiquetas, categorías, plataformas, clientes o proyectos, casos de uso y sugerencias de modelo) cuando sus campos no se envían. Una lista vacía o `categoryId: null` las limpia explícitamente.

## [2.1.0] — 2026-12-27

Versión con las mejoras de interfaz, capturas, integración MCP y permisos por usuario de los Sprints 02 a 05.

### Añadido

- Modo «Más usados» y paginación configurable (10, 20, 30, 40 y 50 elementos; valor predeterminado 20).
- Estrella de favoritos al inicio del título en las vistas Lista y Más usados, y ruta `PATCH /api/prompts/[id]/favorite`.
- Columna unificada «Edición»/«Edit» con acciones de copiar y editar.
- Servidor MCP remoto en `/api/mcp` (Streamable HTTP) con las herramientas `create_prompt`, `search_prompts`, `get_prompt`, `update_prompt`, `delete_prompt` y `list_taxonomies`.
- Token general de acceso MCP con hash SHA-256, correo administrador vinculado, gestión desde el perfil y valor mostrado una única vez.
- Permisos por usuario `mcpAccess` y `restApiAccess` gestionados desde la pestaña Usuarios.
- Limitación de peticiones MCP en PostgreSQL (80 por minuto y 300 por 5 minutos por token y dirección IP), auditoría y estadísticas de uso.
- Sección `#capturas` en la web estática y ocho capturas WebP en la galería y los manuales de usuario.
- Insignia de versión dinámica, selector de idioma con bandera y sección GitHub con atribución en la web estática.

### Cambiado

- Marca visible «Prompt Library» en inglés y «Biblioteca de Prompts» en español; repositorio renombrado a `paginaviva/prompt-library`.
- Capa de dominio compartida en `lib/prompts/` con validación de catálogos, búsqueda, paginación y control de acceso; Zod actualizado a 4.
- Títulos y denominaciones de modos y columnas localizados en inglés y español.
- `GET /api/version` y pie del menú lateral toman la versión de `package.json` como fuente única.

### Seguridad

- Autenticación MCP mediante `Authorization: Bearer <token>` y cabecera `X-MCP-Email`, con comprobación de token habilitado, correo vinculado, usuario activo y permiso `mcpAccess`.
- Las operaciones y errores MCP se auditan sin registrar valores de token ni contenido de prompts.
- Protección del último administrador activo también frente a la desactivación de su acceso a la API REST.

### Compatibilidad

- Despliegue compatible con Vercel Hobby con Fluid Compute: hasta 300 segundos por función, 2 GB de memoria y 4,5 MB por petición y respuesta.

## [2.0.0] — 2026-12-26

Primera versión numerada de la aplicación con el sistema `Major.Minor.Patch`.

### Añadido

- Fuente única de versión en `package.json`, expuesta en la interfaz y en la ruta técnica `/api/version`.
- Elemento visible de versión en el menú lateral.
- Procedimiento de numeración, etiquetado y publicación documentado en los manuales del desarrollador.
- Pruebas de la lógica de versión y de la ruta técnica.

### Contenido de la versión

- Gestión de prompts por usuario: creación, edición, borrado, duplicado, favoritos, búsqueda y filtros combinados.
- Categorías jerárquicas de dos niveles, etiquetas, plataformas, casos de uso, clientes o proyectos, modelos sugeridos y catálogos de tipo, estado e idioma.
- Exportación e importación en JSON (formato 2.0 y compatibilidad con 1.0).
- Autenticación con credenciales, roles, bloqueo por intentos fallidos, revocación de sesiones y gestión de usuarios administradores.
- Prompts compartidos en solo lectura, preferencias de interfaz por cuenta e interfaz en inglés británico y español de España.
