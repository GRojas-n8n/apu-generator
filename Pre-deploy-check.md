# Pre-deploy Checklist — APU Generator

> Seguir en orden. No subir nada al servidor hasta completar la sección "Local".
> Dos escenarios al final: **Instancia cliente** o **Dashboard maestro (Germán)**.

---

## LOCAL — antes de tocar el servidor

### Código

- [ ] Rama `main` sin cambios sin commitear:
  ```
  git status
  ```
  Esperado: `nothing to commit, working tree clean`

- [ ] Todos los tests pasando:
  ```
  npx jest
  ```
  Esperado: **128 passed, 0 failed**

### Build SSG

- [ ] `.env.local` tiene `NEXT_PUBLIC_API_URL` apuntando a la URL real del servidor:
  ```
  NEXT_PUBLIC_API_URL=https://tu-dominio.com/api
  ```

- [ ] Build limpio:
  ```
  npm run build
  ```
  Esperado: 10 páginas estáticas (`/`, `/login`, `/dashboard`, `/catalogo`, `/proyectos`, `/proyectos/nuevo`, `/proyecto`, `/master`, `/404`), 0 errores.

- [ ] La carpeta `out/` fue generada y contiene `index.html`

---

## SERVIDOR — Base de datos (Hostinger)

- [ ] Crear base de datos MySQL en **Hostinger panel → Bases de datos → MySQL Databases**
- [ ] Anotar credenciales: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`
- [ ] Importar `schema.sql` completo via **phpMyAdmin → Importar**
- [ ] Verificar que estas tablas existen tras el import:
  - MVP: `empresas`, `usuarios`, `insumos_materiales`, `insumos_mano_obra`, `insumos_maquinaria`, `proyectos`, `conceptos` (con columna `error_ia`), `detalle_concepto`, `sobrecosto_config`, `actividad`, `sync_log`
  - V2: `clientes`, `pagos_clientes`, `licencia_log`

- [ ] **Cambiar contraseña del admin demo** — el schema inserta `admin@demo.com` / `password`:
  ```sql
  UPDATE usuarios
  SET password_hash = '$2y$12$<hash_generado>'
  WHERE email = 'admin@demo.com';
  ```
  Generar hash: `php -r "echo password_hash('nueva_contraseña', PASSWORD_BCRYPT);"`

---

## SERVIDOR — Variables de entorno

Crear `.env.local` en la misma carpeta que `api/` en el servidor (o setear como variables de entorno en Hostinger).

### Siempre requeridas

```dotenv
DB_HOST=localhost
DB_NAME=nombre_de_tu_bd
DB_USER=usuario_bd
DB_PASS=contraseña_bd

JWT_SECRET=<clave-aleatoria-minimo-32-chars>
```

> **CRÍTICO:** El JWT_SECRET por defecto en el código es `apu-generator-dev-secret-change-in-prod`.
> Si no se cambia, cualquier persona puede fabricar tokens válidos.
> Generar con: `php -r "echo bin2hex(random_bytes(32));"`

```dotenv
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=anthropic/claude-haiku-4-5-20251001
```

### Solo en instalaciones cliente (V2)

```dotenv
LICENCIA_SERVIDOR=https://dashboard.german.com/api/licencia/verificar
TOKEN_CLIENTE=<token de 64 chars entregado por Germán al registrar este cliente>
```

> Si estas variables no están configuradas, la verificación de licencia se omite (instalación standalone).

### Solo en el dashboard maestro (V2)

```dotenv
TELEGRAM_BOT_TOKEN=<token del bot @BotFather>
TELEGRAM_CHAT_ID=<tu chat_id — obtener con @userinfobot>
```

---

## SERVIDOR — Subida de archivos

### Estructura esperada en Hostinger

```
public_html/
├── index.html           ← contenido de out/
├── _next/               ← contenido de out/
├── login/
├── dashboard/
├── master/
├── catalogo/
├── proyectos/
├── proyecto/
├── 404/
└── api/
    ├── .htaccess        ← CRÍTICO: no omitir, habilita CORS y URLs limpias
    ├── config.php
    ├── lib/
    │   ├── jwt.php
    │   ├── ia.php
    │   ├── licencia.php
    │   └── actividad.php
    ├── auth/
    ├── empresa/
    ├── insumos/
    ├── proyectos/
    ├── master/
    ├── licencia/
    ├── actividad.php
    ├── chat.php
    └── sync.php
```

### Pasos de subida

- [ ] Subir el **contenido** de `out/` a la raíz de `public_html/`
  - No subir la carpeta `out/` como carpeta — subir su *contenido*
  - Via FTP/SFTP o File Manager de Hostinger

- [ ] Subir la carpeta `api/` → `public_html/api/`

- [ ] Verificar que `api/.htaccess` fue subido (los clientes FTP a veces omiten archivos de punto):
  ```
  HEAD https://tu-dominio.com/api/auth/login
  ```
  Debe devolver `405` (método no permitido), no `404`. Si devuelve `404`, el `.htaccess` o el RewriteEngine no están funcionando.

- [ ] Verificar permisos:
  - Carpetas `api/` y subcarpetas → `755`
  - Archivos `.php` y `.htaccess` → `644`
  - El servidor necesita poder **escribir** en `api/` para crear `api/.licencia_cache.json`. Si falla, dar `chmod 775` a la carpeta `api/`.

---

## VERIFICACIÓN POST-DEPLOY

### API

- [ ] `GET https://tu-dominio.com/api/empresa/branding` devuelve JSON (no un error PHP)

### Flujo completo

- [ ] Login con `admin@demo.com` + contraseña nueva → redirige a `/dashboard`
- [ ] Dashboard carga (proyectos y catálogo)
- [ ] `/catalogo` lista materiales (confirma que `insumos_materiales` tiene datos)
- [ ] Crear proyecto nuevo (`/proyectos/nuevo`) cargando un Excel de prueba
- [ ] Procesar con IA al menos 1 concepto (confirma `OPENROUTER_API_KEY` activa)
- [ ] Editar un ítem del detalle → Guardar cambios
- [ ] Validar el concepto → badge verde
- [ ] Exportar **PDF** → descarga con leyenda "Propuesta base — requiere validación de ingeniero responsable" al pie
- [ ] Exportar **Excel** → descarga `.xlsx`
- [ ] Chat flotante → responde pregunta sobre el proyecto

### Flujo offline

- [ ] Abrir un proyecto, activar **modo avión** en el dispositivo
- [ ] Recargar la página → datos siguen visibles (desde caché localStorage)
- [ ] Reconectar → aparece banner de sincronización y desaparece al terminar

---

## V2 — Dashboard maestro (checklist adicional)

Aplicar **solo si** este servidor es el panel de control de Germán.

- [ ] Crear usuario `master_admin` en la BD:
  ```sql
  INSERT INTO usuarios (id, empresa_id, email, password_hash, nombre, rol)
  VALUES (
    'REPLACE_CON_UUID', 'REPLACE_CON_EMPRESA_ID',
    'german@tudominio.com', 'REPLACE_CON_HASH', 'Germán Rojas', 'master_admin'
  );
  ```

- [ ] `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` configurados en `.env.local`

- [ ] Probar notificación manualmente:
  ```
  php api/master/cron-notificaciones.php
  ```
  Esperado: `[CRON] Notificación enviada correctamente.` + mensaje llega a Telegram.
  Si no hay clientes aún: `[CRON] Sin alertas urgentes — envío omitido.` (igualmente envía el resumen).

- [ ] Configurar cron job en Hostinger (**Herramientas → Tareas programadas**):
  ```
  0 13 * * *   php /home/usuario/public_html/api/master/cron-notificaciones.php
  ```
  _(13:00 UTC = 07:00 CDMX horario de verano | en invierno usar 14:00 UTC)_

- [ ] Verificar que `/master` carga el dashboard de clientes
- [ ] Registrar un cliente de prueba → el token aparece una sola vez en pantalla → copiar y guardar
- [ ] Probar suspender / reactivar el cliente de prueba
- [ ] Eliminar el cliente de prueba

---

## V2 — Instancia cliente (checklist adicional)

Aplicar **solo si** este servidor es una instalación para un cliente de renta.

- [ ] `LICENCIA_SERVIDOR` y `TOKEN_CLIENTE` configurados en `.env.local`
- [ ] El dashboard maestro de Germán tiene este cliente registrado con ese mismo token
- [ ] Verificar que el login funciona (caché debe quedar en `api/.licencia_cache.json`)
- [ ] Verificar bloqueo: cambiar temporalmente `TOKEN_CLIENTE` a un valor inválido → el login debe devolver 403 "Licencia inactiva"
- [ ] Restaurar el token correcto → login vuelve a funcionar

---

## Rollback

Si algo falla después de subir:

1. Re-subir el `out/` anterior (guardado en el commit previo)
2. La BD no cambia por el frontend (riesgo solo en el import inicial de `schema.sql`)
3. Si el import del schema dejó tablas incompletas:
   ```sql
   DROP TABLE IF EXISTS licencia_log, pagos_clientes, clientes;
   -- corregir y re-importar solo las tablas V2
   ```
4. Para revertir cambios PHP: re-subir los archivos del commit anterior

---

## Para deploys subsiguientes (actualizaciones)

- [ ] Revisar si `schema.sql` cambió desde el último deploy → aplicar solo las sentencias `ALTER TABLE` / `CREATE TABLE` nuevas (no re-importar todo)
- [ ] Re-ejecutar build local antes de subir
- [ ] No sobreescribir `.env.local` del servidor al hacer rsync (excluirlo explícitamente)

---

_Última actualización: 2026-06-17_
