<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];

function verify_sc_proyecto(string $proyecto_id, string $emp_id): void
{
    $stmt = db()->prepare('SELECT id FROM proyectos WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$proyecto_id, $emp_id]);
    if (!$stmt->fetch()) json_error('Proyecto no encontrado', 404);
}

// ─── GET ──────────────────────────────────────────────────────────────────────
if ($method === 'GET') {
    $proyecto_id = trim($_GET['proyecto_id'] ?? '');
    if (!$proyecto_id) json_error('proyecto_id requerido');
    verify_sc_proyecto($proyecto_id, $emp_id);

    $stmt = db()->prepare('SELECT * FROM sobrecosto_config WHERE proyecto_id = ?');
    $stmt->execute([$proyecto_id]);
    $row = $stmt->fetch();
    json_ok($row ?: [
        'proyecto_id'    => $proyecto_id,
        'indirectos'     => 0,
        'financiamiento' => 0,
        'utilidad'       => 0,
        'cargos'         => 0,
        'factor_combinado' => 1,
    ]);
}

// ─── POST / PUT — upsert ──────────────────────────────────────────────────────
if ($method === 'POST' || $method === 'PUT') {
    $data        = body();
    $proyecto_id = trim($data['proyecto_id'] ?? '');
    if (!$proyecto_id) json_error('proyecto_id requerido');
    verify_sc_proyecto($proyecto_id, $emp_id);

    $ind  = (float)($data['indirectos']     ?? 0);
    $fin  = (float)($data['financiamiento'] ?? 0);
    $util = (float)($data['utilidad']       ?? 0);
    $car  = (float)($data['cargos']         ?? 0);

    $fc = (1 + $ind / 100) * (1 + $fin / 100) * (1 + $util / 100) * (1 + $car / 100);
    $fc = round($fc, 6);

    $id = uuid();
    db()->prepare(
        'INSERT INTO sobrecosto_config (id, proyecto_id, indirectos, financiamiento, utilidad, cargos)
         VALUES (?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE indirectos=?, financiamiento=?, utilidad=?, cargos=?'
    )->execute([$id, $proyecto_id, $ind, $fin, $util, $car, $ind, $fin, $util, $car]);

    // Recalcula precio_unitario en conceptos que ya tienen costo_directo
    db()->prepare(
        'UPDATE conceptos SET precio_unitario = ROUND(costo_directo * ?, 2)
         WHERE proyecto_id = ? AND costo_directo IS NOT NULL'
    )->execute([$fc, $proyecto_id]);

    json_ok(['ok' => true, 'factor_combinado' => $fc]);
}

json_error('Método no permitido', 405);
