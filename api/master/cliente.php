<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$u = require_auth();
require_role($u, ['master_admin']);

$method = $_SERVER['REQUEST_METHOD'];
$id     = trim($_GET['id'] ?? '');
if (!$id) json_error('id requerido');

function find_cliente(string $id): array
{
    $stmt = db()->prepare("SELECT * FROM clientes WHERE id = ?");
    $stmt->execute([$id]);
    $r = $stmt->fetch();
    if (!$r) json_error('Cliente no encontrado', 404);
    return $r;
}

function estatus_auto_c(string $fecha_vencimiento): string
{
    $dias = (int) round((strtotime($fecha_vencimiento) - strtotime(date('Y-m-d'))) / 86400);
    if ($dias < 0)  return 'vencido';
    if ($dias <= 30) return 'proximo_vencer';
    return 'activo';
}

// ── GET — detalle del cliente + historial de pagos + log ────────────────────
if ($method === 'GET') {
    $cliente = find_cliente($id);
    $cliente['total_mensual'] = round(
        (float)$cliente['renta_mensual'] + (int)$cliente['licencias'] * (float)$cliente['costo_licencia'],
        2
    );

    $stmt = db()->prepare("SELECT * FROM pagos_clientes WHERE cliente_id = ? ORDER BY fecha_pago DESC");
    $stmt->execute([$id]);
    $pagos = $stmt->fetchAll();

    $stmt = db()->prepare("SELECT * FROM licencia_log WHERE cliente_id = ? ORDER BY created_at DESC LIMIT 50");
    $stmt->execute([$id]);
    $log = $stmt->fetchAll();

    json_ok(['cliente' => $cliente, 'pagos' => $pagos, 'log' => $log]);
}

// ── PUT — acciones: renovar | suspender | reactivar | licencias ──────────────
if ($method === 'PUT') {
    $b      = body();
    $accion = $b['accion'] ?? '';
    $cliente = find_cliente($id);

    if ($accion === 'renovar') {
        $fecha = $b['fecha_vencimiento'] ?? '';
        if (!$fecha) json_error('fecha_vencimiento requerido');
        $estatus = estatus_auto_c($fecha);
        db()->prepare("UPDATE clientes SET fecha_vencimiento = ?, estatus = ? WHERE id = ?")
            ->execute([$fecha, $estatus, $id]);
        db()->prepare("INSERT INTO licencia_log (id, cliente_id, accion, detalle) VALUES (?, ?, 'renovada', ?)")
            ->execute([uuid(), $id, json_encode(['nueva_fecha' => $fecha])]);
        json_ok(['ok' => true, 'estatus' => $estatus]);
    }

    if ($accion === 'suspender') {
        if ($cliente['estatus'] === 'suspendido') json_error('El cliente ya está suspendido');
        db()->prepare("UPDATE clientes SET estatus = 'suspendido' WHERE id = ?")->execute([$id]);
        db()->prepare("INSERT INTO licencia_log (id, cliente_id, accion) VALUES (?, ?, 'suspendida')")
            ->execute([uuid(), $id]);
        json_ok(['ok' => true, 'estatus' => 'suspendido']);
    }

    if ($accion === 'reactivar') {
        $estatus = estatus_auto_c($cliente['fecha_vencimiento']);
        db()->prepare("UPDATE clientes SET estatus = ? WHERE id = ?")->execute([$estatus, $id]);
        db()->prepare("INSERT INTO licencia_log (id, cliente_id, accion) VALUES (?, ?, 'reactivada')")
            ->execute([uuid(), $id]);
        json_ok(['ok' => true, 'estatus' => $estatus]);
    }

    if ($accion === 'licencias') {
        $licencias = (int)($b['licencias'] ?? 0);
        if ($licencias < 1) json_error('licencias debe ser >= 1');
        $anterior = $cliente['licencias'];
        db()->prepare("UPDATE clientes SET licencias = ? WHERE id = ?")->execute([$licencias, $id]);
        db()->prepare("INSERT INTO licencia_log (id, cliente_id, accion, detalle) VALUES (?, ?, 'licencias_cambiadas', ?)")
            ->execute([uuid(), $id, json_encode(['anterior' => $anterior, 'nuevo' => $licencias])]);
        json_ok(['ok' => true, 'licencias' => $licencias]);
    }

    json_error('accion inválida — usa: renovar, suspender, reactivar, licencias');
}

json_error('Método no permitido', 405);
