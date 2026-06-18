<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];

// ─── GET ──────────────────────────────────────────────────────────────────────
if ($method === 'GET') {
    $id = trim($_GET['id'] ?? '');

    if ($id) {
        $stmt = db()->prepare(
            'SELECT p.*,
             (SELECT COUNT(*) FROM conceptos c WHERE c.proyecto_id = p.id) AS total_conceptos,
             (SELECT COUNT(*) FROM conceptos c WHERE c.proyecto_id = p.id AND c.validado_humano = 1) AS validados,
             (SELECT COUNT(*) FROM conceptos c WHERE c.proyecto_id = p.id AND c.generado_ia = 1) AS procesados
             FROM proyectos p WHERE p.id = ? AND p.empresa_id = ?'
        );
        $stmt->execute([$id, $emp_id]);
        $row = $stmt->fetch();
        if (!$row) json_error('Proyecto no encontrado', 404);
        json_ok($row);
    }

    $page   = max(1, (int)($_GET['page'] ?? 1));
    $limit  = min(50, max(1, (int)($_GET['limit'] ?? 20)));
    $offset = ($page - 1) * $limit;

    $cnt = db()->prepare('SELECT COUNT(*) FROM proyectos WHERE empresa_id = ?');
    $cnt->execute([$emp_id]);
    $total = (int)$cnt->fetchColumn();

    $stmt = db()->prepare(
        'SELECT p.*,
         (SELECT COUNT(*) FROM conceptos c WHERE c.proyecto_id = p.id) AS total_conceptos
         FROM proyectos p WHERE p.empresa_id = ?
         ORDER BY p.created_at DESC LIMIT ? OFFSET ?'
    );
    $stmt->execute([$emp_id, $limit, $offset]);
    json_ok(['items' => $stmt->fetchAll(), 'total' => $total, 'page' => $page, 'limit' => $limit]);
}

// ─── POST ─────────────────────────────────────────────────────────────────────
if ($method === 'POST') {
    $data   = body();
    $nombre = trim($data['nombre'] ?? '');
    if (!$nombre) json_error('El nombre del proyecto es requerido');

    $id      = uuid();
    $cliente = trim($data['cliente'] ?? '');
    $fecha   = $data['fecha_captura'] ?? null;

    db()->prepare('INSERT INTO proyectos (id, empresa_id, nombre, cliente, fecha_captura) VALUES (?,?,?,?,?)')
       ->execute([$id, $emp_id, $nombre, $cliente ?: null, $fecha ?: null]);

    json_ok(['id' => $id, 'nombre' => $nombre], 201);
}

// ─── PUT ──────────────────────────────────────────────────────────────────────
if ($method === 'PUT') {
    $id   = trim($_GET['id'] ?? '');
    $data = body();
    if (!$id) json_error('id requerido');

    $stmt = db()->prepare('SELECT id FROM proyectos WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$id, $emp_id]);
    if (!$stmt->fetch()) json_error('Proyecto no encontrado', 404);

    $allowed = ['nombre', 'cliente', 'fecha_captura', 'estatus'];
    $sets = $params = [];
    foreach ($allowed as $col) {
        if (array_key_exists($col, $data)) {
            $sets[]   = "$col = ?";
            $params[] = $data[$col];
        }
    }
    if (!$sets) json_error('Sin campos a actualizar');
    $params[] = $id;
    db()->prepare('UPDATE proyectos SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
    json_ok(['ok' => true]);
}

// ─── DELETE ───────────────────────────────────────────────────────────────────
if ($method === 'DELETE') {
    $id = trim($_GET['id'] ?? '');
    if (!$id) json_error('id requerido');
    db()->prepare('DELETE FROM proyectos WHERE id = ? AND empresa_id = ?')->execute([$id, $emp_id]);
    json_ok(['ok' => true]);
}

json_error('Método no permitido', 405);
