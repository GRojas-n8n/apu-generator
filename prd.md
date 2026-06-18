# PRD — APU Generator

## Historias de usuario

### HU-01: Como analista de costos, quiero subir un catálogo de conceptos en Excel para que el sistema me genere la estructura APU de todos los conceptos automáticamente.

**Criterios de aceptación:**
- Subir archivo .xlsx por drag & drop o selector de archivos
- Sistema detecta automáticamente columnas (Clave, Descripción, Unidad, Cantidad)
- Previsualización de datos parseados antes de procesar
- Opción de corregir mapeo de columnas
- Barra de progreso durante el procesamiento
- Al terminar, muestra lista de conceptos con su estructura APU
- Tiempo total para 500 conceptos ≤ 4 horas (incluyendo IA)

### HU-02: Como analista, quiero adjuntar un PDF de especificaciones técnicas para que la IA considere marcas y materiales exigidos.

**Criterios de aceptación:**
- Arrastrar PDF junto con el Excel
- Sistema extrae texto del PDF y lo incluye en el contexto de la IA
- Si el PDF es ilegible, el proceso continúa sin él con advertencia visible
- No se espera cuantificación desde planos (solo contexto textual)

### HU-03: Como analista, quiero revisar y editar cada APU generado en una interfaz tipo tarjeta para ajustar rendimientos y materiales antes de validarlo.

**Criterios de aceptación:**
- Vista de tarjeta APU con formato tradicional
- Edición inline de cada insumo (cantidad, precio unitario, rendimiento)
- Recálculo automático del costo directo al editar
- Botón "Validar" que marca el concepto como revisado por humano
- Indicador visual de estado (pendiente, validado, editado, error)

### HU-04: Como analista, quiero ingresar el factor de sobrecosto manualmente para que el sistema calcule el precio unitario final.

**Criterios de aceptación:**
- Campos separados: Indirectos, Financiamiento, Utilidad, Cargos
- Cálculo automático del factor combinado
- Aplicación a nivel proyecto o por concepto
- El sistema nunca sugiere ni propone estos valores
- Validación visual si algún campo está vacío

### HU-05: Como analista, quiero exportar el proyecto completo a Excel, PDF y formato compatible con Opus/Neodata.

**Criterios de aceptación:**
- Exportar a XLSX (catálogo cerrado con PU y totales)
- Exportar a PDF (tarjetas APU completas)
- Exportar Excel estructurado para importar en Opus/Neodata
- Opción de exportar solo conceptos validados
- Archivo descargable desde el navegador

### HU-06: Como residente de obra, quiero consultar y modificar un APU desde mi tablet sin conexión a internet.

**Criterios de aceptación:**
- Descargar concepto(s) al dispositivo antes de ir a obra
- Editar cantidades y rendimientos sin conexión
- Los cambios se guardan en cola local
- Al detectar red, sincronización automática
- Cache limitado al concepto activo + últimos 5

### HU-07: Como administrador, quiero que los datos de mi empresa estén aislados de otras empresas.

**Criterios de aceptación:**
- Login por empresa, cada empresa solo ve sus datos
- No hay base de datos global de insumos compartidos
- La IA usa solo los insumos de la empresa autenticada

### HU-08: Como freelance, quiero armar presupuestos rápidos sin necesidad de tener una base de insumos precargada.

**Criterios de aceptación:**
- La IA puede generar insumos sugeridos aunque no haya catálogo precargado
- Opción de "Crear insumo nuevo" durante la edición del APU
- Los insumos generados se guardan automáticamente para uso futuro

### HU-09 (🔮 IA): Como analista, quiero que la IA verifique que las cantidades y unidades de mi APU tengan sentido antes de validarlo.

**Criterios de aceptación:**
- Al hacer clic en "Validar", la IA revisa cantidades en segundo plano
- Si detecta incongruencias, muestra alerta no bloqueante
- No impide la validación, solo advierte

### HU-10 (🔮 IA): Como analista, quiero preguntarle al sistema sobre el proyecto en lenguaje natural.

**Criterios de aceptación:**
- Botón flotante "💬 Preguntar" en cualquier pantalla
- La IA responde con datos reales del proyecto actual
- Preguntas fuera de contexto reciben respuesta negativa
- Rate limiting para evitar abuso

### HU-11 (🔮 IA): Como director, quiero un resumen ejecutivo generado por IA del proyecto completo.

**Criterios de aceptación:**
- Botón "Resumen IA" en el dashboard
- Incluye: total conceptos, validados, costo directo, top 3 conceptos, factor aplicado
- Generado en <10 segundos

## Out of Scope (V1)

- ❌ Lectura y cuantificación automática de planos en DWG/PDF
- ❌ Conexión directa a CompraNet o plataformas de contratación
- ❌ Sugerencia automática de porcentajes de sobrecosto
- ❌ App nativa móvil (solo responsive web)
- ❌ Integración directa con archivos .opx/.bck nativos de Opus/Neodata
- ❌ IA generativa de descripciones técnicas
- ❌ Firma electrónica o digital de documentos
- ❌ Módulo de nómina o facturación