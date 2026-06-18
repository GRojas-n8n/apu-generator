<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$u = require_auth();
require_role($u, ['master_admin']);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_error('Método no permitido', 405);

// ── Ingreso proyectado (suma mensual de activos + próximos a vencer) ──────────
$stmt = db()->query(
    "SELECT renta_mensual, licencias, costo_licencia, estatus
     FROM clientes
     WHERE estatus IN ('activo','proximo_vencer')"
);
$ingreso_proyectado = 0.0;
foreach ($stmt->fetchAll() as $r) {
    $ingreso_proyectado += (float)$r['renta_mensual'] + (int)$r['licencias'] * (float)$r['costo_licencia'];
}

// ── Ingreso real (pagos confirmados en el mes actual) ────────────────────────
$mes_inicio = date('Y-m-01');
$mes_fin    = date('Y-m-t');
$stmt = db()->prepare(
    "SELECT COALESCE(SUM(monto), 0) AS total
     FROM pagos_clientes
     WHERE fecha_pago BETWEEN ? AND ?"
);
$stmt->execute([$mes_inicio, $mes_fin]);
$ingreso_real = (float)$stmt->fetch()['total'];

// ── Conteos por estatus ───────────────────────────────────────────────────────
$stmt  = db()->query("SELECT estatus, COUNT(*) AS cnt FROM clientes GROUP BY estatus");
$conts = [];
foreach ($stmt->fetchAll() as $r) {
    $conts[$r['estatus']] = (int)$r['cnt'];
}

json_ok([
    'ingreso_proyectado' => round($ingreso_proyectado, 2),
    'ingreso_real'       => round($ingreso_real, 2),
    'clientes' => [
        'activos'          => $conts['activo'] ?? 0,
        'proximos_vencer'  => $conts['proximo_vencer'] ?? 0,
        'vencidos'         => $conts['vencido'] ?? 0,
        'suspendidos'      => $conts['suspendido'] ?? 0,
        'total'            => array_sum($conts),
    ],
    'periodo' => ['inicio' => $mes_inicio, 'fin' => $mes_fin],
]);
