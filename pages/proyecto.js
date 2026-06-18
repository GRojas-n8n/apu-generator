import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/router'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import { getToken } from '@/lib/auth'
import ConceptoCard from '@/components/apu/ConceptoCard'
import SobrecostoPanel from '@/components/apu/SobrecostoPanel'
import ProcesoProgress from '@/components/apu/ProcesoProgress'
import { exportPDF, exportXLSX, exportCSV, fetchDetalleMap } from '@/lib/exportar'
import ResumenDashboard from '@/components/apu/ResumenDashboard'
import Historial from '@/components/apu/Historial'
import ChatPanel from '@/components/apu/ChatPanel'
import {
  saveProyectoCache,
  getProyectoCache,
  enqueuePendingChange,
  getPendingChanges,
  clearPendingChanges,
  getStorageUsedKB,
} from '@/lib/offline'
import { apiGet, apiPost } from '@/lib/api'

export default function ProyectoPage() {
  const router = useRouter()
  const token  = useRef(null)

  const [proyecto,    setProyecto]    = useState(null)
  const [conceptos,   setConceptos]   = useState([])
  const [factor,      setFactor]      = useState(null)
  const [filtro,      setFiltro]      = useState('todos')
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')

  // Procesamiento IA
  const [procesando,    setProcesando]    = useState(false)
  const [iaError,       setIaError]       = useState('')
  const [iaProgreso,    setIaProgreso]    = useState(0)
  const procesandoRef = useRef(false)

  // Exportación
  const [exportando,    setExportando]    = useState(false)
  const [exportError,   setExportError]   = useState('')
  const [soloValidados, setSoloValidados] = useState(false)

  // Offline / sync
  const [isOffline,     setIsOffline]     = useState(false)
  const [pendingCount,  setPendingCount]  = useState(0)
  const [syncing,       setSyncing]       = useState(false)
  const [storageWarn,   setStorageWarn]   = useState(false)

  // Detectar estado online/offline y sincronizar al recuperar red
  useEffect(() => {
    const online  = () => { setIsOffline(false); handleSync() }
    const offline = () => setIsOffline(true)
    setIsOffline(!navigator.onLine)
    setPendingCount(getPendingChanges().length)
    window.addEventListener('online',  online)
    window.addEventListener('offline', offline)
    return () => {
      window.removeEventListener('online',  online)
      window.removeEventListener('offline', offline)
    }
  }, [])

  // Fetch proyecto + conceptos cuando el router esté listo
  useEffect(() => {
    if (!router.isReady) return
    const id = router.query.id
    if (!id) return

    const tk = getToken()
    token.current = tk

    // Si estamos offline, cargar desde caché
    if (!navigator.onLine) {
      const cache = getProyectoCache(id)
      if (cache) {
        setProyecto(cache.proyecto)
        setConceptos(cache.conceptos)
      } else {
        setError('Sin conexión y sin caché disponible para este proyecto.')
      }
      setLoading(false)
      return
    }

    Promise.all([
      apiGet(`/proyectos?id=${id}`, tk),
      apiGet(`/proyectos/conceptos?proyecto_id=${id}`, tk),
      apiGet(`/proyectos/sobrecosto?proyecto_id=${id}`, tk).catch(() => null),
    ])
      .then(([proy, conc, sc]) => {
        setProyecto(proy)
        const lista = Array.isArray(conc) ? conc : []
        setConceptos(lista)
        // Guardar en caché para uso offline
        saveProyectoCache(proy, lista)
        if (getStorageUsedKB() > 4500) setStorageWarn(true)
        if (sc && (sc.indirectos || sc.financiamiento || sc.utilidad || sc.cargos)) {
          const f = (1 + sc.indirectos / 100) * (1 + sc.financiamiento / 100) * (1 + sc.utilidad / 100) * (1 + sc.cargos / 100)
          setFactor(parseFloat(f.toFixed(6)))
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [router.isReady, router.query.id])

  // Procesar todos los conceptos sin IA de forma secuencial
  async function procesarTodos() {
    const pendientes = conceptos.filter(c => !c.generado_ia)
    if (!pendientes.length) return

    setProcesando(true)
    setIaError('')
    setIaProgreso(0)
    procesandoRef.current = true

    for (let i = 0; i < pendientes.length; i++) {
      if (!procesandoRef.current) break
      const c = pendientes[i]
      try {
        const data = await apiPost(`/proyectos/procesar`, { concepto_id: c.id }, token.current)
        setConceptos(prev => prev.map(x =>
          x.id === c.id
            ? { ...x, generado_ia: 1, costo_directo: data.costo_directo }
            : x
        ))
      } catch (e) {
        setIaError(`Error en "${c.clave}": ${e.message}`)
      }
      setIaProgreso(i + 1)
    }

    procesandoRef.current = false
    setProcesando(false)
  }

  async function handleSync() {
    const cola = getPendingChanges()
    if (!cola.length || syncing) return
    setSyncing(true)
    try {
      const data = await apiPost(`/sync`, { cambios: cola }, token.current)
      clearPendingChanges(data.synced ?? [])
      setPendingCount(getPendingChanges().length)
    } catch {
      // Sin red todavía — reintentar al siguiente evento online
    } finally {
      setSyncing(false)
    }
  }

  function enqueueValidado(concepto_id) {
    enqueuePendingChange(concepto_id, 'validado', {})
    setPendingCount(getPendingChanges().length)
  }

  function enqueueModificado(concepto_id, detalle, herramienta_porcentaje) {
    enqueuePendingChange(concepto_id, 'modificado', { detalle, herramienta_porcentaje })
    setPendingCount(getPendingChanges().length)
  }

  function conceptosParaExportar() {
    return soloValidados ? conceptos.filter(c => c.validado_humano) : conceptos
  }

  async function handleExportPDF() {
    setExportando(true)
    setExportError('')
    try {
      const lista = conceptosParaExportar()
      const dm    = await fetchDetalleMap(lista, token.current)
      await exportPDF(proyecto, lista, dm, factor)
    } catch (e) {
      setExportError(e.message)
    } finally {
      setExportando(false)
    }
  }

  async function handleExportXLSX() {
    setExportando(true)
    setExportError('')
    try {
      await exportXLSX(proyecto, conceptosParaExportar(), factor)
    } catch (e) {
      setExportError(e.message)
    } finally {
      setExportando(false)
    }
  }

  async function handleExportCSV() {
    setExportando(true)
    setExportError('')
    try {
      const lista = conceptosParaExportar()
      const dm    = await fetchDetalleMap(lista, token.current)
      exportCSV(proyecto, lista, dm, factor)
    } catch (e) {
      setExportError(e.message)
    } finally {
      setExportando(false)
    }
  }

  function handleValidated(conceptoId) {
    setConceptos(prev => prev.map(c => c.id === conceptoId ? { ...c, validado_humano: 1 } : c))
    if (isOffline) enqueueValidado(conceptoId)
  }

  const pendientesIA = conceptos.filter(c => !c.generado_ia)
  const validados    = conceptos.filter(c => c.validado_humano)

  const conceptosFiltrados = conceptos.filter(c => {
    if (filtro === 'pendientes') return !c.validado_humano
    if (filtro === 'validados')  return c.validado_humano
    return true
  })

  if (!router.isReady || loading) {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="text-sm text-gray-400 text-center py-16">Cargando proyecto…</div>
        </Layout>
      </ProtectedRoute>
    )
  }

  if (error) {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="text-sm text-red-600 text-center py-16">{error}</div>
        </Layout>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <Layout>
        {/* Header del proyecto */}
        <div className="mb-6">
          <a href="/proyectos" className="text-sm text-gray-500 hover:text-primario">← Proyectos</a>
          <div className="flex items-start justify-between mt-2 flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">{proyecto?.nombre}</h1>
              {proyecto?.cliente && <p className="text-sm text-gray-500 mt-0.5">{proyecto.cliente}</p>}
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>{conceptos.length} conceptos</span>
              <span>·</span>
              <span className="text-green-600">{validados.length} validados</span>
              {pendientesIA.length > 0 && (
                <>
                  <span>·</span>
                  <span className="text-orange-500">{pendientesIA.length} sin procesar</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Banners offline / sync / storage */}
        {isOffline && (
          <div className="mb-4 flex items-center gap-2 bg-gray-800 text-white text-sm px-4 py-2.5 rounded-xl">
            <span className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
            <span>Sin conexión — los cambios se guardarán localmente y se sincronizarán al reconectarse.</span>
          </div>
        )}

        {!isOffline && pendingCount > 0 && (
          <div className="mb-4 flex items-center justify-between gap-2 bg-blue-50 border border-blue-200 text-sm px-4 py-2.5 rounded-xl">
            <span className="text-blue-800">
              {pendingCount} cambio{pendingCount !== 1 ? 's' : ''} pendiente{pendingCount !== 1 ? 's' : ''} de sincronizar
            </span>
            <button
              onClick={handleSync}
              disabled={syncing}
              className="text-xs bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {syncing ? 'Sincronizando…' : 'Sincronizar ahora'}
            </button>
          </div>
        )}

        {storageWarn && (
          <div className="mb-4 bg-amber-50 border border-amber-200 text-sm text-amber-800 px-4 py-2.5 rounded-xl">
            Almacenamiento local casi lleno — sincronice para liberar espacio.
          </div>
        )}

        {/* Dashboard de métricas */}
        <ResumenDashboard conceptos={conceptos} factor={factor} />

        {/* Procesar con IA */}
        {pendientesIA.length > 0 && !procesando && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-amber-800">
                {pendientesIA.length} concepto{pendientesIA.length !== 1 ? 's' : ''} sin procesar
              </p>
              <p className="text-xs text-amber-600 mt-0.5">
                La IA generará la estructura APU para cada concepto
              </p>
            </div>
            <button
              onClick={procesarTodos}
              data-testid="btn-procesar-ia"
              className="bg-amber-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-amber-700 transition"
            >
              Procesar con IA →
            </button>
          </div>
        )}

        {/* Progreso */}
        {procesando && (
          <ProcesoProgress
            conceptos={pendientesIA}
            procesados={iaProgreso}
            procesando={procesando}
            error={iaError}
          />
        )}

        {/* Sobrecosto */}
        <SobrecostoPanel
          proyectoId={proyecto?.id}
          token={token.current}
          onFactorChange={setFactor}
        />

        {/* Filtros + Exportación */}
        {conceptos.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            {/* Filtros de vista */}
            <div className="flex gap-2">
              {['todos', 'pendientes', 'validados'].map(f => (
                <button
                  key={f}
                  onClick={() => setFiltro(f)}
                  className={`text-sm px-3 py-1 rounded-full border transition capitalize ${
                    filtro === f
                      ? 'bg-primario text-white border-primario'
                      : 'border-gray-300 text-gray-600 hover:border-gray-400'
                  }`}
                >
                  {f === 'todos' ? `Todos (${conceptos.length})` : f === 'pendientes' ? `Pendientes (${conceptos.length - validados.length})` : `Validados (${validados.length})`}
                </button>
              ))}
            </div>

            {/* Botones de exportación — requiere al menos 1 concepto validado (spec M06) */}
            {conceptos.some(c => c.generado_ia) && (
              <div className="flex items-center gap-2 flex-wrap">
                {validados.length === 0 ? (
                  <span className="text-xs text-amber-600 border border-amber-200 bg-amber-50 px-3 py-1.5 rounded-lg">
                    Valida al menos 1 concepto para exportar
                  </span>
                ) : (
                  <>
                    <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={soloValidados}
                        onChange={e => setSoloValidados(e.target.checked)}
                        className="rounded"
                      />
                      Solo validados
                    </label>
                    <div className="h-4 border-l border-gray-200" />
                    <button
                      onClick={handleExportPDF}
                      data-testid="btn-export-pdf"
                      disabled={exportando}
                      className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition"
                    >
                      {exportando ? '…' : 'PDF'}
                    </button>
                    <button
                      onClick={handleExportXLSX}
                      data-testid="btn-export-xlsx"
                      disabled={exportando}
                      className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition"
                    >
                      {exportando ? '…' : 'Excel'}
                    </button>
                    <button
                      onClick={handleExportCSV}
                      data-testid="btn-export-csv"
                      disabled={exportando}
                      className="text-xs px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition"
                    >
                      {exportando ? '…' : 'Opus/Neodata'}
                    </button>
                    {exportError && (
                      <span className="text-xs text-red-500">{exportError}</span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tarjetas APU */}
        <div className="grid gap-3">
          {conceptosFiltrados.map(c => (
            <ConceptoCard
              key={c.id}
              concepto={c}
              token={token.current}
              factor={factor}
              onValidated={handleValidated}
            />
          ))}
        </div>

        {conceptosFiltrados.length === 0 && !loading && (
          <p className="text-sm text-gray-400 text-center py-8">
            {filtro === 'validados' ? 'No hay conceptos validados aún.' : 'No hay conceptos.'}
          </p>
        )}

        {/* Historial de actividad */}
        {proyecto && (
          <Historial proyectoId={proyecto.id} token={token.current} />
        )}
      </Layout>

      {/* Chat flotante — fuera del Layout para posicionamiento fixed */}
      {proyecto && (
        <ChatPanel proyectoId={proyecto.id} token={token.current} />
      )}
    </ProtectedRoute>
  )
}
