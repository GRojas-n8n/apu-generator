<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];

function verify_proyecto_owns(string $proyecto_id, string $emp_id): void
{
    $stmt = db()->prepare('SELECT id FROM proyectos WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$proyecto_id, $emp_id]);
    if (!$stmt->fetch()) json_error('Proyecto no encontrado', 404);
}

// ─── GET ──────────────────────────────────────────────────────────────────────
if ($method === 'GET') {
    $id          = trim($_GET['id'] ?? '');
    $proyecto_id = trim($_GET['proyecto_id'] ?? '');

    if ($id) {
        $stmt = db()->prepare(
            'SELECT c.* FROM conceptos c JOIN proyectos p ON p.id = c.proyecto_id
             WHERE c.id = ? AND p.empresa_id = ?'
        );
        $stmt->execute([$id, $emp_id]);
        $row = $stmt->fetch();
        if (!$row) json_error('Concepto no encontrado', 404);
        json_ok($row);
    }

    if (!$proyecto_id) json_error('proyecto_id requerido');
    verify_proyecto_owns($proyecto_id, $emp_id);

    $stmt = db()->prepare(
        'SELECT * FROM conceptos WHERE proyecto_id = ? ORDER BY orden ASC, clave ASC'
    );
    $stmt->execute([$proyecto_id]);
    json_ok($stmt->fetchAll());
}

// ─── POST — lote ──────────────────────────────────────────────────────────────
if ($method === 'POST') {
    $data        = body();
    $proyecto_id = trim($data['proyecto_id'] ?? '');
    $conceptos   = $data['conceptos'] ?? [];

    if (!$proyecto_id) json_error('proyecto_id requerido');
    if (!is_array($conceptos) || !$conceptos) json_error('conceptos debe ser un array no vacío');
    verify_proyecto_owns($proyecto_id, $emp_id);

    $db   = db();
    $stmt = $db->prepare(
        'INSERT INTO conceptos (id, proyecto_id, clave, descripcion, unidad, cantidad, orden)
         VALUES (?,?,?,?,?,?,?)'
    );

    $ids = [];
    $db->beginTransaction();
    try {
        foreach ($conceptos as $i => $c) {
            $id = uuid();
            $stmt->execute([
                $id,
                $proyecto_id,
                trim($c['clave'] ?? "C-$i"),
                trim($c['descripcion'] ?? ''),
                strtoupper(trim($c['unidad'] ?? 'PZA')),
                (float)($c['cantidad'] ?? 0),
                (int)($c['orden'] ?? $i),
            ]);
            $ids[] = $id;
        }
        $db->commit();
    } catch (\Throwable $e) {
        $db->rollBack();
        json_error('Error al guardar conceptos: ' . $e->getMessage(), 500);
    }

    json_ok(['ids' => $ids, 'total' => count($ids)], 201);
}

// ─── PUT ──────────────────────────────────────────────────────────────────────
if ($method === 'PUT') {
    $id   = trim($_GET['id'] ?? '');
    $data = body();
    if (!$id) json_error('id requerido');

    $stmt = db()->prepare(
        'SELECT c.id FROM conceptos c JOIN proyectos p ON p.id = c.proyecto_id
         WHERE c.id = ? AND p.empresa_id = ?'
    );
    $stmt->execute([$id, $emp_id]);
    if (!$stmt->fetch()) json_error('Concepto no encontrado', 404);

    $allowed = ['clave', 'descripcion', 'unidad', 'cantidad', 'costo_directo',
                'precio_unitario', 'herramienta_porcentaje', 'validado_humano'];
    $sets = $params = [];
    foreach ($allowed as $col) {
        if (array_key_exists($col, $data)) {
            $sets[]   = "$col = ?";
            $params[] = $data[$col];
        }
    }
    if (!$sets) json_error('Sin campos a actualizar');
    $params[] = $id;
    db()->prepare('UPDATE conceptos SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    json_ok(['ok' => true]);
}

// ─── DELETE ───────────────────────────────────────────────────────────────────
if ($method === 'DELETE') {
    $id = trim($_GET['id'] ?? '');
    if (!$id) json_error('id requerido');
    db()->prepare(
        'DELETE c FROM conceptos c JOIN proyectos p ON p.id = c.proyecto_id
         WHERE c.id = ? AND p.empresa_id = ?'
    )->execute([$id, $emp_id]);
    json_ok(['ok' => true]);
}

json_error('Método no permitido', 405);
