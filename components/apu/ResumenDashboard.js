import { useEffect, useRef } from 'react'
import { calcResumenProyecto } from '@/lib/apu'

const fmt = (n) => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function ResumenDashboard({ conceptos, factor }) {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)

  const r = calcResumenProyecto(conceptos, factor)

  useEffect(() => {
    if (!chartRef.current || conceptos.length === 0) return

    let destroyed = false

    import('chart.js').then(({ Chart, ArcElement, DoughnutController, Tooltip, Legend }) => {
      if (destroyed) return
      Chart.register(ArcElement, DoughnutController, Tooltip, Legend)

      if (chartInstance.current) {
        chartInstance.current.destroy()
      }

      chartInstance.current = new Chart(chartRef.current, {
        type: 'doughnut',
        data: {
          labels: ['Validados', 'Pendientes'],
          datasets: [{
            data: [r.validados, r.total - r.validados],
            backgroundColor: ['#16a34a', '#e5e7eb'],
            borderWidth: 0,
          }],
        },
        options: {
          cutout: '70%',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: ctx => ` ${ctx.parsed} concepto${ctx.parsed !== 1 ? 's' : ''}`,
              },
            },
          },
        },
      })
    })

    return () => {
      destroyed = true
      chartInstance.current?.destroy()
    }
  }, [r.validados, r.total])

  if (conceptos.length === 0) return null

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
      {/* CD Total */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
        <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">CD Total</p>
        <p className="text-lg font-bold font-mono text-gray-800">${fmt(r.cdTotal)}</p>
        <p className="text-xs text-gray-400 mt-0.5">{r.generados} concepto{r.generados !== 1 ? 's' : ''} generados</p>
      </div>

      {/* PU Total */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
        <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">PU Total</p>
        {r.puTotal !== null
          ? <p className="text-lg font-bold font-mono text-gray-800">${fmt(r.puTotal)}</p>
          : <p className="text-sm text-gray-400 mt-1">Sin sobrecosto</p>
        }
        <p className="text-xs text-gray-400 mt-0.5">
          {r.puTotal !== null ? `Factor ×${factor.toFixed(4)}` : 'Configura el sobrecosto'}
        </p>
      </div>

      {/* % Validados */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
        <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Validados</p>
        <p className="text-lg font-bold text-gray-800">
          {r.validados}<span className="text-sm font-normal text-gray-400"> / {r.total}</span>
        </p>
        <div className="mt-1.5 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 rounded-full transition-all"
            style={{ width: `${r.pctValidados}%` }}
          />
        </div>
      </div>

      {/* Pie chart */}
      <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-3">
        <div className="relative w-14 h-14 shrink-0">
          <canvas ref={chartRef} width={56} height={56} />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">
            {Math.round(r.pctValidados)}%
          </span>
        </div>
        <div className="text-xs text-gray-500 space-y-1">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-600 shrink-0" />
            <span>{r.validados} validado{r.validados !== 1 ? 's' : ''}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-gray-200 shrink-0" />
            <span>{r.total - r.validados} pendiente{r.total - r.validados !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
