import { useState, useRef, useEffect } from 'react'
import { checkRateLimit, MAX_PREGUNTAS_POR_MINUTO } from '@/lib/chat'

const API = process.env.NEXT_PUBLIC_API_URL

export default function ChatPanel({ proyectoId, token }) {
  const [open,      setOpen]      = useState(false)
  const [historial, setHistorial] = useState([])   // [{role, content, ts}] — solo sesión
  const [pregunta,  setPregunta]  = useState('')
  const [pensando,  setPensando]  = useState(false)
  const bottomRef = useRef(null)

  // Scroll al último mensaje
  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [historial, open])

  async function enviar() {
    const texto = pregunta.trim()
    if (!texto || pensando) return

    // Rate limit (spec M10)
    if (!checkRateLimit(historial)) {
      setHistorial(prev => [...prev, {
        role:    'assistant',
        content: `Un momento — estás haciendo muchas preguntas seguidas. Espera un momento antes de continuar. (Límite: ${MAX_PREGUNTAS_POR_MINUTO} por minuto)`,
        ts:      Date.now(),
      }])
      return
    }

    const msgUsuario = { role: 'user', content: texto, ts: Date.now() }
    setHistorial(prev => [...prev, msgUsuario])
    setPregunta('')
    setPensando(true)

    try {
      const res  = await fetch(`${API}/chat`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ pregunta: texto, proyecto_id: proyectoId }),
        signal:  AbortSignal.timeout(16000),    // margen sobre los 15s del backend
      })
      const data = await res.json()

      setHistorial(prev => [...prev, {
        role:    'assistant',
        content: res.ok ? data.respuesta : (data.error ?? 'Error desconocido'),
        ts:      Date.now(),
      }])
    } catch (e) {
      const esTimeout = e.name === 'TimeoutError' || e.name === 'AbortError'
      setHistorial(prev => [...prev, {
        role:    'assistant',
        content: esTimeout
          ? 'La IA tardó demasiado en responder. Intenta de nuevo.'
          : 'No se pudo conectar con la IA. Verifica tu conexión.',
        ts:      Date.now(),
        error:   true,
      }])
    } finally {
      setPensando(false)
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      enviar()
    }
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Abrir asistente IA"
        className="fixed bottom-6 right-6 z-50 bg-primario text-white w-12 h-12 rounded-full shadow-lg flex items-center justify-center hover:opacity-90 transition text-xl"
      >
        {open ? '✕' : '💬'}
      </button>

      {/* Panel lateral */}
      {open && (
        <div className="fixed bottom-20 right-6 z-50 w-80 sm:w-96 bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
             style={{ maxHeight: '70vh' }}>

          {/* Header */}
          <div className="bg-primario px-4 py-3 flex items-center justify-between shrink-0">
            <div>
              <p className="text-white text-sm font-semibold">Asistente IA</p>
              <p className="text-white/70 text-xs">Pregunta sobre este proyecto</p>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/80 hover:text-white text-lg leading-none">✕</button>
          </div>

          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {historial.length === 0 && (
              <div className="text-center py-6">
                <p className="text-xs text-gray-400">Puedes preguntar sobre costos, conceptos,<br/>avance o cualquier dato del proyecto.</p>
                <div className="mt-3 space-y-1">
                  {[
                    '¿Cuáles son los conceptos más caros?',
                    '¿Cuántos conceptos faltan validar?',
                    '¿Cuál es el costo directo total?',
                  ].map(sug => (
                    <button
                      key={sug}
                      onClick={() => { setPregunta(sug) }}
                      className="block w-full text-left text-xs bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 transition"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {historial.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-primario text-white rounded-br-sm'
                    : m.error
                      ? 'bg-red-50 text-red-700 border border-red-100 rounded-bl-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                }`}>
                  {m.content}
                </div>
              </div>
            ))}

            {pensando && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-500 text-xs px-3 py-2 rounded-2xl rounded-bl-sm flex items-center gap-1.5">
                  <span className="animate-pulse">●</span>
                  <span className="animate-pulse" style={{ animationDelay: '0.2s' }}>●</span>
                  <span className="animate-pulse" style={{ animationDelay: '0.4s' }}>●</span>
                  <span className="ml-1">La IA está pensando…</span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t border-gray-100 px-3 py-2 flex gap-2 items-end shrink-0">
            <textarea
              value={pregunta}
              onChange={e => setPregunta(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Escribe tu pregunta…"
              rows={1}
              maxLength={500}
              disabled={pensando}
              className="flex-1 resize-none text-xs border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primario disabled:opacity-50 transition"
              style={{ minHeight: 36, maxHeight: 96 }}
            />
            <button
              onClick={enviar}
              disabled={!pregunta.trim() || pensando}
              className="bg-primario text-white text-xs px-3 py-2 rounded-xl hover:opacity-90 disabled:opacity-40 transition shrink-0"
            >
              Enviar
            </button>
          </div>
        </div>
      )}
    </>
  )
}
