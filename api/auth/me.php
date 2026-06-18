<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error('Método no permitido', 405);
}

$auth = require_auth();

$stmt = db()->prepare(
    'SELECT u.id, u.empresa_id, u.email, u.nombre, u.rol,
            e.nombre AS empresa_nombre, e.logo_url, e.color_primario, e.sistema_nombre
     FROM usuarios u
     JOIN empresas e ON e.id = u.empresa_id
     WHERE u.id = ?
     LIMIT 1'
);
$stmt->execute([$auth['user_id']]);
$row = $stmt->fetch();

if (!$row) {
    json_error('Usuario no encontrado', 404);
}

json_ok([
    'user' => [
        'id'         => $row['id'],
        'nombre'     => $row['nombre'],
        'email'      => $row['email'],
        'rol'        => $row['rol'],
        'empresa_id' => $row['empresa_id'],
    ],
    'empresa' => [
        'nombre'         => $row['empresa_nombre'],
        'logo_url'       => $row['logo_url'],
        'color_primario' => $row['color_primario'],
        'sistema_nombre' => $row['sistema_nombre'],
    ],
]);
