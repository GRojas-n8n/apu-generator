# V2 — Sistema de licenciamiento y control de rentas

> Cada cliente tiene su propia instalación independiente del APU Generator.
> El dashboard maestro de Germán controla quién paga, cuántas licencias y cuándo vence.

## Arquitectura

```
┌──────────────────────────────────────────────┐
│         Dashboard Maestro (Germán)           │
│  (hosting propio, accesible solo para ti)    │
│                                              │
│  - Clientes: lista de quien está rentando    │
│  - Licencias: cuántas por cliente            │
│  - Pagos: renta mensual + costo por licencia │
│  - Estados: activo / próximo a vencer /      │
│    vencido / suspendido                      │
│  - Notificaciones de caducidad               │
│  - Bloquear / Desbloquear remotamente        │
└──────────┬───────────────────────────────────┘
           │ (vía API REST / licencia.php)
           ▼
┌──────────────────────────────────────────────┐
│    Instancia del Cliente (Hostinger suyo)    │
│                                              │
│  archivo: api/lib/licencia.php               │
│  - Verifica contra el dashboard maestro      │
│  - Si licencia activa → funciona normal      │
│  - Si licencia vencida → pantalla bloqueo    │
│  - Si licencia suspendida → pantalla bloqueo │
└──────────────────────────────────────────────┘
```

## Módulo V2-01 — Dashboard maestro de rentas

**Propósito:** Panel exclusivo para Germán donde controla todos los clientes que rentan el sistema.

### Funcionalidad

- **Lista de clientes** con:
  - Nombre del cliente / empresa
  - Instancia (URL donde está instalado, ej: cliente1.apugenerator.com)
  - Licencias contratadas (número)
  - Fecha de inicio de renta
  - Fecha de vencimiento
  - Estatus: 🟢 Activo, 🟡 Próximo a vencer (≤30d), 🔴 Vencido, ⚫ Suspendido
  - Renta mensual ($)
  - Costo por licencia ($)
  - Total mensual estimado

- **Acciones por cliente:**
  - **Registrar nuevo:** nombre, URL instancia, licencias, renta, vencimiento
  - **Renovar:** actualizar fecha de vencimiento
  - **Suspender:** bloquea la instancia del cliente remotamente
  - **Reactivar:** desbloquea la instancia
  - **Cambiar licencias:** aumentar/disminuir número de licencias
  - **Historial de pagos:** registro manual de cada pago recibido

- **Notificaciones:**
  - 🟡 Clientes con vencimiento en ≤30 días
  - 🔴 Clientes con vencimiento en ≤7 días
  - 🔴 Clientes vencidos (bloqueados automáticamente)

- **Reportes:**
  - Ingreso mensual proyectado (suma de todas las rentas activas)
  - Ingreso real (pagos confirmados)
  - Clientes activos vs suspendidos
  - Exportación a Excel

### Endpoints

| Método | Ruta | Propósito |
|---|---|---|
| GET | /api/master/clientes | Lista todos los clientes |
| POST | /api/master/clientes | Registrar nuevo cliente |
| GET | /api/master/clientes/:id | Detalle de un cliente |
| PUT | /api/master/clientes/:id/renovar | Renovar/actualizar vencimiento |
| PUT | /api/master/clientes/:id/suspender | Suspender (bloquea su instancia) |
| PUT | /api/master/clientes/:id/reactivar | Reactivar (desbloquea) |
| PUT | /api/master/clientes/:id/licencias | Cambiar número de licencias |
| POST | /api/master/clientes/:id/pagos | Registrar pago recibido |
| GET | /api/master/reporte/ingresos | Reporte de ingresos |

### Esquema BD (Dashboard Maestro)

```sql
CREATE TABLE clientes (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  instancia_url VARCHAR(500) NOT NULL,  -- URL donde está instalado
  licencias INT NOT NULL DEFAULT 1,
  renta_mensual DECIMAL(10,2) NOT NULL,
  costo_licencia DECIMAL(10,2) NOT NULL DEFAULT 0,
  fecha_inicio DATE NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  estatus ENUM('activo', 'proximo_vencer', 'vencido', 'suspendido') DEFAULT 'activo',
  token_licencia CHAR(64) NOT NULL,    -- token único que su instancia usa para autenticarse
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pagos_clientes (
  id CHAR(36) PRIMARY KEY,
  cliente_id CHAR(36) NOT NULL REFERENCES clientes(id),
  monto DECIMAL(10,2) NOT NULL,
  concepto VARCHAR(255),               -- "Renta jun 2026", "Licencias extra", etc.
  fecha_pago DATE NOT NULL,
  metodo_pago VARCHAR(50),             -- transferencia, efectivo, tarjeta
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE licencia_log (
  id CHAR(36) PRIMARY KEY,
  cliente_id CHAR(36) NOT NULL REFERENCES clientes(id),
  accion ENUM('creada', 'renovada', 'suspendida', 'reactivada', 'licencias_cambiadas') NOT NULL,
  detalle TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Cálculo de precio al cliente final

```
Cobro mensual al cliente = renta_mensual + (licencias × costo_licencia)

Ejemplo:
  Renta mensual base:    $3,000
  5 licencias × $200:    $1,000
  Total al cliente:      $4,000/mes
```

### Casos borde

- **Cliente sin pagos registrados:** estatus "activo" igual (el pago se registra manual)
- **Dashboard sin clientes:** mostrar "Registra tu primer cliente" con botón de acción
- **Suspender cliente ya suspendido:** mostrar "Ya está suspendido"
- **Vencimiento en el pasado pero estatus activo:** cambiar automáticamente a "vencido" y bloquear
- **Cambio de licencias en medio del mes:** prorratear para el siguiente cobro

---

## Módulo V2-02 — Cliente de licencia (vive en cada instancia)

**Propósito:** Cada instalación del APU Generator tiene un archivo que verifica su licencia contra el dashboard maestro.

### Implementación

```php
<?php
// api/lib/licencia.php
// Este archivo vive en CADA instancia del cliente

define('LICENCIA_SERVIDOR', 'https://dashboard.german.com/api/licencia/verificar');
define('TOKEN_CLIENTE', 'abc123...');  // token único por cliente

function verificarLicencia() {
  $ch = curl_init(LICENCIA_SERVIDOR);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode([
      'token' => TOKEN_CLIENTE,
      'instancia' => $_SERVER['HTTP_HOST'],
      'version' => '1.0'
    ]),
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_TIMEOUT => 5,
  ]);

  $res = curl_exec($ch);
  $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);

  if ($http !== 200) return false;

  $data = json_decode($res, true);
  return $data['valida'] === true;  // true = licencia activa
}
```

### Endpoints en el dashboard maestro

```php
// api/licencia/verificar.php (en el dashboard maestro)
// Recibe: { token, instancia, version }
// Responde: { valida: true/false, vence: "2026-12-31", cliente: "Nombre" }

$input = json_decode(file_get_contents('php://input'), true);

$cliente = query("SELECT id, estatus, fecha_vencimiento FROM clientes
                  WHERE token_licencia = ? AND instancia_url LIKE ?",
                  [$input['token'], '%' . $input['instancia'] . '%']);

if (!$cliente || $cliente['estatus'] !== 'activo') {
  die(json_encode(['valida' => false]));
}

die(json_encode([
  'valida' => true,
  'vence' => $cliente['fecha_vencimiento'],
  'cliente' => $cliente['nombre']
]));
```

### Cuándo se ejecuta la verificación

- **No en cada request** (sería lento y dependiente de internet)
- Se ejecuta:
  1. Al hacer login (si la licencia no es válida → redirige a pantalla de bloqueo)
  2. Cada 24 horas (vía cron interno de la instancia)
  3. En el dashboard maestro, al hacer clic en "Verificar estado" de un cliente

### Pantalla de bloqueo

```
┌─────────────────────────────────────────┐
│                                         │
│            ⚠️  Sistema Bloqueado        │
│                                         │
│   Esta instalación del APU Generator    │
│   no tiene una licencia activa.         │
│                                         │
│   Contacta a tu proveedor para          │
│   renovar tu suscripción.               │
│                                         │
│   Email: cobros@tudominio.com           │
│                                         │
│   [Intentar de nuevo]                   │
│                                         │
└─────────────────────────────────────────┘
```

### Casos borde

- **Sin internet en la instancia:** la verificación falla por timeout, el sistema permite acceso normal (grace period de 7 días)
- **Dashboard maestro caído:** mismo comportamiento — grace period
- **Token inválido:** el servidor responde `{ valida: false }`, la instancia se bloquea
- **Cliente cambia de dominio:** actualizar `instancia_url` en el dashboard maestro, el token sigue siendo el mismo
- **Licencia recién renovada:** la siguiente verificación (login o cron 24h) desbloquea automáticamente

---

## Módulo V2-03 — Notificaciones automáticas

**Propósito:** Alertar a Germán sobre vencimientos y cambios de estado.

### Implementación

- **Cron diario** en el dashboard maestro (07:00 CDMX)
  1. Consulta clientes con `fecha_vencimiento` en ≤30 días
  2. Agrupa por rango: ≤7 días (🔴), 8-30 días (🟡)
  3. Envía resumen por Telegram

### Formato de notificación

```
💰 APU Generator — Estado de rentas

🔴 Vencen pronto (≤7 días):
  - Constructora XYZ — vence en 3 días ($4,000/mes)
  - Ing. Pérez — vence mañana ($3,200/mes)

🟡 Vencen este mes (≤30 días):
  - Despacho García — vence en 18 días ($5,500/mes)

🔴 Vencidos:
  - Obras del Sur — vence hace 5 días ($3,000/mes) ⚠️

💰 Ingreso mensual proyectado: $15,700
💰 Clientes activos: 4 | Suspendidos: 1
```

---

## Precio V2 (adicional a V1)

| Concepto | Pago único |
|---|---|
| Dashboard maestro de rentas + licenciamiento | +$15,000 MXN (sobre V1) |
| O incluido en renta mensual V1 | Sin costo extra |

**Nota:** El dashboard maestro puede vivir en tu VPS Hetzner o en Hostinger. Es independiente de las instancias de los clientes.