<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();
$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];
$id     = trim($_GET['id'] ?? '');

match ($method) {
    'GET'    => get_materiales($emp_id),
    'POST'   => create_material($emp_id),
    'PUT'    => update_material($emp_id, $id),
    'DELETE' => delete_material($emp_id, $id),
    default  => json_error('Método no permitido', 405),
};

function get_materiales(string $emp_id): never
{
    $page     = max(1, (int)($_GET['page'] ?? 1));
    $per_page = min(100, max(1, (int)($_GET['per_page'] ?? 50)));
    $offset   = ($page - 1) * $per_page;
    $buscar   = trim($_GET['buscar'] ?? '');
    $categoria = trim($_GET['categoria'] ?? '');

    $where  = ['empresa_id = ?'];
    $params = [$emp_id];

    if ($buscar !== '') {
        $where[]  = 'nombre LIKE ?';
        $params[] = "%$buscar%";
    }
    if ($categoria !== '') {
        $where[]  = 'categoria = ?';
        $params[] = $categoria;
    }

    $sql_where = 'WHERE ' . implode(' AND ', $where);

    $total = db()->prepare("SELECT COUNT(*) FROM materiales $sql_where");
    $total->execute($params);
    $count = (int)$total->fetchColumn();

    $stmt = db()->prepare("SELECT * FROM materiales $sql_where ORDER BY nombre ASC LIMIT ? OFFSET ?");
    $stmt->execute([...$params, $per_page, $offset]);

    json_ok([
        'items'    => $stmt->fetchAll(),
        'total'    => $count,
        'page'     => $page,
        'per_page' => $per_page,
    ]);
}

function validate_material(array $data): array
{
    $errors = [];
    if (empty(trim($data['nombre'] ?? ''))) {
        $errors[] = 'El nombre es requerido';
    }
    if (empty(trim($data['unidad'] ?? ''))) {
        $errors[] = 'La unidad es requerida';
    }
    $precio = $data['precio'] ?? null;
    if ($precio === null || (float)$precio <= 0) {
        $errors[] = 'El precio debe ser mayor a 0';
    }
    return $errors;
}

function create_material(string $emp_id): never
{
    $data   = body();
    $errors = validate_material($data);
    if ($errors) {
        json_ok(['errors' => $errors], 422);
    }

    $id = uuid();
    db()->prepare(
        'INSERT INTO materiales (id, empresa_id, nombre, unidad, precio, desperdicio, categoria, proveedor)
         VALUES (?,?,?,?,?,?,?,?)'
    )->execute([
        $id,
        $emp_id,
        trim($data['nombre']),
        trim($data['unidad']),
        (float)$data['precio'],
        (float)($data['desperdicio'] ?? 5.0),
        trim($data['categoria'] ?? ''),
        trim($data['proveedor'] ?? ''),
    ]);

    $stmt = db()->prepare('SELECT * FROM materiales WHERE id = ?');
    $stmt->execute([$id]);
    json_ok($stmt->fetch(), 201);
}

function update_material(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }

    $data   = body();
    $errors = validate_material($data);
    if ($errors) {
        json_ok(['errors' => $errors], 422);
    }

    $stmt = db()->prepare(
        'UPDATE materiales SET nombre=?, unidad=?, precio=?, desperdicio=?, categoria=?, proveedor=?, updated_at=NOW()
         WHERE id = ? AND empresa_id = ?'
    );
    $stmt->execute([
        trim($data['nombre']),
        trim($data['unidad']),
        (float)$data['precio'],
        (float)($data['desperdicio'] ?? 5.0),
        trim($data['categoria'] ?? ''),
        trim($data['proveedor'] ?? ''),
        $id,
        $emp_id,
    ]);

    if ($stmt->rowCount() === 0) {
        json_error('Material no encontrado', 404);
    }

    $stmt2 = db()->prepare('SELECT * FROM materiales WHERE id = ?');
    $stmt2->execute([$id]);
    json_ok($stmt2->fetch());
}

function delete_material(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $stmt = db()->prepare('DELETE FROM materiales WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$id, $emp_id]);

    if ($stmt->rowCount() === 0) {
        json_error('Material no encontrado', 404);
    }
    json_ok(['message' => 'Material eliminado']);
}
