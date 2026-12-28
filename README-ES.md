# Biblioteca de Prompts

Aplicación web de código abierto para gestionar, organizar y buscar instrucciones (prompts) para inteligencia artificial. Desarrollada con Next.js, Prisma y PostgreSQL.

> 🪧 **Página web del proyecto**: [bprompts.paginaviva.net](https://bprompts.paginaviva.net)

[![Versión](https://img.shields.io/github/v/tag/paginaviva/prompt-library?label=version&sort=semver&color=1e3a8a)](https://github.com/paginaviva/prompt-library/releases)
![Licencia MIT](https://img.shields.io/badge/license-MIT-green)
![Next.js 14](https://img.shields.io/badge/Next.js-14-black)
![React 18](https://img.shields.io/badge/React-18-61dafb)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6)
![Prisma 5 con PostgreSQL](https://img.shields.io/badge/Prisma-5%20%7C%20PostgreSQL-2d3748)
![Node.js 20 o superior](https://img.shields.io/badge/Node.js-20%2B-339933)

---

## Índice

1. [Descripción](#descripción)
2. [Características](#características)
3. [Capturas de pantalla](#capturas-de-pantalla)
4. [Tecnologías](#tecnologías)
5. [Requisitos](#requisitos)
6. [Instalación](#instalación)
7. [Configuración del entorno](#configuración-del-entorno)
8. [Base de datos](#base-de-datos)
9. [Desarrollo](#desarrollo)
10. [Pruebas](#pruebas)
11. [Compilación para producción](#compilación-para-producción)
12. [Despliegue](#despliegue)
13. [Documentación](#documentación)
14. [Créditos y origen](#créditos-y-origen)
15. [Licencia](#licencia)

---

## Descripción

Biblioteca de instrucciones (prompts) para inteligencia artificial: gestión, organización y búsqueda de órdenes para diferentes modelos de IA, basada en Prompt Database. Este repositorio es un tenedor (fork) de [YellowBerry007/prompt-database](https://github.com/YellowBerry007/prompt-database), con crédito a su creador.

La aplicación permite crear, editar y eliminar instrucciones, organizarlas con categorías jerárquicas y etiquetas, filtrarlas y buscarlas por texto completo, copiarlas al portapapeles con un clic, y exportarlas o importarlas en formato JSON.

## Características

- Crear, editar y eliminar instrucciones (prompts)
- Organizar con categorías jerárquicas (hasta dos niveles) y etiquetas
- Filtrar por categoría, etiqueta, plataforma, estado, idioma, clientes, proyectos, casos de uso, sugerencias de modelo y favoritos
- Búsqueda de texto completo en título, descripción y cuerpo
- Seguimiento de uso (contador de usos y fecha del último uso)
- Copiado al portapapeles con un clic
- Duplicar instrucciones
- Marcar como favoritas con una estrella al inicio del título en las vistas Lista y Más usados
- Exportar e importar en formato JSON
- Autenticación de usuarios con NextAuth
- Aislamiento de instrucciones por usuario
- Perfil de usuario con pestañas (cuenta, escritorio, usuarios y MCP para administradores)
- Gestión de usuarios para el rol administrador
- Instrucciones compartidas entre usuarios (vista de solo lectura)
- Modo Más usados y paginación configurable (de 10 a 50 mensajes por página)
- Servidor MCP remoto con herramientas para crear, buscar, consultar, editar y eliminar prompts y listar taxonomías
- Token general de acceso MCP gestionado desde la administración; se muestra una vez y se guarda como hash
- Permisos por usuario para activar o desactivar el uso de MCP y de API REST
- Interfaz multilingüe con selector de idioma (español e inglés)
- Interfaz moderna con TailwindCSS y shadcn/ui

## Capturas de pantalla

Las capturas muestran la interfaz de la aplicación en inglés y se reutilizan en las versiones española e inglesa. La lista y las descripciones están documentadas en [screenshots/lista-de-capturas.md](screenshots/lista-de-capturas.md).

### Pantalla principal

![Listado de prompts con búsqueda y filtros](screenshots/pantalla-principal.webp)

### Formulario de creación y edición

![Formulario de creación y edición de un prompt](screenshots/pantalla-formulario.webp)

### Detalle de un prompt

![Detalle de un prompt con botón de copiar](screenshots/pantalla-detalle.webp)

### Categorías

![Gestión de categorías jerárquicas](screenshots/pantalla-categorias.webp)

### Etiquetas

![Gestión de etiquetas](screenshots/pantalla-etiquetas.webp)

### Perfil de usuario

![Perfil de usuario con pestañas](screenshots/pantalla-perfil.webp)

### Administración de usuarios

![Gestión de usuarios para administradores](screenshots/pantalla-administracion.webp)

### Selector de idioma

![Selector de idioma de la interfaz](screenshots/pantalla-idiomas.webp)

## Tecnologías

- **Marco de trabajo**: Next.js 14 (App Router)
- **Lenguaje**: TypeScript
- **Estilos**: TailwindCSS
- **Componentes de interfaz**: shadcn/ui
- **Base de datos**: PostgreSQL
- **Mapeo objeto-relacional**: Prisma
- **Autenticación**: NextAuth
- **Validación**: Zod 4
- **MCP**: mcp-handler y @modelcontextprotocol/server (Streamable HTTP)
- **Pruebas**: Jest
- **Traducciones**: next-intl

## Requisitos

- Node.js versión 20 o superior
- npm, yarn o pnpm como gestor de paquetes
- Base de datos PostgreSQL (por ejemplo, Neon)
- Cuenta de Vercel para el despliegue

## Instalación

1. Clonar el repositorio:

```bash
git clone https://github.com/paginaviva/prompt-library.git
cd prompt-library
```

2. Instalar las dependencias:

```bash
npm install
# o
yarn install
# o
pnpm install
```

3. Configurar las variables de entorno (ver [Configuración del entorno](#configuración-del-entorno)).

## Configuración del entorno

Copiar el archivo de ejemplo y completar los valores:

```bash
cp .env.example .env
```

Las variables principales son:

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión a la base de datos PostgreSQL |
| `DATABASE_URL_UNPOOLED` | Cadena de conexión sin agrupación de conexiones (para migraciones) |
| `AUTH_SECRET` | Secreto de sesión de NextAuth |
| `AUTH_URL` | Dirección pública de la aplicación |
| `SEED_ADMIN_PASSWORD` | Contraseña del usuario administrador de la semilla |
| `SEED_USER_PASSWORD` | Contraseña del usuario de ejemplo de la semilla |
| `NEXT_PUBLIC_BASE_PATH` | Ruta base para despliegues en subcarpeta (vacía por defecto) |

> ⚠️ **Importante**: el archivo `.env` contiene credenciales reales y no debe publicarse nunca. Solo se versiona el archivo `.env.example`.

## Base de datos

```bash
# Generar el cliente de Prisma
npm run db:generate

# Aplicar las migraciones
npm run db:migrate

# (Opcional) Sembrar la base de datos con datos de ejemplo
npm run db:seed
```

## Desarrollo

Iniciar el servidor de desarrollo:

```bash
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000) en el navegador.

## Pruebas

```bash
npm test
```

Pruebas en modo de vigilancia:

```bash
npm run test:watch
```

## Compilación para producción

```bash
npm run build
npm start
```

## Despliegue

La aplicación se despliega en producción en Vercel con una base de datos PostgreSQL gestionada en Neon.

1. Configurar las variables de entorno en el panel de Vercel (Proyecto → Configuración → Variables de entorno)
2. Conectar el repositorio `paginaviva/prompt-library`
3. Desplegar desde la rama principal

El detalle completo del procedimiento está en el [manual del desarrollador e instalador](manuales/manual-del-desarrollador.md).

## Documentación

| Documento | Descripción | Idiomas |
|---|---|---|
| [Manual de usuario](manuales/manual-de-usuario.md) | Guía de uso completa de la aplicación | Español |
| [Manual de usuario (inglés)](manuales/manual-de-usuario-en.md) | Guía de uso completa de la aplicación | Inglés |
| [Manual del desarrollador e instalador](manuales/manual-del-desarrollador.md) | Guía técnica de instalación, configuración y despliegue | Español |
| [Manual del desarrollador e instalador (inglés)](manuales/manual-del-desarrollador-en.md) | Guía técnica de instalación, configuración y despliegue | Inglés |

## Créditos y origen

Este proyecto es un tenedor (fork) de [YellowBerry007/prompt-database](https://github.com/YellowBerry007/prompt-database), creado por **Berry @ Yellowgrape**. El desarrollo posterior ha sido realizado por la organización [PáginaVIVA](https://github.com/paginaviva).

- Repositorio original: [github.com/YellowBerry007/prompt-database](https://github.com/YellowBerry007/prompt-database)
- Tenedor: [github.com/paginaviva/prompt-library](https://github.com/paginaviva/prompt-library)
- Página web: [bprompts.paginaviva.net](https://bprompts.paginaviva.net)

## Licencia

Este proyecto se publica bajo la licencia MIT. El código original de `YellowBerry007/prompt-database` conserva los derechos de su autor.
