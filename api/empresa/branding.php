<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error('Método no permitido', 405);
}

// Detecta empresa por dominio (HTTP_HOST). Si no coincide, devuelve defaults.
$host = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');

$stmt = db()->prepare(
    "SELECT nombre, logo_url, color_primario, sistema_nombre
     FROM empresas
     WHERE REPLACE(REPLACE(nombre, ' ', ''), '.', '') LIKE ?
        OR ? LIKE CONCAT('%', LOWER(REPLACE(nombre, ' ', '-')), '%')
     LIMIT 1"
);
$stmt->execute([$host, strtolower($host)]);
$empresa = $stmt->fetch();

if (!$empresa) {
    json_ok([
        'nombre'         => 'APU Generator',
        'logo_url'       => null,
        'color_primario' => '#1e293b',
        'sistema_nombre' => 'APU Generator',
    ]);
}

json_ok($empresa);
