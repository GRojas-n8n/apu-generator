/**
 * Genera conceptos_test.xlsx para los tests E2E.
 * Ejecutar una vez: node e2e/fixtures/generate-fixture.js
 */
const XLSX = require('xlsx')
const path = require('path')

const conceptos = [
  { Clave: 'M-01', Descripcion: 'Muro de tabique rojo 14cm', Unidad: 'm2', Cantidad: 125 },
  { Clave: 'C-01', Descripcion: "Concreto f'c=250 kg/cm2", Unidad: 'm3', Cantidad: 45 },
  { Clave: 'E-01', Descripcion: 'Excavación masiva a cielo abierto', Unidad: 'm3', Cantidad: 800 },
]

const wb = XLSX.utils.book_new()
const ws = XLSX.utils.json_to_sheet(conceptos)
XLSX.utils.book_append_sheet(wb, ws, 'Conceptos')

const out = path.join(__dirname, 'conceptos_test.xlsx')
XLSX.writeFile(wb, out)
console.log('Fixture generado:', out)
