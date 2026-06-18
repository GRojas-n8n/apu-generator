<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();
$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];
$id     = trim($_GET['id'] ?? '');

match ($method) {
    'GET'    => get_mano_obra($emp_id),
    'POST'   => create_mano_obra($emp_id),
    'PUT'    => update_mano_obra($emp_id, $id),
    'DELETE' => delete_mano_obra($emp_id, $id),
    default  => json_error('Método no permitido', 405),
};

function get_mano_obra(string $emp_id): never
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

    $total = db()->prepare("SELECT COUNT(*) FROM mano_obra $sql_where");
    $total->execute($params);
    $count = (int)$total->fetchColumn();

    $stmt = db()->prepare("SELECT * FROM mano_obra $sql_where ORDER BY nombre ASC LIMIT ? OFFSET ?");
    $stmt->execute([...$params, $per_page, $offset]);

    json_ok([
        'items'    => $stmt->fetchAll(),
        'total'    => $count,
        'page'     => $page,
        'per_page' => $per_page,
    ]);
}

function validate_mano_obra(array $data): array
{
    $errors = [];
    if (empty(trim($data['nombre'] ?? ''))) {
        $errors[] = 'El nombre es requerido';
    }
    if (isset($data['salario_real']) && (float)$data['salario_real'] < 0) {
        $errors[] = 'El salario real no puede ser negativo';
    }
    return $errors;
}

function create_mano_obra(string $emp_id): never
{
    $data   = body();
    $errors = validate_mano_obra($data);
    if ($errors) {
        json_ok(['errors' => $errors], 422);
    }

    $id = uuid();
    db()->prepare(
        'INSERT INTO mano_obra (id, empresa_id, nombre, cuadrilla, rendimiento_diario, salario_real, fsr)
         VALUES (?,?,?,?,?,?,?)'
    )->execute([
        $id, $emp_id,
        trim($data['nombre']),
        trim($data['cuadrilla'] ?? ''),
        (float)($data['rendimiento_diario'] ?? 0),
        (float)($data['salario_real'] ?? 0),
        (float)($data['fsr'] ?? 1.0),
    ]);

    $stmt = db()->prepare('SELECT * FROM mano_obra WHERE id = ?');
    $stmt->execute([$id]);
    json_ok($stmt->fetch(), 201);
}

function update_mano_obra(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $data   = body();
    $errors = validate_mano_obra($data);
    if ($errors) {
        json_ok(['errors' => $errors], 422);
    }

    $stmt = db()->prepare(
        'UPDATE mano_obra SET nombre=?, cuadrilla=?, rendimiento_diario=?, salario_real=?, fsr=?, updated_at=NOW()
         WHERE id = ? AND empresa_id = ?'
    );
    $stmt->execute([
        trim($data['nombre']),
        trim($data['cuadrilla'] ?? ''),
        (float)($data['rendimiento_diario'] ?? 0),
        (float)($data['salario_real'] ?? 0),
        (float)($data['fsr'] ?? 1.0),
        $id, $emp_id,
    ]);

    if ($stmt->rowCount() === 0) {
        json_error('Registro no encontrado', 404);
    }

    $stmt2 = db()->prepare('SELECT * FROM mano_obra WHERE id = ?');
    $stmt2->execute([$id]);
    json_ok($stmt2->fetch());
}

function delete_mano_obra(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $stmt = db()->prepare('DELETE FROM mano_obra WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$id, $emp_id]);

    if ($stmt->rowCount() === 0) {
        json_error('Registro no encontrado', 404);
    }
    json_ok(['message' => 'Eliminado correctamente']);
}
