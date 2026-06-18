<?php
declare(strict_types=1);
/**
 * api/licencia/verificar.php — endpoint en el dashboard MAESTRO.
 *
 * Recibe:  POST { token, instancia, version }
 * Retorna: { valida: bool, vence: "YYYY-MM-DD"|null, cliente: string|null }
 *
 * No requiere JWT — el token de licencia es la credencial.
 */
require_once dirname(__DIR__) . '/config.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Método no permitido', 405);
}

$input    = body();
$token_in = trim($input['token'] ?? '');

if (!$token_in) {
    json_error('token requerido', 400);
}

$stmt = db()->prepare(
    "SELECT id, nombre, estatus, fecha_vencimiento
     FROM clientes
     WHERE token_licencia = ?
     LIMIT 1"
);
$stmt->execute([$token_in]);
$cliente = $stmt->fetch();

if (!$cliente) {
    json_ok(['valida' => false, 'vence' => null, 'cliente' => null]);
}

// Auto-actualizar estatus si está vencido (y no suspendido)
if ($cliente['estatus'] !== 'suspendido') {
    $dias = (int) round(
        (strtotime($cliente['fecha_vencimiento']) - strtotime(date('Y-m-d'))) / 86400
    );
    $nuevo_estatus = $dias < 0 ? 'vencido' : ($dias <= 30 ? 'proximo_vencer' : 'activo');
    if ($nuevo_estatus !== $cliente['estatus']) {
        db()->prepare("UPDATE clientes SET estatus = ? WHERE id = ?")
            ->execute([$nuevo_estatus, $cliente['id']]);
        $cliente['estatus'] = $nuevo_estatus;
    }
}

$valida = in_array($cliente['estatus'], ['activo', 'proximo_vencer'], true);

json_ok([
    'valida'  => $valida,
    'vence'   => $cliente['fecha_vencimiento'],
    'cliente' => $cliente['nombre'],
]);
