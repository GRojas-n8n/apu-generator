export const MAX_CACHED_CONCEPTS = 10

const KEY_PROYECTO = 'apu_proyecto_activo'
const KEY_PENDING  = 'apu_pending_changes'

// ─── Cache de proyecto ────────────────────────────────────────────────────────

export function saveProyectoCache(proyecto, conceptos) {
  const payload = {
    proyecto_id: proyecto.id,
    proyecto,
    conceptos:   conceptos.slice(0, MAX_CACHED_CONCEPTS),
    cached_at:   new Date().toISOString(),
  }
  try {
    localStorage.setItem(KEY_PROYECTO, JSON.stringify(payload))
  } catch {
    // Storage lleno — la UI debe verificar con getStorageUsedKB()
  }
}

export function getProyectoCache(proyectoId) {
  try {
    const raw = localStorage.getItem(KEY_PROYECTO)
    if (!raw) return null
    const data = JSON.parse(raw)
    return data.proyecto_id === proyectoId ? data : null
  } catch {
    return null
  }
}

// ─── Cola de cambios pendientes ───────────────────────────────────────────────

export function enqueuePendingChange(concepto_id, accion, data) {
  const cola = getPendingChanges()
  cola.push({
    uuid:        crypto.randomUUID ? crypto.randomUUID() : _fallbackUuid(),
    concepto_id,
    accion,
    data,
    timestamp:   new Date().toISOString(),
  })
  localStorage.setItem(KEY_PENDING, JSON.stringify(cola))
}

export function getPendingChanges() {
  try {
    const raw = localStorage.getItem(KEY_PENDING)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function clearPendingChanges(syncedIds) {
  if (!syncedIds.length) return
  const cola = getPendingChanges().filter(c => !syncedIds.includes(c.uuid))
  localStorage.setItem(KEY_PENDING, JSON.stringify(cola))
}

// ─── Uso de almacenamiento ────────────────────────────────────────────────────

export function getStorageUsedKB() {
  try {
    let bytes = 0
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      bytes += (key.length + (localStorage.getItem(key) ?? '').length) * 2
    }
    return Math.round(bytes / 1024)
  } catch {
    return 0
  }
}

// ─── Util ─────────────────────────────────────────────────────────────────────

function _fallbackUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}
