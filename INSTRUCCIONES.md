# INSTRUCCIONES — APU Generator

> Instrucciones para Claude Code. Stack, estructura y reglas de implementación.

## Stack técnico

- **Frontend:** Next.js SSG (output: 'export') + Tailwind CSS v4 + Chart.js + jsPDF
- **Backend:** PHP nativo (MySQLi/PDO) en /api/
- **Base de datos:** MySQL (Hostinger nativo)
- **Autenticación:** JWT (api/lib/jwt.php)
- **IA:** API de LLM vía curl PHP (OpenRouter o similar)
- **Exportación XLSX:** PhpSpreadsheet
- **Offline:** localStorage + sincronización UUID

## Estructura del proyecto

```
apu-generator/
├── out/                    ← Next.js SSG build
├── public_html/
│   ├── _next/              ← estático de Next.js
│   ├── index.html
│   └── ...
├── api/
│   ├── config.php          ← credenciales BD + JWT secret
│   ├── lib/
│   │   ├── jwt.php         ← JWT helper (sin Composer)
│   │   ├── db.php          ← conexión MySQLi/PDO
│   │   └── ia.php          ← wrapper API LLM
│   ├── auth/
│   │   └── login.php
│   ├── insumos/
│   │   ├── listar.php
│   │   ├── crear.php
│   │   ├── importar.php
│   │   └── ...
│   ├── conceptos/
│   │   ├── generar.php     ← llama a IA para un concepto
│   │   ├── procesar-lote.php
│   │   ├── actualizar.php
│   │   └── validar.php
│   ├── proyectos/
│   │   ├── crear.php
│   │   ├── exportar.php    ← XLSX + PDF
│   │   └── exportar-opus.php ← Excel para Opus/Neodata
│   ├── sync.php            ← sincronización offline
│   └── .htaccess           ← CORS + Authorization header
├── specs/                  ← specs SDD
├── CLAUDE.md
├── schema.sql              ← BD completa
├── package.json
└── next.config.js
```

## Reglas de implementación

1. **TDD obligatorio** para cada módulo — test → código
2. **Sin Composer** — JWT helper manual en api/lib/jwt.php
3. **UUID como PK** en todas las tablas
4. **.env.local** con NEXT_PUBLIC_API_URL antes del build
5. **Sin html2canvas** — jsPDF puro vectorial
6. **Chart.js** para gráficas del dashboard
7. **ON DUPLICATE KEY UPDATE** para sincronización offline
8. **CORS configurado** en .htaccess para aceptar solicitudes del frontend

## Implementación de la IA

El archivo `api/lib/ia.php` debe:
1. Recibir el prompt con contexto del concepto y catálogo de insumos
2. Llamar a la API de LLM via curl
3. Parsear el JSON de respuesta
4. Validar que tenga la estructura esperada
5. Devolver materiales, MO, maquinaria, herramienta%
6. Manejar timeouts con reintentos (máx 2)
7. Si la respuesta es inválida, marcar concepto como "error IA" para reproceso

## Orden de implementación (MVP 6 semanas)

| Lote | Módulos | Tiempo |
|---|---|---|
| 1 | M01 Auth + M02 Catálogo insumos + 🔮 búsqueda semántica | Semana 1-2 |
| 2 | M03 Procesamiento IA + 🔮 extracción PDF + contexto regional + 🔮 autoaprendizaje | Semana 2-3 |
| 3 | M04 Edición APU + M05 Sobrecosto + 🔮 validación/sugerencias | Semana 3-4 |
| 4 | M06 Exportación + M07 Dashboard + 🔮 anomalías/resumen IA | Semana 4-5 |
| 5 | M08 Offline + M09 Historial + M10 Chat contextual + QA + deploy | Semana 5-6 |

## Pre-deploy check

- [ ] Login funciona con credenciales reales
- [ ] Subida de Excel procesa catálogo de prueba
- [ ] IA genera estructura para 3 conceptos de ejemplo
- [ ] Edición y validación de conceptos
- [ ] Exportación XLSX, PDF y Opus/Neodata
- [ ] Sin console.log ni errores en DevTools
- [ ] Build SSG sin errores
- [ ] API PHP responde sin errores de sintaxis
- [ ] Offline: guardar y sincronizar