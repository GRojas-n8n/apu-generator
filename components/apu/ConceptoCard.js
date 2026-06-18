import React, { useState, useEffect, useCallback } from 'react'
import DetalleRow from './DetalleRow'
import { calcCostDirecto, calcPrecioUnitario } from '@/lib/apu'
import { apiGet, apiPost, apiPut } from '@/lib/api'

const fmt = (n) => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function ConceptoCard({ concepto: initial, token, factor, onValidated }) {
  const [concepto, setConcepto]   = useState(initial)
  const [detalle, setDetalle]     = useState([])
  const [open, setOpen]           = useState(false)
  const [loading, setLoading]         = useState(false)
  const [saving, setSaving]           = useState(false)
  const [dirty, setDirty]             = useState(false)
  const [error, setError]             = useState('')
  const [regenerando, setRegenerando] = useState(false)
  const [refreshKey, setRefreshKey]   = useState(0)

  const herrPct = parseFloat(concepto.herramienta_porcentaje) || 3
  const cd      = calcCostDirecto(detalle, herrPct)
  const pu      = factor ? calcPrecioUnitario(cd.total, factor) : null

  // Fetch detalle on open (refreshKey fuerza re-fetch tras regenerar)
  useEffect(() => {
    if (!open || !concepto.generado_ia) return
    setLoading(true)
    apiGet(`/proyectos/detalle?concepto_id=${concepto.id}`, token)
      .then(rows => setDetalle(rows))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [open, concepto.id, concepto.generado_ia, token, refreshKey])

  const handleChange = useCallback((updated) => {
    setDetalle(prev => prev.map(r => r.id === updated.id ? updated : r))
    setDirty(true)
  }, [])

  const handleDelete = useCallback((id) => {
    setDetalle(prev => prev.filter(r => r.id !== id))
    setDirty(true)
  }, [])

  function addRow(tipo) {
    const newRow = {
      id:             `new-${Date.now()}`,
      concepto_id:    concepto.id,
      tipo,
      nombre:         '',
      unidad:         tipo === 'mano_obra' ? 'cuadrilla' : tipo === 'maquinaria' ? 'hr' : '',
      cantidad:       0,
      precio_unitario: 0,
      desperdicio:    0,
    }
    setDetalle(prev => [...prev, newRow])
    setDirty(true)
  }

  async function saveChanges() {
    setSaving(true)
    setError('')
    try {
      const data = await apiPut(`/proyectos/detalle?concepto_id=${concepto.id}`, { detalle }, token)
      setConcepto(prev => ({ ...prev, costo_directo: data.costo_directo }))
      setDirty(false)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  async function regenerar() {
    setRegenerando(true)
    setError('')
    try {
      const data = await apiPost(
        '/proyectos/procesar',
        { concepto_id: concepto.id },
        token
      )
      setConcepto(prev => ({ ...prev, generado_ia: 1, costo_directo: data.costo_directo }))
      setDetalle([])
      setRefreshKey(k => k + 1)
    } catch (e) {
      setError(e.message)
    } finally {
      setRegenerando(false)
    }
  }

  async function validate() {
    setSaving(true)
    try {
      await apiPost('/proyectos/validar', { concepto_id: concepto.id }, token)
      setConcepto(prev => ({ ...prev, validado_humano: 1 }))
      if (onValidated) onValidated(concepto.id)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const statusBadge = concepto.validado_humano
    ? 'bg-green-100 text-green-700'
    : concepto.generado_ia
      ? 'bg-blue-100 text-blue-700'
      : 'bg-gray-100 text-gray-500'

  const statusLabel = concepto.validado_humano
    ? 'Validado'
    : concepto.generado_ia
      ? 'Generado IA'
      : 'Pendiente'

  return (
    <div
      className={`bg-white border rounded-xl overflow-hidden transition-all ${concepto.validado_humano ? 'border-green-200' : 'border-gray-200'}`}
      data-testid="concepto-card"
    >
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-xs text-gray-500 shrink-0">{concepto.clave}</span>
          <span className="font-medium text-gray-800 truncate">{concepto.descripcion}</span>
          <span className="text-xs text-gray-400 shrink-0">{concepto.unidad} × {parseFloat(concepto.cantidad).toLocaleString('es-MX')}</span>
        </div>
        <div className="flex items-center gap-3 shrink-0 ml-4">
          {concepto.costo_directo && (
            <span className="text-sm font-mono text-gray-600">CD: ${fmt(concepto.costo_directo)}</span>
          )}
          {pu && (
            <span className="text-sm font-mono font-semibold text-gray-800">PU: ${fmt(pu)}</span>
          )}
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge}`}>
            {statusLabel}
          </span>
          <span className="text-gray-400">{open ? '▲' : '▼'}</span>
        </div>
      </button>

      {/* Body */}
      {open && (
        <div className="border-t border-gray-100">
          {loading && (
            <p className="text-sm text-gray-400 text-center py-6">Cargando…</p>
          )}

          {!loading && concepto.generado_ia && (
            <>
              {/* Tabla de detalle */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-xs text-gray-500">
                      <th className="px-3 py-2 text-left">Insumo</th>
                      <th className="px-3 py-2 text-left">Unidad</th>
                      <th className="px-3 py-2 text-right">Cantidad</th>
                      <th className="px-3 py-2 text-right">P.U.</th>
                      <th className="px-3 py-2 text-center">Desperdicio</th>
                      <th className="px-3 py-2 text-right">Subtotal</th>
                      <th className="px-3 py-2 w-20"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {['material', 'mano_obra', 'maquinaria'].map(tipo => {
                      const rows = detalle.filter(d => d.tipo === tipo)
                      if (!rows.length) return null
                      const label = { material: 'MATERIALES', mano_obra: 'MANO DE OBRA', maquinaria: 'MAQUINARIA' }[tipo]
                      const sub   = { material: cd.sm, mano_obra: cd.smo, maquinaria: cd.smaq }[tipo]
                      return (
                        <React.Fragment key={tipo}>
                          <tr className="bg-gray-50">
                            <td colSpan={5} className="px-3 py-1 text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</td>
                            <td className="px-3 py-1 text-xs font-mono text-right font-semibold text-gray-600">${fmt(sub)}</td>
                            <td />
                          </tr>
                          {rows.map(row => (
                            <DetalleRow
                              key={row.id}
                              row={row}
                              onChange={handleChange}
                              onDelete={() => handleDelete(row.id)}
                            />
                          ))}
                        </React.Fragment>
                      )
                    })}

                    {/* Herramienta */}
                    <tr className="bg-gray-50">
                      <td colSpan={5} className="px-3 py-1 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        HERRAMIENTA MENOR ({herrPct}% MO)
                      </td>
                      <td className="px-3 py-1 text-xs font-mono text-right font-semibold text-gray-600">${fmt(cd.sh)}</td>
                      <td />
                    </tr>

                    {/* Total CD */}
                    <tr className="border-t-2 border-gray-300">
                      <td colSpan={5} className="px-3 py-2 font-bold text-sm text-gray-700 uppercase">Costo Directo Total</td>
                      <td className="px-3 py-2 font-bold font-mono text-sm text-right text-gray-900">${fmt(cd.total)}</td>
                      <td />
                    </tr>

                    {/* PU */}
                    {factor && (
                      <tr className="bg-blue-50">
                        <td colSpan={5} className="px-3 py-2 font-bold text-sm text-blue-800 uppercase">
                          Precio Unitario (×{factor.toFixed(4)})
                        </td>
                        <td className="px-3 py-2 font-bold font-mono text-sm text-right text-blue-900">${fmt(pu)}</td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Acciones */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50 gap-3 flex-wrap">
                <div className="flex gap-2">
                  {['material', 'mano_obra', 'maquinaria'].map(tipo => (
                    <button
                      key={tipo}
                      onClick={() => addRow(tipo)}
                      className="text-xs border border-gray-300 text-gray-600 px-2 py-1 rounded hover:bg-white transition"
                    >
                      + {tipo === 'material' ? 'Material' : tipo === 'mano_obra' ? 'Mano obra' : 'Maquinaria'}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2 items-center">
                  {error && <span className="text-xs text-red-600">{error}</span>}
                  {dirty && (
                    <button
                      onClick={saveChanges}
                      disabled={saving}
                      className="text-sm bg-gray-700 text-white px-3 py-1.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 transition"
                    >
                      {saving ? 'Guardando…' : 'Guardar cambios'}
                    </button>
                  )}
                  {!concepto.validado_humano && !dirty && (
                    <button
                      onClick={validate}
                      data-testid="btn-validar"
                      disabled={saving || detalle.length === 0}
                      className="text-sm bg-green-600 text-white px-3 py-1.5 rounded-lg hover:bg-green-700 disabled:opacity-50 transition"
                    >
                      Validar concepto
                    </button>
                  )}
                  {concepto.validado_humano && (
                    <span className="text-sm text-green-600 font-medium">Concepto validado ✓</span>
                  )}
                  <button
                    onClick={regenerar}
                    data-testid="btn-regenerar"
                    disabled={regenerando || saving}
                    className="text-sm border border-gray-300 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-white disabled:opacity-50 transition"
                  >
                    {regenerando ? 'Regenerando…' : '↺ Regenerar IA'}
                  </button>
                </div>
              </div>
            </>
          )}

          {!loading && !concepto.generado_ia && (
            <div className="px-4 py-6 text-center text-gray-400 text-sm">
              <p>Este concepto aún no ha sido procesado por IA.</p>
              <button
                onClick={regenerar}
                data-testid="btn-procesar-individual"
                disabled={regenerando}
                className="mt-3 text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {regenerando ? 'Procesando…' : 'Procesar con IA'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
