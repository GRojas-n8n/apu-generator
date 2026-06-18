# CLAUDE.md — APU Generator

## Stack técnico
- **Frontend:** Next.js SSG (output: 'export') + Tailwind CSS v4 + Chart.js + jsPDF
- **Backend:** PHP nativo (MySQLi/PDO) en /api/
- **Base de datos:** MySQL nativo Hostinger (sin PostgreSQL local)
- **IA:** API OpenRouter (LLM) vía curl PHP
- **Offline:** localStorage + sincronización UUID + ON DUPLICATE KEY UPDATE
- **Auth:** JWT manual (api/lib/jwt.php, sin Composer)

## Convenciones
- **Nombres:** camelCase en JS/TS, snake_case en BD, kebab-case en URLs
- **Commits:** conventional commits (feat:, fix:, test:, docs:)
- **Branch:** {tipo}/{descripcion}
- **UUID como PK** en todas las tablas (PHP: `bin2hex(random_bytes(16))`)

## Estructura
```
├── out/                     ← build SSG
├── pages/                   ← Next.js páginas
│   ├── index.js
│   ├── login.js
│   ├── dashboard.js
│   ├── proyecto/[id].js
│   └── ...
├── components/              ← componentes React
├── api/                     ← PHP backend
│   ├── config.php
│   ├── lib/jwt.php
│   ├── auth/login.php
│   ├── insumos/
│   ├── conceptos/
│   ├── sync.php
│   └── .htaccess
├── specs/                   ← specs SDD
├── e2e/                     ← Playwright tests
├── schema.sql               ← BD completa
└── package.json
```

## Reglas para Claude Code

1. **TDD obligatorio** — test antes que código, test debe fallar primero
2. **Sin Composer** — JWT helper y PhpSpreadsheet manual (descargar e incluir)
3. **Sin html2canvas** — jsPDF puro vectorial
4. **UUID como PK** en todas las tablas
5. **.env.local** con NEXT_PUBLIC_API_URL antes del build
6. **SSG build** con `output: 'export'`, nada de getServerSideProps
7. **CORS en .htaccess** — permitir Authorization header
8. **Sin modificar estructura del catálogo original** (claves, descripciones, unidades)
9. **Leyenda obligatoria** en PDF/export: "Propuesta base — requiere validación de ingeniero responsable"
10. **No sugerir porcentajes de sobrecosto** — el usuario los ingresa manualmente

## Testing
- Unit: Jest + Supertest (funciones puras y helpers)
- Integration: Jest + endpoints reales
- E2E: Playwright contra URL real (Hostinger)

## Comandos clave
```bash
npm run dev                  # desarrollo local (frontend solo)
npm run build                # build SSG → out/
npx playwright test          # tests E2E
# subir: copiar out/ → public_html/, api/ → api/