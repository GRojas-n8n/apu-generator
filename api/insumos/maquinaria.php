<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();
$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];
$id     = trim($_GET['id'] ?? '');

match ($method) {
    'GET'    => get_maquinaria($emp_id),
    'POST'   => create_maquinaria($emp_id),
    'PUT'    => update_maquinaria($emp_id, $id),
    'DELETE' => delete_maquinaria($emp_id, $id),
    default  => json_error('Método no permitido', 405),
};

function get_maquinaria(string $emp_id): never
{
    $page     = max(1, (int)($_GET['page'] ?? 1));
    $per_page = min(100, max(1, (int)($_GET['per_page'] ?? 50)));
    $offset   = ($page - 1) * $per_page;
    $buscar   = trim($_GET['buscar'] ?? '');

    $where  = ['empresa_id = ?'];
    $params = [$emp_id];
    if ($buscar !== '') {
        $where[]  = 'nombre LIKE ?';
        $params[] = "%$buscar%";
    }
    $sql_where = 'WHERE ' . implode(' AND ', $where);

    $total = db()->prepare("SELECT COUNT(*) FROM maquinaria $sql_where");
    $total->execute($params);
    $count = (int)$total->fetchColumn();

    $stmt = db()->prepare("SELECT * FROM maquinaria $sql_where ORDER BY nombre ASC LIMIT ? OFFSET ?");
    $stmt->execute([...$params, $per_page, $offset]);

    json_ok(['items' => $stmt->fetchAll(), 'total' => $count, 'page' => $page, 'per_page' => $per_page]);
}

function create_maquinaria(string $emp_id): never
{
    $data = body();
    if (empty(trim($data['nombre'] ?? ''))) {
        json_error('El nombre es requerido', 422);
    }

    $id = uuid();
    db()->prepare(
        'INSERT INTO maquinaria (id, empresa_id, nombre, costo_horario, rendimiento_horario)
         VALUES (?,?,?,?,?)'
    )->execute([$id, $emp_id, trim($data['nombre']), (float)($data['costo_horario'] ?? 0), (float)($data['rendimiento_horario'] ?? 0)]);

    $stmt = db()->prepare('SELECT * FROM maquinaria WHERE id = ?');
    $stmt->execute([$id]);
    json_ok($stmt->fetch(), 201);
}

function update_maquinaria(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $data = body();
    if (empty(trim($data['nombre'] ?? ''))) {
        json_error('El nombre es requerido', 422);
    }
    $stmt = db()->prepare(
        'UPDATE maquinaria SET nombre=?, costo_horario=?, rendimiento_horario=?, updated_at=NOW()
         WHERE id = ? AND empresa_id = ?'
    );
    $stmt->execute([trim($data['nombre']), (float)($data['costo_horario'] ?? 0), (float)($data['rendimiento_horario'] ?? 0), $id, $emp_id]);
    if ($stmt->rowCount() === 0) {
        json_error('Registro no encontrado', 404);
    }
    $stmt2 = db()->prepare('SELECT * FROM maquinaria WHERE id = ?');
    $stmt2->execute([$id]);
    json_ok($stmt2->fetch());
}

function delete_maquinaria(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $stmt = db()->prepare('DELETE FROM maquinaria WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$id, $emp_id]);
    if ($stmt->rowCount() === 0) {
        json_error('Registro no encontrado', 404);
    }
    json_ok(['message' => 'Eliminado correctamente']);
}
