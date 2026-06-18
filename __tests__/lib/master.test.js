import {
  getDiasRestantes,
  calcEstatus,
  calcTotalMensual,
  calcIngresoProyectado,
  formatEstatus,
  clientesPorVencer,
  buildNotificacionTelegram,
} from '../../lib/master';

// Fecha fija para todos los tests: 2026-06-17
const HOY = new Date('2026-06-17T12:00:00Z');

describe('getDiasRestantes', () => {
  it('devuelve positivo para fecha futura', () => {
    expect(getDiasRestantes('2026-07-17', HOY)).toBe(30);
  });

  it('devuelve 0 para hoy', () => {
    expect(getDiasRestantes('2026-06-17', HOY)).toBe(0);
  });

  it('devuelve negativo para fecha pasada', () => {
    expect(getDiasRestantes('2026-06-10', HOY)).toBe(-7);
  });

  it('devuelve 7 para exactamente 7 días', () => {
    expect(getDiasRestantes('2026-06-24', HOY)).toBe(7);
  });
});

describe('calcEstatus', () => {
  it('activo si vence en más de 30 días', () => {
    expect(calcEstatus('2026-08-01', 'activo', HOY)).toBe('activo');
  });

  it('proximo_vencer si vence en 30 días exactos', () => {
    expect(calcEstatus('2026-07-17', 'activo', HOY)).toBe('proximo_vencer');
  });

  it('proximo_vencer si vence en 7 días', () => {
    expect(calcEstatus('2026-06-24', 'activo', HOY)).toBe('proximo_vencer');
  });

  it('proximo_vencer si vence hoy (día 0)', () => {
    expect(calcEstatus('2026-06-17', 'activo', HOY)).toBe('proximo_vencer');
  });

  it('vencido si ya pasó la fecha', () => {
    expect(calcEstatus('2026-06-10', 'activo', HOY)).toBe('vencido');
  });

  it('mantiene suspendido sin importar la fecha', () => {
    expect(calcEstatus('2026-08-01', 'suspendido', HOY)).toBe('suspendido');
    expect(calcEstatus('2026-06-10', 'suspendido', HOY)).toBe('suspendido');
  });
});

describe('calcTotalMensual', () => {
  it('renta + licencias * costo_licencia', () => {
    expect(calcTotalMensual(3000, 5, 200)).toBe(4000);
  });

  it('costo_licencia cero → solo renta', () => {
    expect(calcTotalMensual(3000, 5, 0)).toBe(3000);
  });

  it('sin licencias extra', () => {
    expect(calcTotalMensual(2500, 1, 0)).toBe(2500);
  });
});

describe('calcIngresoProyectado', () => {
  const clientes = [
    { estatus: 'activo', renta_mensual: 3000, licencias: 2, costo_licencia: 500 },
    { estatus: 'proximo_vencer', renta_mensual: 2000, licencias: 1, costo_licencia: 0 },
    { estatus: 'vencido', renta_mensual: 1500, licencias: 3, costo_licencia: 200 },
    { estatus: 'suspendido', renta_mensual: 4000, licencias: 5, costo_licencia: 100 },
  ];

  it('suma activos y proximo_vencer, excluye vencidos y suspendidos', () => {
    // activo: 3000 + 2*500 = 4000
    // proximo_vencer: 2000 + 1*0 = 2000
    // total: 6000
    expect(calcIngresoProyectado(clientes)).toBe(6000);
  });

  it('devuelve 0 si no hay clientes activos', () => {
    const sin = [
      { estatus: 'vencido', renta_mensual: 1000, licencias: 1, costo_licencia: 0 },
      { estatus: 'suspendido', renta_mensual: 2000, licencias: 2, costo_licencia: 0 },
    ];
    expect(calcIngresoProyectado(sin)).toBe(0);
  });

  it('lista vacía devuelve 0', () => {
    expect(calcIngresoProyectado([])).toBe(0);
  });
});

describe('formatEstatus', () => {
  it('activo → 🟢 Activo', () => {
    expect(formatEstatus('activo')).toBe('🟢 Activo');
  });

  it('proximo_vencer → 🟡 Próximo a vencer', () => {
    expect(formatEstatus('proximo_vencer')).toBe('🟡 Próximo a vencer');
  });

  it('vencido → 🔴 Vencido', () => {
    expect(formatEstatus('vencido')).toBe('🔴 Vencido');
  });

  it('suspendido → ⚫ Suspendido', () => {
    expect(formatEstatus('suspendido')).toBe('⚫ Suspendido');
  });
});

describe('clientesPorVencer', () => {
  const clientes = [
    { nombre: 'A', fecha_vencimiento: '2026-06-20', estatus: 'activo' },   // 3 días
    { nombre: 'B', fecha_vencimiento: '2026-06-24', estatus: 'proximo_vencer' }, // 7 días
    { nombre: 'C', fecha_vencimiento: '2026-07-17', estatus: 'activo' },   // 30 días
    { nombre: 'D', fecha_vencimiento: '2026-08-01', estatus: 'activo' },   // 45 días
    { nombre: 'E', fecha_vencimiento: '2026-06-10', estatus: 'vencido' },  // -7 días
    { nombre: 'F', fecha_vencimiento: '2026-08-01', estatus: 'suspendido' },
  ];

  it('≤30 días excluye vencidos y suspendidos', () => {
    const res = clientesPorVencer(clientes, 30, HOY);
    expect(res.map(c => c.nombre)).toEqual(['A', 'B', 'C']);
  });

  it('≤7 días solo los urgentes', () => {
    const res = clientesPorVencer(clientes, 7, HOY);
    expect(res.map(c => c.nombre)).toEqual(['A', 'B']);
  });

  it('0 días solo los que vencen hoy', () => {
    const res = clientesPorVencer(clientes, 0, HOY);
    expect(res).toHaveLength(0);
  });
});

describe('buildNotificacionTelegram', () => {
  const clientes = [
    { nombre: 'Constructora XYZ', fecha_vencimiento: '2026-06-20', estatus: 'activo', renta_mensual: 4000, licencias: 1, costo_licencia: 0 },
    { nombre: 'Ing. Pérez', fecha_vencimiento: '2026-06-24', estatus: 'activo', renta_mensual: 3200, licencias: 2, costo_licencia: 0 },
    { nombre: 'Despacho García', fecha_vencimiento: '2026-07-10', estatus: 'activo', renta_mensual: 5500, licencias: 1, costo_licencia: 0 },
    { nombre: 'Obras del Sur', fecha_vencimiento: '2026-06-10', estatus: 'vencido', renta_mensual: 3000, licencias: 1, costo_licencia: 0 },
    { nombre: 'Suspendido SA', fecha_vencimiento: '2026-08-01', estatus: 'suspendido', renta_mensual: 2000, licencias: 1, costo_licencia: 0 },
  ];

  it('incluye encabezado APU Generator', () => {
    const msg = buildNotificacionTelegram(clientes, HOY);
    expect(msg).toContain('APU Generator');
  });

  it('lista clientes ≤7 días en sección roja', () => {
    const msg = buildNotificacionTelegram(clientes, HOY);
    expect(msg).toContain('Constructora XYZ');
    expect(msg).toContain('🔴');
  });

  it('lista clientes 8-30 días en sección amarilla', () => {
    const msg = buildNotificacionTelegram(clientes, HOY);
    expect(msg).toContain('Despacho García');
    expect(msg).toContain('🟡');
  });

  it('lista clientes vencidos', () => {
    const msg = buildNotificacionTelegram(clientes, HOY);
    expect(msg).toContain('Obras del Sur');
  });

  it('incluye ingreso proyectado', () => {
    const msg = buildNotificacionTelegram(clientes, HOY);
    // activos: 4000 + 3200 + 5500 = 12700
    expect(msg).toContain('12,700');
  });

  it('devuelve string no vacío', () => {
    const msg = buildNotificacionTelegram([], HOY);
    expect(typeof msg).toBe('string');
    expect(msg.length).toBeGreaterThan(0);
  });
});
