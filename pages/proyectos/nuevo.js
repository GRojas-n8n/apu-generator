import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/router'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import { getToken } from '@/lib/auth'
import { apiPost } from '@/lib/api'
import { detectExcelCols, normalizeConceptos } from '@/lib/apu'

export default function NuevoProyectoPage() {
  const router       = useRouter()
  const fileRef      = useRef(null)

  const [step, setStep]           = useState(1) // 1: info+excel, 2: preview, 3: creating
  const [form, setForm]           = useState({ nombre: '', cliente: '', fecha_captura: '' })
  const [conceptos, setConceptos] = useState([])
  const [fileName, setFileName]   = useState('')
  const [isDragging, setIsDrag]   = useState(false)
  const [error, setError]         = useState('')
  const [creating, setCreating]   = useState(false)

  async function parseFile(file) {
    if (!file) return
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      setError('Solo se aceptan archivos .xlsx o .xls')
      return
    }
    setError('')
    try {
      const XLSX = (await import('xlsx')).default
      const buf  = await file.arrayBuffer()
      const wb   = XLSX.read(buf, { type: 'array' })
      const ws   = wb.Sheets[wb.SheetNames[0]]
      const all  = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })

      if (all.length < 2) {
        setError('El archivo parece estar vacío')
        return
      }

      const headers  = all[0].map(String)
      const colMap   = detectExcelCols(headers)
      const missing  = ['descripcion'].filter(k => !(k in colMap))

      if (missing.length) {
        setError(
          `No se detectó la columna de descripción. Encabezados encontrados: ${headers.join(', ')}`
        )
        return
      }

      const parsed = normalizeConceptos(all.slice(1), colMap)
      if (!parsed.length) {
        setError('No se encontraron conceptos válidos en el archivo')
        return
      }

      setConceptos(parsed)
      setFileName(file.name)
      setStep(2)
    } catch (e) {
      setError(`Error al leer el archivo: ${e.message}`)
    }
  }

  const onDrop = useCallback(e => {
    e.preventDefault()
    setIsDrag(false)
    parseFile(e.dataTransfer.files[0])
  }, [])

  async function handleCreate() {
    if (!form.nombre.trim()) { setError('El nombre del proyecto es requerido'); return }
    if (!conceptos.length)   { setError('Suba un archivo Excel con conceptos'); return }

    setCreating(true)
    setError('')
    try {
      const token    = getToken()
      const proyecto = await apiPost('/proyectos', form, token)
      await apiPost('/proyectos/conceptos', {
        proyecto_id: proyecto.id,
        conceptos:   conceptos.map((c, i) => ({ ...c, orden: i })),
      }, token)
      router.push(`/proyecto?id=${proyecto.id}`)
    } catch (e) {
      setError(e.message)
      setCreating(false)
    }
  }

  return (
    <ProtectedRoute>
      <Layout>
        <div className="max-w-2xl mx-auto">
          <div className="mb-6">
            <a href="/proyectos" className="text-sm text-gray-500 hover:text-primario">← Proyectos</a>
            <h1 className="text-2xl font-bold text-gray-800 mt-2">Nuevo proyecto</h1>
          </div>

          {/* Step 1: Datos del proyecto */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4">
            <h2 className="font-semibold text-gray-700 mb-4">Datos del proyecto</h2>
            <div className="grid gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Nombre del proyecto *</label>
                <input
                  type="text"
                  value={form.nombre}
                  onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))}
                  data-testid="input-nombre"
                  placeholder="Ej. Residencial Las Palmas"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primario"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Cliente</label>
                  <input
                    type="text"
                    value={form.cliente}
                    onChange={e => setForm(p => ({ ...p, cliente: e.target.value }))}
                    data-testid="input-cliente"
                    placeholder="Nombre del cliente"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primario"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Fecha de captura</label>
                  <input
                    type="date"
                    value={form.fecha_captura}
                    onChange={e => setForm(p => ({ ...p, fecha_captura: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primario"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 1: Upload Excel */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4">
            <h2 className="font-semibold text-gray-700 mb-1">Catálogo de conceptos (Excel)</h2>
            <p className="text-xs text-gray-500 mb-4">
              Columnas esperadas: Clave, Descripción, Unidad, Cantidad
            </p>

            {step === 1 && (
              <div
                onDrop={onDrop}
                onDragOver={e => { e.preventDefault(); setIsDrag(true) }}
                onDragLeave={() => setIsDrag(false)}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
                  isDragging ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <div className="text-3xl mb-2">📄</div>
                <p className="text-sm text-gray-600">
                  Arrastra tu archivo Excel aquí o <span className="text-primario font-medium">haz clic para seleccionar</span>
                </p>
                <p className="text-xs text-gray-400 mt-1">.xlsx · .xls</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  data-testid="input-excel"
                  className="hidden"
                  onChange={e => parseFile(e.target.files[0])}
                />
              </div>
            )}

            {step >= 2 && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-800">{fileName}</p>
                  <p className="text-xs text-green-600">{conceptos.length} conceptos detectados</p>
                </div>
                <button
                  onClick={() => { setStep(1); setConceptos([]); setFileName('') }}
                  className="text-xs text-green-700 hover:underline"
                >
                  Cambiar
                </button>
              </div>
            )}
          </div>

          {/* Preview table */}
          {step >= 2 && conceptos.length > 0 && (
            <div data-testid="preview-conceptos" className="bg-white border border-gray-200 rounded-xl overflow-hidden mb-4">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                <p className="text-sm font-medium text-gray-700">Vista previa — primeros {Math.min(5, conceptos.length)} conceptos</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 bg-gray-50">
                    <th className="px-3 py-2 text-left">Clave</th>
                    <th className="px-3 py-2 text-left">Descripción</th>
                    <th className="px-3 py-2 text-left">Unidad</th>
                    <th className="px-3 py-2 text-right">Cantidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {conceptos.slice(0, 5).map((c, i) => (
                    <tr key={i} data-testid="preview-row">
                      <td className="px-3 py-2 font-mono text-xs">{c.clave}</td>
                      <td className="px-3 py-2">{c.descripcion}</td>
                      <td className="px-3 py-2 text-gray-600">{c.unidad}</td>
                      <td className="px-3 py-2 text-right font-mono">{c.cantidad.toLocaleString('es-MX')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {conceptos.length > 5 && (
                <p className="text-xs text-gray-400 text-center py-2">
                  … y {conceptos.length - 5} conceptos más
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 mb-4">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3">
            <a href="/proyectos" className="text-sm text-gray-500 px-4 py-2 hover:underline">Cancelar</a>
            <button
              onClick={handleCreate}
              data-testid="btn-crear-proyecto"
              disabled={creating || step < 2 || !form.nombre.trim()}
              className="bg-primario text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {creating ? 'Creando…' : 'Crear proyecto'}
            </button>
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  )
}
