# Constitution — APU Generator

> Principios inmutables del producto. Ninguna decisión técnica o de negocio puede violarlos.

## Principio 1: Copiloto, no piloto

El sistema es siempre un "Generador de Propuesta Base". El precio final requiere validación humana explícita. Ninguna salida del sistema debe presentarse como precio definitivo.

**Implicación técnica:** Todo output (PDF, pantalla, exportación) debe incluir la leyenda "Propuesta base — requiere validación de ingeniero responsable" en un lugar visible.

## Principio 2: El sobrecosto es decisión de dirección

El sistema trabaja exclusivamente con Costo Directo (materiales, mano de obra, maquinaria, herramienta). Los porcentajes de indirectos, financiamiento y utilidad son decisión del usuario/dirección, no del sistema. El sistema puede **recibir** estos valores como input del usuario para el cálculo del PU final, pero nunca proponerlos.

**Implicación técnica:** La interfaz debe tener un campo "Factor de Sobrecosto (%)" que el usuario ingresa manualmente. El sistema no sugiere ni completa este valor. No hay default.

## Principio 3: Inmutabilidad del catálogo del cliente

El sistema nunca modifica claves, descripciones, unidades ni el orden de los conceptos del archivo original. Solo rellena columnas de costo.

**Implicación técnica:** El parseador de Excel preserva la estructura exacta. Cualquier "corrección" detectada (errores ortográficos, unidades inconsistentes) se reporta como advertencia visual, no se aplica automáticamente.

## Principio 4: Aislamiento total de datos entre clientes

Los precios de compra, cotizaciones privadas, estrategias de indirectos y cualquier otro dato sensible del usuario jamás alimentan una base de datos global. No hay aprendizaje federado. No hay "mejora del modelo" con datos de clientes.

**Implicación técnica:** Cada tenant/proyecto tiene su propio espacio de datos aislado. No hay tabla compartida de insumos entre clientes. Si el usuario quiere compartir un insumo, lo hace manualmente.

## Principio 5: Sin conexión a plataformas oficiales

El sistema no se conecta directamente a CompraNet, portales de clientes, ni ninguna plataforma de contratación. Todo output termina en formatos estándar (XLSX, PDF, JSON) que el usuario descarga y sube manualmente.

## Principio 6: Offline primero para obra

El residente de obra debe poder crear/modificar tarjetas sin conexión. Solo el espacio de trabajo del concepto activo viaja al dispositivo móvil, no la base de datos completa.

**Implicación técnica:** Sincronización por UUID, cola de cambios en localStorage, sincronización en lote cuando hay red. Cache limitado al concepto actual y últimos 5 vistos.

## Principio 7: Marca blanca desde el diseño

El sistema debe verse como propio del cliente que lo usa. Sin logos, marcas o referencias a MÁS Impulso Digital visibles para el usuario final.

**Implicación técnica:** Logo, nombre del sistema, colores y favicon configurables desde el panel de administración de cada empresa. El footer y las leyendas técnicas (ej: "Propuesta base — requiere validación") usan lenguaje neutral.

## Principio 8: Arquitectura preparada para licenciamiento (V2)

Desde V1, el sistema incluye un mecanismo de licencia que permite bloquear funcionalidades si no se renueva el pago. Cada cliente tiene su propia instalación independiente (no multi-tenant).

**Implicación técnica:** Cada instancia incluye un archivo `licencia.php` que verifica contra un servidor maestro (el dashboard de Germán) si la licencia está activa. Si no, muestra pantalla de bloqueo. En V1 este check no está activo — se agrega en V2.

## Stack inmutable

- Frontend: Next.js SSG (output: 'export') → Hostinger public_html/
- Backend: PHP nativo (MySQLi/PDO) en api/
- Base de datos: MySQL (Hostinger nativo)
- Autenticación: JWT (helper en api/lib/)
- UI mobile: responsive desde el mismo frontend (no app nativa separada)
- Exportación: jsPDF puro (vectorial, sin html2canvas) + PHPExcel/PhpSpreadsheet para XLSX
- Offline: localStorage + sincronización en lote con UUID

## Reglas de implementación (Claude Code)

1. TDD obligatorio para todo código nuevo
2. QA gate por lote (no avanzar sin aprobación)
3. Pre-deploy-check.md obligatorio antes de subir
4. Playwright E2E post-deploy contra URL real
5. Cada módulo en spec debe incluir sección "Casos borde"