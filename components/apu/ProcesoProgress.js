export default function ProcesoProgress({ conceptos, procesados, procesando, error }) {
  const total = conceptos.length
  const pct   = total > 0 ? Math.round((procesados / total) * 100) : 0

  return (
    <div className="bg-white border border-blue-200 rounded-xl p-6 mb-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <div>
          <p className="font-semibold text-gray-800">Procesando con IA…</p>
          <p className="text-sm text-gray-500">{procesados} de {total} conceptos completados</p>
        </div>
      </div>

      <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
        <div
          className="bg-blue-500 h-2 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
      )}

      <div className="grid gap-1 max-h-48 overflow-y-auto mt-2">
        {conceptos.map((c, i) => {
          const done    = i < procesados
          const current = i === procesados && procesando
          return (
            <div key={c.id ?? i} className="flex items-center gap-2 text-sm py-0.5">
              {done    && <span className="text-green-500 w-4">✓</span>}
              {current && <span className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin inline-block" />}
              {!done && !current && <span className="text-gray-300 w-4">○</span>}
              <span className={done ? 'text-gray-500' : current ? 'text-blue-700 font-medium' : 'text-gray-400'}>
                {c.clave} — {c.descripcion}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
