/**
 * getDiasRestantes — días entre ahora y fecha_vencimiento (negativo si ya pasó)
 * @param {string} fechaVencimiento — ISO date string "YYYY-MM-DD"
 * @param {Date}   ahora            — inyectable para tests (default: new Date())
 */
export function getDiasRestantes(fechaVencimiento, ahora = new Date()) {
  const hoy = new Date(ahora);
  hoy.setUTCHours(0, 0, 0, 0);
  const vence = new Date(fechaVencimiento + 'T00:00:00Z');
  return Math.round((vence - hoy) / (1000 * 60 * 60 * 24));
}

/**
 * calcEstatus — determina estatus auto (respeta 'suspendido' manual)
 * Regla: ≤0 días → vencido | 1-30 días → proximo_vencer | >30 → activo
 */
export function calcEstatus(fechaVencimiento, estatusActual, ahora = new Date()) {
  if (estatusActual === 'suspendido') return 'suspendido';
  const dias = getDiasRestantes(fechaVencimiento, ahora);
  if (dias < 0) return 'vencido';
  if (dias <= 30) return 'proximo_vencer';
  return 'activo';
}

/** calcTotalMensual — renta base + licencias × costo por licencia */
export function calcTotalMensual(rentaMensual, licencias, costoLicencia) {
  return rentaMensual + licencias * costoLicencia;
}

/** calcIngresoProyectado — suma mensual de clientes activos y próximos a vencer */
export function calcIngresoProyectado(clientes) {
  return clientes
    .filter(c => c.estatus === 'activo' || c.estatus === 'proximo_vencer')
    .reduce((acc, c) => acc + calcTotalMensual(c.renta_mensual, c.licencias, c.costo_licencia), 0);
}

const ESTATUS_LABELS = {
  activo: '🟢 Activo',
  proximo_vencer: '🟡 Próximo a vencer',
  vencido: '🔴 Vencido',
  suspendido: '⚫ Suspendido',
};

export function formatEstatus(estatus) {
  return ESTATUS_LABELS[estatus] ?? estatus;
}

/**
 * clientesPorVencer — filtra clientes que vencen en [0, dias] días
 * Excluye suspendidos y vencidos
 */
export function clientesPorVencer(clientes, dias = 30, ahora = new Date()) {
  return clientes.filter(c => {
    if (c.estatus === 'suspendido') return false;
    const d = getDiasRestantes(c.fecha_vencimiento, ahora);
    return d >= 0 && d <= dias;
  });
}

/**
 * buildNotificacionTelegram — construye el mensaje de resumen diario
 * Formato: urgentes (≤7d) | próximos (8-30d) | vencidos | ingreso proyectado
 */
export function buildNotificacionTelegram(clientes, ahora = new Date()) {
  const urgentes = clientesPorVencer(clientes, 7, ahora);
  const proximos = clientesPorVencer(clientes, 30, ahora).filter(
    c => getDiasRestantes(c.fecha_vencimiento, ahora) > 7
  );
  const vencidos = clientes.filter(c => c.estatus === 'vencido');
  const ingreso = calcIngresoProyectado(clientes);

  const fmtMonto = n => n.toLocaleString('es-MX');
  const fmtDias = (c) => {
    const d = getDiasRestantes(c.fecha_vencimiento, ahora);
    if (d === 0) return 'vence hoy';
    if (d === 1) return 'vence mañana';
    return `vence en ${d} días`;
  };

  const lines = ['💰 APU Generator — Estado de rentas', ''];

  if (urgentes.length) {
    lines.push('🔴 Vencen pronto (≤7 días):');
    urgentes.forEach(c =>
      lines.push(`  - ${c.nombre} — ${fmtDias(c)} ($${fmtMonto(calcTotalMensual(c.renta_mensual, c.licencias, c.costo_licencia))}/mes)`)
    );
    lines.push('');
  }

  if (proximos.length) {
    lines.push('🟡 Vencen este mes (≤30 días):');
    proximos.forEach(c =>
      lines.push(`  - ${c.nombre} — ${fmtDias(c)} ($${fmtMonto(calcTotalMensual(c.renta_mensual, c.licencias, c.costo_licencia))}/mes)`)
    );
    lines.push('');
  }

  if (vencidos.length) {
    lines.push('🔴 Vencidos:');
    vencidos.forEach(c => {
      const d = Math.abs(getDiasRestantes(c.fecha_vencimiento, ahora));
      lines.push(`  - ${c.nombre} — vence hace ${d} días ($${fmtMonto(calcTotalMensual(c.renta_mensual, c.licencias, c.costo_licencia))}/mes) ⚠️`);
    });
    lines.push('');
  }

  const activos = clientes.filter(c => c.estatus === 'activo' || c.estatus === 'proximo_vencer').length;
  const suspendidos = clientes.filter(c => c.estatus === 'suspendido').length;

  lines.push(`💰 Ingreso mensual proyectado: $${fmtMonto(ingreso)}`);
  lines.push(`💰 Clientes activos: ${activos} | Suspendidos: ${suspendidos}`);

  return lines.join('\n');
}
