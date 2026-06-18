<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
require_once dirname(__DIR__) . '/lib/jwt.php';
require_once dirname(__DIR__) . '/lib/licencia.php';

handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Método no permitido', 405);
}

$body  = body();
$email = trim($body['email'] ?? '');
$pass  = $body['password'] ?? '';

if (!$email || !$pass) {
    json_error('Email y contraseña son requeridos');
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    json_error('Email inválido');
}

$stmt = db()->prepare(
    'SELECT u.id, u.empresa_id, u.email, u.nombre, u.rol, u.password_hash,
            e.nombre AS empresa_nombre, e.logo_url, e.color_primario, e.sistema_nombre, e.estatus
     FROM usuarios u
     JOIN empresas e ON e.id = u.empresa_id
     WHERE u.email = ?
     LIMIT 1'
);
$stmt->execute([$email]);
$row = $stmt->fetch();

if (!$row || !password_verify($pass, $row['password_hash'])) {
    json_error('Credenciales inválidas', 401);
}

if ($row['estatus'] !== 'activa' && $row['rol'] !== 'master_admin') {
    json_error('Empresa bloqueada o suspendida. Contacta al administrador.', 403);
}

// Verificación de licencia V2 (solo instalaciones cliente, no el maestro)
if ($row['rol'] !== 'master_admin' && !verificarLicencia()) {
    json_error('Licencia inactiva o vencida. Contacta a tu proveedor para renovar.', 403);
}

$token = jwt_encode([
    'user_id'    => $row['id'],
    'empresa_id' => $row['empresa_id'],
    'rol'        => $row['rol'],
    'nombre'     => $row['nombre'],
]);

json_ok([
    'token' => $token,
    'user'  => [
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
