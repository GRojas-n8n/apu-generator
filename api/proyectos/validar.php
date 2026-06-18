<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
require_once dirname(__DIR__) . '/lib/actividad.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido', 405);

$auth        = require_auth();
$emp_id      = $auth['empresa_id'];
$data        = body();
$concepto_id = trim($data['concepto_id'] ?? '');
$validado    = isset($data['validado']) ? (bool)$data['validado'] : true;

if (!$concepto_id) json_error('concepto_id requerido');

$stmt = db()->prepare(
    'UPDATE conceptos c
     JOIN proyectos p ON p.id = c.proyecto_id
     SET c.validado_humano = ?
     WHERE c.id = ? AND p.empresa_id = ?'
);
$stmt->execute([(int)$validado, $concepto_id, $emp_id]);

if ($stmt->rowCount() === 0) json_error('Concepto no encontrado', 404);

// Obtener proyecto_id para el log
$proy = db()->prepare('SELECT proyecto_id, clave, descripcion FROM conceptos WHERE id = ?');
$proy->execute([$concepto_id]);
$c = $proy->fetch();

log_actividad(
    $c['proyecto_id'],
    $auth['user_id'],
    'usuario_valido',
    "[{$c['clave']}] {$c['descripcion']}"
);

json_ok(['ok' => true, 'validado_humano' => $validado]);
