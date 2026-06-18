# Spec — APU Generator

> v1.0 — MVP (4-6 semanas)

## Principio de diseño — Minimalista, limpio, marca blanca

El sistema se ve como propio del cliente. Sin marcas del desarrollador visibles.

- **Colores:** Neutros + un color de acento configurable por empresa desde BD (`empresas.color_primario`)
- **Logo:** Cada empresa sube el suyo (`empresas.logo_url`). Aparece en login y cabecera.
- **Nombre del sistema:** Configurable (`empresas.sistema_nombre`). El footer dice "Generado con [Nombre]" donde el cliente pone el suyo.
- **Sin referencias externas:** Cero logos, marcas o textos de MÁS Impulso Digital visibles para el usuario final.
- **Implementación:** El frontend inyecta variables CSS dinámicas desde el perfil al login: `--color-primario`, `--logo-url`, `--sistema-nombre`.

## Módulo 01 — Autenticación y multi-tenant

**Propósito:** Login seguro por empresa, cada empresa con sus propios insumos y proyectos.

### Endpoints

| Método | Ruta | Propósito |
|---|---|---|
| POST | /api/auth/login | Login con email + password |
| GET | /api/auth/me | Perfil del usuario autenticado |
| POST | /api/auth/logout | Cerrar sesión |

### Rol especial: master_admin

Además de los roles de empresa (`admin`, `analista`, `residente`), existe el rol `master_admin` que pertenece a la empresa "MÁS Impulso Digital" (empresa_id = 'master' o fijo). Este rol:

- Ve todas las empresas registradas en el sistema
- Gestiona suscripciones (crear, renovar, bloquear, desbloquear) — V2
- No tiene acceso a los datos de APU de las empresas (aislamiento total)
- Accede al dashboard maestro de control

### Flujo

1. Usuario ingresa credenciales
2. Sistema valida contra BD (bcrypt)
3. Devuelve JWT con payload: `{ user_id, empresa_id, rol, nombre }`
4. Frontend almacena en localStorage, lo envía en header `Authorization: Bearer <token>`

### Esquema BD

```sql
CREATE TABLE empresas (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  logo_url VARCHAR(500),
  color_primario VARCHAR(7) DEFAULT '#1e293b',
  sistema_nombre VARCHAR(100) DEFAULT 'APU Generator',
  fecha_vencimiento DATE,           -- V2: control de suscripción
  estatus ENUM('activa','bloqueada','suspendida') DEFAULT 'activa',  -- V2
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE usuarios (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  rol ENUM('master_admin', 'admin', 'analista', 'residente') NOT NULL DEFAULT 'analista',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Casos borde

- **401 sin token:** redirigir a login con mensaje "Sesión expirada"
- **Token expirado:** detectar en API response (401), frontend limpia localStorage y redirige
- **Multi-tenant:** toda consulta SQL filtra por `WHERE empresa_id = ?`
- **Rollos duplicados:** al registrar, verificar email único antes de insertar
- **BD vacía:** mostrar pantalla de registro del primer admin

---

## Módulo 02 — Catálogo de insumos (base de conocimiento)

**Propósito:** Base de datos de materiales, mano de obra y maquinaria que el sistema usa para generar APUs. Cada empresa carga sus propios insumos.

### Funcionalidad

- CRUD de materiales (nombre, unidad, precio, desperdicio%, categoría, proveedor)
- CRUD de mano de obra (cuadrilla, rendimiento diario, salario real integrado, FSR)
- CRUD de maquinaria/equipo (nombre, costo horario, rendimiento horario)
- Importación masiva desde Excel (.xlsx)
- Búsqueda y filtro por categoría, nombre, unidad
- 🔮 **Búsqueda semántica:** "necesito block hueco de 15" encuentra "Block 15x20x40 cm" aunque no coincida textualmente. Usa embeddings vía API de IA para matching semántico en la búsqueda del catálogo.

### Esquema BD

```sql
CREATE TABLE materiales (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  nombre VARCHAR(255) NOT NULL,
  unidad VARCHAR(50) NOT NULL,
  precio DECIMAL(12,2) NOT NULL,
  desperdicio DECIMAL(5,2) DEFAULT 5.00,
  categoria VARCHAR(100),
  proveedor VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE mano_obra (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  nombre VARCHAR(255) NOT NULL, -- ej. "Albañil", "Peón"
  cuadrilla VARCHAR(255),
  rendimiento_diario DECIMAL(10,2),
  salario_real DECIMAL(12,2),
  fsr DECIMAL(5,4),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE maquinaria (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  nombre VARCHAR(255) NOT NULL,
  costo_horario DECIMAL(12,2),
  rendimiento_horario DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE categorias_insumo (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  nombre VARCHAR(100) NOT NULL,
  UNIQUE(empresa_id, nombre)
);
```

### Casos borde

- **Importación Excel con columnas incorrectas:** validar headers antes de procesar, mostrar error con columna faltante
- **Precio cero o negativo:** rechazar con validación en frontend y backend
- **Material duplicado:** detectar por nombre + empresa_id, preguntar si actualizar o saltar
- **BD vacía:** mostrar pantalla de "Carga inicial" con botón de importación y ejemplos de descarga
- **Archivo muy grande (>1000 filas):** procesar en lotes de 100 con barra de progreso
- **Timeout de subida:** archivos >5MB mostrar advertencia

---

## Módulo 03 — Procesamiento de catálogo (el núcleo)

**Propósito:** Recibir un Excel de catálogo de conceptos + PDF opcional, generar la estructura APU para cada concepto usando IA.

### Input

1. **Archivo Excel (.xlsx)** — catálogo con columnas: Clave, Descripción, Unidad, Cantidad
2. **PDF opcional** — especificaciones técnicas (solo para contexto, no para cuantificación)
3. 🔮 **Extracción inteligente de PDF:** La IA extrae marcas, resistencias, normas técnicas y aditivos del PDF. Convierte texto no estructurado en parámetros utilizables (ej: "concreto f'c=250 kg/cm2, revenimiento 10cm" → la IA lo considera al recomendar materiales).
4. 🔮 **Contexto regional:** La IA ajusta recomendaciones según la zona geográfica del proyecto (centro, norte, sur, península) usando rangos de precios típicos por región.

### Flujo

1. Usuario sube el Excel (drag & drop o selector de archivos)
2. Sistema parsea el archivo, identifica las columnas (Clave, Descripción, Unidad, Cantidad)
3. Sistema muestra previsualización de datos detectados, usuario confirma el mapeo
4. Usuario arrastra PDF opcional con especificaciones
5. Sistema envía cada concepto al motor IA con contexto de materiales, MO y maq. disponibles en su base de insumos
6. La IA genera: materiales recomendados (con cantidades y desperdicio), mano de obra recomendada (cuadrilla y rendimiento), maquinaria recomendada si aplica
7. Sistema muestra resultados en tabla editable por concepto
8. Usuario revisa, ajusta rendimientos, cambia materiales, etc.
9. Sistema recalcula en tiempo real al editar

### Prompt base para la IA

```
Eres un ingeniero de costos senior con 20 años de experiencia en construcción mexicana.

Concepto a analizar:
Clave: {clave}
Descripción: {descripcion}
Unidad: {unidad}
Cantidad: {cantidad}

Materiales disponibles en región:
{materiales}

Mano de obra disponible:
{mano_obra}

Maquinaria disponible:
{maquinaria}

{especificaciones_adicionales}

Genera la estructura de Precio Unitario para este concepto.
Devuelve SOLO un JSON con esta estructura exacta, sin texto adicional:

{
  "materiales": [
    { "id_material": "uuid o null", "nombre": "...", "unidad": "...", "cantidad": 0.00, "precio_unitario": 0.00, "desperdicio": 5.0 },
    ...
  ],
  "mano_obra": [
    { "id_mo": "uuid o null", "nombre": "...", "cuadrilla": "...", "rendimiento_diario": 0.00, "salario_real": 0.00, "cantidad": 1 },
    ...
  ],
  "maquinaria": [
    { "id_maquinaria": "uuid o null", "nombre": "...", "costo_horario": 0.00, "rendimiento_horario": 0.00, "horas": 0.00 },
    ...
  ],
  "herramienta_porcentaje": 3.0,
  "costo_directo_estimado": 0.00
}

REGLAS:
- Usa los insumos de la lista de disponibles. Si no encuentras un insumo exacto, crea uno nuevo con nombre descriptivo.
- El desperdicio de materiales debe estar entre 2% y 15% según el material.
- Para mano de obra, calcula la cuadrilla adecuada al concepto.
- herramienta_porcentaje: 2-5% del subtotal de mano de obra
- NO incluyas indirectos, financiamiento, ni utilidad.
- Asegúrate de que las unidades sean consistentes (m, m2, m3, kg, pieza, lote).
```

### Esquema BD

```sql
CREATE TABLE proyectos (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  nombre VARCHAR(255) NOT NULL,
  cliente VARCHAR(255),
  fecha_captura DATE,
  estatus ENUM('borrador', 'en_proceso', 'completado') DEFAULT 'borrador',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE conceptos (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL REFERENCES proyectos(id),
  clave VARCHAR(50) NOT NULL,
  descripcion TEXT NOT NULL,
  unidad VARCHAR(50) NOT NULL,
  cantidad DECIMAL(12,4) NOT NULL,
  costo_directo DECIMAL(14,2),
  precio_unitario DECIMAL(14,2),
  sobrecosto_porcentaje DECIMAL(5,2),
  orden INT NOT NULL DEFAULT 0,
  generado_ia BOOLEAN DEFAULT FALSE,
  validado_humano BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE detalle_concepto (
  id CHAR(36) PRIMARY KEY,
  concepto_id CHAR(36) NOT NULL REFERENCES conceptos(id) ON DELETE CASCADE,
  tipo ENUM('material', 'mano_obra', 'maquinaria', 'herramienta') NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  unidad VARCHAR(50),
  cantidad DECIMAL(12,4) NOT NULL,
  precio_unitario DECIMAL(12,2) NOT NULL,
  desperdicio DECIMAL(5,2) DEFAULT 0,
  id_insumo_origen CHAR(36)
);
```

### Casos borde

- **Excel sin columnas reconocibles:** mostrar ayuda visual con ejemplo de columnas esperadas
- **PDF corrupto o ilegible:** sistema ignora el PDF y procede solo con el Excel, muestra advertencia
- **Catálogo de 500+ conceptos:** procesar en lotes de 20 (concurrentes), mostrar progreso
- **Timeout de IA (>30s):** reintentar 2 veces, si falla marcar concepto como "pendiente IA" para reproceso manual
- **Concepto sin materiales disponibles:** IA genera insumos nuevos, sistema pregunta "¿Guardar como material nuevo?"
- **JSON mal formado de IA:** try/catch, reintentar con prompt simplificado, si falla marcar error
- **Unidades inconsistentes (m vs m2):** sistema valida coherencia, alerta si detecta anomalía

### 🔮 Autoaprendizaje — La corrección del analista enseña al sistema

**Propósito:** Cada vez que el analista corrige un APU generado por IA, el sistema registra el cambio y lo usa como preferencia de la empresa en generaciones futuras.

#### Cómo funciona el ciclo de aprendizaje

```
IA genera APU → Analista corrige → Sistema compara versión IA vs versión final
                                    ↓
                          Extrae diferencias significativas
                                    ↓
                          Guarda como preferencia de empresa
                                    ↓
                          Incluye preferencias en el prompt del siguiente APU
```

#### ¿Qué cambios captura?

| Cambio del analista | Se registra como preferencia | Ejemplo |
|---|---|---|
| Cambiar material A por B | `preferencia_material: Cruz Azul → Moctezuma` | "Esta empresa prefiere cemento Moctezuma sobre Cruz Azul" |
| Ajustar desperdicio | `desperdicio_ajustado: block → 3%` | "Para block, usar desperdicio 3% en vez del default 5%" |
| Cambiar cuadrilla | `cuadrilla_preferida: 1 Alb + 2 Peones` | "Para muros, usar cuadrilla 1 Alb + 2 Pe en vez de 1 Alb + 1 Pe" |
| Ajustar rendimiento | `rendimiento_observado: 14 m2/día` | "Rendimiento real en obra anterior: 14 m2/día" |
| Quitar maquinaria | `sin_maquinaria: cimbrado` | "Para cimbrado, esta empresa no usa maquinaria" |
| Cambiar herramienta% | `herramienta_ajustada: 2.5%` | "Usar 2.5% de herramienta en vez del default 3%" |

#### Esquema BD

```sql
-- Cada corrección individual del analista
CREATE TABLE aprendizaje_correcciones (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  concepto_id CHAR(36) REFERENCES conceptos(id),
  tipo_cambio ENUM('material', 'desperdicio', 'cuadrilla', 'rendimiento', 'maquinaria', 'herramienta') NOT NULL,
  valor_ia TEXT,        -- lo que la IA sugirió
  valor_final TEXT,     -- lo que el analista dejó
  coinciden BOOLEAN DEFAULT FALSE,  -- TRUE si el analista no cambió nada
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Preferencias aprendidas (acumuladas y pesadas por frecuencia)
CREATE TABLE preferencias_empresa (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL REFERENCES empresas(id),
  tipo VARCHAR(50) NOT NULL,       -- 'material_preferido', 'desperdicio', 'cuadrilla', 'rendimiento', 'sin_maquinaria', 'herramienta'
  clave_contexto VARCHAR(100),     -- concepto o material al que aplica (ej: 'block', 'muro', 'cimentacion')
  valor TEXT NOT NULL,             -- el valor aprendido
  frecuencia INT DEFAULT 1,        -- cuántas veces se ha observado esta preferencia
  ultima_vez TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(empresa_id, tipo, clave_contexto)
);
```

#### Cómo se actualiza `preferencias_empresa`

Cuando el analista valida un concepto (M04), el sistema compara `detalle_concepto` (versión final) contra la sugerencia original de IA. Por cada diferencia:

1. **Si es un material diferente:** `INSERT INTO preferencias_empresa (tipo='material_preferido', clave_contexto=clave_concepto, valor=material_nuevo) ON DUPLICATE KEY UPDATE frecuencia=frecuencia+1`
2. **Si el desperdicio cambió:** similar con `tipo='desperdicio'`
3. **Si la cuadrilla cambió:** `tipo='cuadrilla'`
4. **Si el rendimiento cambió:** `tipo='rendimiento'`
5. **Si se eliminó maquinaria:** `tipo='sin_maquinaria'`
6. **Solo se registra si el cambio ocurre ≥3 veces** (evita ruido de correcciones únicas)

#### Cómo se inyecta en el prompt de IA

El prompt base del M03 se modifica para incluir:

```
PREFERENCIAS APRENDIDAS de esta empresa (basado en correcciones anteriores):

Materiales preferidos:
  - En conceptos tipo "muro": prefiere Block 15x20x40 cm (3 ocasiones)
  - En conceptos tipo "concreto": prefiere Cemento Moctezuma (5 ocasiones)

Desperdicios observados:
  - Block: 3% (default 5%)
  - Acero: 7% (default 5%)

Rendimientos observados:
  - Cuadrilla para muros: 14 m2/día
  - Cuadrilla para losas: 18 m2/día

Herramienta: 2.5% (default 3%)

IMPORTANTE: Estas son preferencias observadas, no reglas fijas.
Si el concepto actual requiere algo diferente por sus especificaciones técnicas,
usa tu criterio de ingeniero.
```

#### Casos borde del autoaprendizaje

- **Sin historial de correcciones (empresa nueva):** el sistema no inyecta preferencias aún, funciona con defaults
- **Solo 1-2 correcciones:** no registrar como preferencia (mínimo 3 ocurrencias para considerar patrón)
- **Preferencia contradictoria:** si en 5 ocasiones prefirió cemento Moctezuma y en 3 cemento Cruz Azul, el prompt muestra ambas con su frecuencia: "Moctezuma (5), Cruz Azul (3)"
- **Reset de aprendizaje:** botón "Restablecer aprendizaje" en Admin de empresa que borra `preferencias_empresa`
- **Analista corrige el mismo material 10 veces pero en conceptos distintos:** registrar como `clave_contexto='general'` si no hay un patrón por tipo de concepto
- **Corrección que revierte una preferencia anterior:** el contador de frecuencia baja (o se registra como contra-evidencia)

---

## Módulo 04 — Edición y validación de APUs

**Propósito:** Interfaz para que el analista revise, ajuste y valide cada APU generado.

### Funcionalidad

- Vista de tarjeta APU (similar al formato impreso tradicional)
- Edición inline de cada insumo (cantidad, precio, rendimiento)
- Añadir/eliminar materiales, MO o maquinaria manualmente
- Recálculo automático al editar cualquier campo
- Botón "Validar concepto" que marca `validado_humano = TRUE`
- Indicador visual de conceptos pendientes vs validados
- Filtros: solo pendientes, solo validados, solo con errores
- 🔮 **Validación de coherencia:** Al hacer clic en "Validar", la IA revisa cantidades y unidades en segundo plano. Si detecta algo ilógico (ej: 500 kg de cemento para 1 m2 de muro), muestra alerta no bloqueante "Posible incongruencia en cantidades — revisar"
- 🔮 **Sugerencia de materiales alternativos:** Al editar un material, la IA sugiere alternativas disponibles en el catálogo con comparativa de precio: "Cemento Cruz Azul $280/ton vs Cemento Moctezuma $265/ton — ahorro $15/ton"

### Layout de la tarjeta APU

```
┌─ APU ──────────────────────────────────┐
│ Clave: M-01   Descripción: ...         │
│ Unidad: m2    Cantidad: 125.00         │
├─ MATERIALES ───────────────────────────┤
│ Cemento gris        0.35 ton  $2,800   │
│ Arena                0.50 m3    $450   │
│ ...                                     │
│ Subtotal Materiales:          $X,XXX   │
├─ MANO DE OBRA ────────────────────────┤
│ Cuadrilla A (1 Alb + 1 Peón)    $X/hr  │
│ Rendimiento: 12 m2/día                 │
│ Subtotal Mano de Obra:         $X,XXX  │
├─ MAQUINARIA ──────────────────────────┤
│ ...                                     │
├─ HERRAMIENTA (3%) ────────────────────┤
│ Subtotal Herramienta:            $XXX  │
├─ COSTO DIRECTO TOTAL ────────────────┤
│                              $XX,XXX  │
├─ SOBRECOSTO (ingresado por usuario) ──┤
│ Indirectos: 15%   Financiamiento: 2%  │
│ Utilidad: 8%     Cargos: 0.5%        │
│ Factor combinado: 1.2795              │
├─ PRECIO UNITARIO ────────────────────┤
│                              $XX,XXX  │
│  [✅ Validar] [📝 Editar] [🔁 Regenerar IA] │
└────────────────────────────────────────┘
```

### Casos borde

- **Usuario modifica un material de IA:** marcar concepto como "editado manualmente", no perder el cambio si se regenera
- **Costo directo de IA vs editado:** mostrar diff visual (rojo si subió, verde si bajó)
- **Sobrecosto no ingresado:** columna PU queda vacía, mostrar "Ingrese factor de sobrecosto" en rojo
- **Cantidad de material cero:** alerta visual, no permitir validar

---

## Módulo 05 — Factor de sobrecosto (input del usuario)

**Propósito:** El usuario ingresa manualmente los porcentajes de indirectos, financiamiento, utilidad y cargos. El sistema calcula el factor combinado y aplica al CD para obtener el PU.

### Funcionalidad

- Campos numéricos: Indirectos (%), Financiamiento (%), Utilidad (%), Cargos (‰ o %)
- Cálculo automático del factor combinado: `(1 + Indirectos/100) * (1 + Financiamiento/100) * (1 + Utilidad/100) * (1 + Cargos/100)`
- Aplicación a nivel proyecto (mismo factor para todos los conceptos) o por concepto
- Previsualización: "CD: $12,500 → PU: $15,994"

### Esquema BD

```sql
CREATE TABLE sobrecosto_config (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL REFERENCES proyectos(id) ON DELETE CASCADE,
  alcance ENUM('proyecto', 'concepto') DEFAULT 'proyecto',
  indirectos DECIMAL(5,2),
  financiamiento DECIMAL(5,2),
  utilidad DECIMAL(5,2),
  cargos DECIMAL(5,2),
  factor_combinado DECIMAL(8,6) GENERATED ALWAYS AS (
    (1 + indirectos/100) * (1 + financiamiento/100) * (1 + utilidad/100) * (1 + cargos/100)
  ) STORED,
  UNIQUE(proyecto_id)
);
```

### Casos borde

- **Factor combinado > 2.0:** alerta visual "El precio final duplica el costo directo — ¿confirmar?"
- **Campos vacíos:** no calcular, mostrar "Ingrese todos los porcentajes"
- **Cambio de factor después de validar conceptos:** mostrar advertencia "Los precios unitarios cambiarán"
- **Factor por concepto vs proyecto:** UI debe diferenciar claramente cuál prevalece

---

## Módulo 06 — Exportación

**Propósito:** Generar los entregables finales en los formatos requeridos.

### Outputs

1. **Catálogo cerrado en XLSX** — mismo Excel de entrada con columnas de PU y total llenas, más columnas adicionales (CD, factor, insumos desglosados)
2. **PDF de tarjetas APU** — una página por concepto con formato de tarjeta tradicional
3. **Excel estructurado para Opus/Neodata** — columnas exactas que estos sistemas esperan para importación de insumos

### Funcionalidad

- Botón "Exportar todo" en cada proyecto
- Selección de formato: XLSX, PDF, Opus/Neodata
- Opción de exportar solo conceptos validados
- Filtro por rango de claves

### Esquema para exportación Opus/Neodata

```csv
CLAVE, DESCRIPCION, UNIDAD, CANTIDAD, MATERIALES, MANO_OBRA, MAQUINARIA, CD, PU
M-01, Muro de block 15x20x40 cm, m2, 125.00, 850.50, 320.00, 0, 1170.50, 1497.50
```

### Casos borde

- **Concepto sin validar en exportación:** incluir con marca "⚠️ No validado" en el PDF
- **PDF >100 páginas:** paginación automática, índice al inicio
- **Excel >10MB:** comprimir en ZIP antes de descarga
- **Sin conceptos validados:** bloquear exportación hasta validar al menos 1
- **Memoria insuficiente en servidor:** procesar exportación en lotes

---

## Módulo 07 — Dashboard

**Propósito:** Visión general del proyecto y sus avances.

### Funcionalidad

- Card de resumen: total conceptos, validados (%), costo directo total, PU total
- Gráfica de avance: validados vs pendientes (Chart.js)
- Tabla de conceptos con filtros por estatus
- Últimas actividades del proyecto
- Botón rápido "Exportar"
- 🔮 **Detección de anomalías:** La IA analiza el costo directo de cada concepto contra el promedio del proyecto. Si un concepto tiene CD muy por encima o debajo (2 desviaciones estándar), se marca con badge ⚠️ "Anomalía — revisar"
- 🔮 **Resumen ejecutivo narrativo:** Botón "Resumen IA" que genera: "Este proyecto tiene 350 conceptos validados de 500. El 65% son de concreto armado. El costo directo estimado es $8.5M. Los 3 conceptos de mayor impacto son M-01 (18%), E-07 (12%) y A-23 (9%). Factor de sobrecosto aplicado: 1.32."

### Casos borde

- **Proyecto sin conceptos:** dashboard vacío con CTA "Subir catálogo"
- **Datos agregados null:** usar `?? 0` para evitar errores .toLocaleString()

---

## Módulo 08 — Offline (Residente de obra)

**Propósito:** El residente de obra puede ver, crear y modificar APUs sin conexión.

### Flujo

1. Usuario en red → selecciona proyecto → descarga concepto(s) al dispositivo
2. Usuario offline → edita, crea o consulta conceptos guardados en caché
3. Usuario vuelve a red → cola de cambios se sincroniza automáticamente

### Implementación offline

- localStorage almacena: `apu_proyecto_activo` (JSON con concepto actual + último proyecto completo)
- Cola de cambios: `apu_pending_changes` [array de {uuid, accion, data, timestamp}]
- Sincronización: POST /api/sync.php con `ON DUPLICATE KEY UPDATE`
- Cache limitado al concepto activo + últimos 5 vistos (máximo 10 conceptos en local)

### Esquema de sincronización

```sql
CREATE TABLE sync_log (
  id CHAR(36) PRIMARY KEY,
  concepto_id CHAR(36) NOT NULL REFERENCES conceptos(id),
  usuario_id CHAR(36) NOT NULL,
  accion ENUM('creado', 'modificado', 'validado') NOT NULL,
  payload JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Casos borde

- **Conflicto de sincronización:** gana el último timestamp (last-write-wins)
- **Offline prolongado (>7 días):** marcar cambios como "pendientes de revisión" al sincronizar
- **Storage lleno:** alerta "Almacenamiento local casi lleno — sincronice para liberar espacio"
- **Dos usuarios offline modificando el mismo concepto:** lógica de versión con UUID, alerta al sync

---

## Módulo 09 — Historial y auditoría

**Propósito:** Trazabilidad de cada cambio y generación.

### Funcionalidad

- Log de actividad: IA generó concepto X, usuario validó Y, usuario editó Z
- Filtros por fecha, usuario, tipo de acción
- Versión original (generado IA) preservada aunque se edite

### Esquema BD

```sql
CREATE TABLE actividad (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL REFERENCES proyectos(id),
  usuario_id CHAR(36) NOT NULL,
  accion VARCHAR(100) NOT NULL,
  detalle TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Casos borde

- **Sin actividad:** mostrar "No hay registros aún"
- **Búsqueda sin resultados:** mensaje claro, sugerencia de filtros alternativos

---

## Módulo 10 — Chat contextual (asistente IA del analista)

**Propósito:** El analista puede hacer preguntas en lenguaje natural sobre el proyecto, los conceptos y los precios, y la IA responde con datos del contexto actual.

### Funcionalidad

- Botón flotante "💬 Preguntar a la IA" en cualquier pantalla del proyecto
- Panel lateral de chat con historial por proyecto
- La IA responde basada en el contexto actual (proyecto activo, concepto seleccionado, insumos del catálogo)

### Preguntas que responde

| Pregunta del analista | Respuesta de la IA |
|---|---|
| "¿Este precio está dentro del promedio de la zona?" | "El concepto M-01 tiene un CD de $12,500/m2. El promedio para muros de block en la zona centro es $10,000-$14,000/m2. Está dentro del rango esperado." |
| "¿Qué conceptos son los más caros?" | "Los 3 conceptos de mayor costo directo son: C-05 ($450,000), E-12 ($320,000) y M-22 ($280,000). Representan el 23% del total del proyecto." |
| "¿Hay materiales que se puedan optimizar?" | "Detecté que el concepto M-01 usa block de 15cm pero la especificación pide 12cm. Cambiar reduciría el costo de material en ~$45/m2 sin afectar resistencia." |
| "Muéstrame los conceptos pendientes de validar" | "Hay 45 conceptos pendientes de los módulos: Albañilería (22), Acabados (15) e Instalaciones (8)." |
| "¿Conviene más rentar o comprar la cimbra?" | Analiza cantidades vs duración de obra y responde con costo mensual de renta vs compra." |

### Implementación

- El chat llama a la misma API de IA (OpenRouter) con un prompt que incluye:
  - El contexto actual del proyecto (resumen, conceptos, costos)
  - La pregunta del usuario
  - Instrucción de responder SOLO con datos del proyecto actual
- No almacena conversaciones de forma permanente (solo historial de la sesión)
- Rate limiting: máx 10 preguntas por minuto por usuario

### Casos borde

- **Pregunta fuera de contexto:** "¿Quién ganó el partido de anoche?" → La IA responde "Solo puedo responder sobre datos del proyecto actual"
- **Sin datos suficientes:** "¿Es caro este concepto?" sin contexto de zona → "No tengo datos de referencia para tu zona. Ingresa la ubicación del proyecto en configuración."
- **Timeout de IA (>15s):** mostrar "La IA está pensando..." con spinner, si falla "Intenta de nuevo"
- **Muchas preguntas seguidas:** rate limiting con mensaje amable "Un momento — estás haciendo muchas preguntas seguidas"

---

## Plan de implementación (MVP 4-6 semanas)

| Lote | Módulos | Tiempo |
|---|---|---|
| 1 | M01 Auth + M02 Catálogo de insumos | Semana 1-2 |
| 2 | M03 Procesamiento IA + integración LLM | Semana 2-3 |
| 3 | M04 Edición + M05 Sobrecosto + 🔮 validación/sugerencias | Semana 3-4 |
| 4 | M06 Exportación + M07 Dashboard + 🔮 anomalías/resumen | Semana 4-5 |
| 5 | M08 Offline + M09 Historial + M10 Chat contextual | Semana 5-6 |