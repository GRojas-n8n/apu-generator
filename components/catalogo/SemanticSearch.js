import { useState } from 'react'
import { getToken } from '@/lib/auth'
import { apiFetch } from '@/lib/api'

export default function SemanticSearch({ tipo, onResults }) {
  const [query,     setQuery]     = useState('')
  const [semantico, setSemantico] = useState(false)
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState(null)

  async function handleSearch(e) {
    e.preventDefault()
    if (!query.trim()) return

    setLoading(true)
    setError(null)
    try {
      const data = await apiFetch(
        `/insumos/buscar?q=${encodeURIComponent(query)}&tipo=${tipo}&semantico=${semantico ? 1 : 0}`,
        { token: getToken() }
      )
      onResults(data.resultados)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleClear() {
    setQuery('')
    setError(null)
    onResults(null) // null = sin filtro activo
  }

  return (
    <div className="flex flex-col gap-2">
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Buscar por nombre..."
          data-testid="search-input"
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          data-testid="btn-buscar"
          className="bg-primario text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primario-dark transition-colors disabled:opacity-60"
        >
          {loading ? '...' : 'Buscar'}
        </button>
        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="text-gray-400 hover:text-gray-600 px-2 text-sm"
          >
            ✕
          </button>
        )}
      </form>

      <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none w-fit">
        <input
          type="checkbox"
          checked={semantico}
          onChange={e => setSemantico(e.target.checked)}
          data-testid="toggle-semantico"
          className="rounded"
        />
        Búsqueda semántica
        <span className="text-xs text-gray-400">(IA)</span>
      </label>

      {semantico && (
        <div
          data-testid="resultados-semanticos"
          className="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 w-fit"
        >
          Búsqueda semántica activa — la IA encuentra coincidencias conceptuales
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}
    </div>
  )
}
