<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$u = require_auth();
require_role($u, ['master_admin']);

$method     = $_SERVER['REQUEST_METHOD'];
$cliente_id = trim($_GET['cliente_id'] ?? '');

// ── GET — historial de pagos de un cliente ───────────────────────────────────
if ($method === 'GET') {
    if (!$cliente_id) json_error('cliente_id requerido');
    $stmt = db()->prepare("SELECT * FROM pagos_clientes WHERE cliente_id = ? ORDER BY fecha_pago DESC");
    $stmt->execute([$cliente_id]);
    json_ok($stmt->fetchAll());
}

// ── POST — registrar pago recibido ───────────────────────────────────────────
if ($method === 'POST') {
    $b = body();
    foreach (['cliente_id', 'monto', 'fecha_pago'] as $f) {
        if (empty($b[$f])) json_error("Campo requerido: $f");
    }

    // Verificar que el cliente existe
    $stmt = db()->prepare("SELECT id FROM clientes WHERE id = ?");
    $stmt->execute([$b['cliente_id']]);
    if (!$stmt->fetch()) json_error('Cliente no encontrado', 404);

    $id = uuid();
    db()->prepare(
        "INSERT INTO pagos_clientes (id, cliente_id, monto, concepto, fecha_pago, metodo_pago)
         VALUES (?, ?, ?, ?, ?, ?)"
    )->execute([
        $id,
        $b['cliente_id'],
        (float)$b['monto'],
        $b['concepto'] ?? null,
        $b['fecha_pago'],
        $b['metodo_pago'] ?? null,
    ]);

    json_ok(['id' => $id], 201);
}

json_error('Método no permitido', 405);
