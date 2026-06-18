# Brief — APU Generator

> Generador inteligente de matrices de Precios Unitarios para la industria de la construcción.

## Problema

Un analista de costos pierde el 70% de su tiempo buscando matrices viejas en bases de datos obsoletas, copiando conceptos similares y buscando precios de insumos en PDFs. Desarrollar un APU desde cero toma de 2 horas a 1 día por concepto. Un catálogo de 500 conceptos requiere 4 días de trabajo intensivo.

## Oportunidad

Automatizar la estructura base de la tarjeta de precio unitario en segundos, liberando al analista para que use su criterio técnico en lo que realmente agrega valor: afinar rendimientos, negociar precios con proveedores y definir la estrategia de cierre.

## Visión del producto

Agente inteligente que recibe un catálogo de conceptos en Excel + especificaciones en PDF, y genera la estructura completa de materiales, mano de obra y equipo para cada concepto. El analista recibe una propuesta base al 85% de precisión y solo refina el 15% restante.

## Stack propuesto

- Frontend: Next.js SSG + Tailwind CSS (escritorio y responsive para tablet)
- Backend: PHP nativo (API REST para procesamiento)
- Base de datos: MySQL (Hostinger Business Web Hosting)
- IA: API de LLM para generación de estructuras APU
- Offline: localStorage + sincronización en lote
- Exportación: jsPDF (PDF) + XLSX generado desde PHP

## Perfiles de usuario

1. **Analista de Costos** — escritorio, con internet, arma catálogos completos
2. **Freelance** — laptop, con internet, cotizaciones rápidas
3. **Residente de Obra** — tablet/celular, offline, estimaciones de última hora

## Líneas rojas

- ❌ No emite precio final sin validación humana
- ❌ No calcula sobrecosto (indirectos, financiamiento, utilidad)
- ❌ No altera el catálogo original del cliente
- ❌ No se conecta a CompraNet
- ❌ No expone datos entre clientes

## Métricas de éxito

- Catálogo de 500 conceptos estructurado en ≤4 horas
- ≥85% de insumos correctos sin corrección manual
- 3x más licitaciones procesadas con el mismo equipo
- Adendum de 200 conceptos recalculado en ≤30 minutos

## Urgencia

- **MVP funcional:** 4-6 semanas (validación con catálogos reales)
- **Producción:** septiembre/octubre (temporada alta de licitaciones)