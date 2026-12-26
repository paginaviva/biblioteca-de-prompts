# Registro de cambios

Todas las versiones publicadas de la aplicación se registran en este archivo. La versión vigente se toma de `package.json` y de la etiqueta publicada en GitHub; este documento recoge las notas de cada versión.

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
