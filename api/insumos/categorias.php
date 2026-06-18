<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();
$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];

match ($method) {
    'GET'    => get_categorias($emp_id),
    'POST'   => create_categoria($emp_id),
    'DELETE' => delete_categoria($emp_id, trim($_GET['id'] ?? '')),
    default  => json_error('Método no permitido', 405),
};

function get_categorias(string $emp_id): never
{
    $stmt = db()->prepare('SELECT * FROM categorias_insumo WHERE empresa_id = ? ORDER BY nombre ASC');
    $stmt->execute([$emp_id]);
    json_ok(['categorias' => $stmt->fetchAll()]);
}

function create_categoria(string $emp_id): never
{
    $data   = body();
    $nombre = trim($data['nombre'] ?? '');
    if (!$nombre) {
        json_error('El nombre es requerido');
    }

    $check = db()->prepare('SELECT id FROM categorias_insumo WHERE empresa_id = ? AND nombre = ?');
    $check->execute([$emp_id, $nombre]);
    if ($check->fetch()) {
        json_error('Esta categoría ya existe', 409);
    }

    $id = uuid();
    db()->prepare('INSERT INTO categorias_insumo (id, empresa_id, nombre) VALUES (?,?,?)')->execute([$id, $emp_id, $nombre]);
    json_ok(['id' => $id, 'nombre' => $nombre], 201);
}

function delete_categoria(string $emp_id, string $id): never
{
    if (!$id) {
        json_error('ID requerido');
    }
    $stmt = db()->prepare('DELETE FROM categorias_insumo WHERE id = ? AND empresa_id = ?');
    $stmt->execute([$id, $emp_id]);
    if ($stmt->rowCount() === 0) {
        json_error('Categoría no encontrada', 404);
    }
    json_ok(['message' => 'Categoría eliminada']);
}
