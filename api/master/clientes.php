<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
handle_cors();

$u = require_auth();
require_role($u, ['master_admin']);

$method = $_SERVER['REQUEST_METHOD'];

// ── Helper: recalc estatus desde fecha (no toca 'suspendido') ────────────────
function estatus_auto(string $fecha_vencimiento): string
{
    $dias = (int) round((strtotime($fecha_vencimiento) - strtotime(date('Y-m-d'))) / 86400);
    if ($dias < 0)  return 'vencido';
    if ($dias <= 30) return 'proximo_vencer';
    return 'activo';
}

// ── GET — lista de clientes con estatus recalculado ──────────────────────────
if ($method === 'GET') {
    $rows = db()->query("SELECT * FROM clientes ORDER BY fecha_vencimiento ASC")->fetchAll();

    foreach ($rows as &$r) {
        if ($r['estatus'] !== 'suspendido') {
            $nuevo = estatus_auto($r['fecha_vencimiento']);
            if ($nuevo !== $r['estatus']) {
                db()->prepare("UPDATE clientes SET estatus = ? WHERE id = ?")->execute([$nuevo, $r['id']]);
                $r['estatus'] = $nuevo;
            }
        }
        $r['total_mensual'] = round((float)$r['renta_mensual'] + (int)$r['licencias'] * (float)$r['costo_licencia'], 2);
    }
    unset($r);

    json_ok($rows);
}

// ── POST — registrar nuevo cliente ───────────────────────────────────────────
if ($method === 'POST') {
    $b = body();
    foreach (['nombre', 'instancia_url', 'renta_mensual', 'fecha_inicio', 'fecha_vencimiento'] as $f) {
        if (empty($b[$f])) json_error("Campo requerido: $f");
    }

    $id      = uuid();
    $token   = bin2hex(random_bytes(32)); // 64 chars — token único de esta instalación
    $estatus = estatus_auto($b['fecha_vencimiento']);

    db()->prepare(
        "INSERT INTO clientes
         (id, nombre, instancia_url, licencias, renta_mensual, costo_licencia,
          fecha_inicio, fecha_vencimiento, estatus, token_licencia)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )->execute([
        $id,
        trim($b['nombre']),
        trim($b['instancia_url']),
        max(1, (int)($b['licencias'] ?? 1)),
        (float)$b['renta_mensual'],
        (float)($b['costo_licencia'] ?? 0),
        $b['fecha_inicio'],
        $b['fecha_vencimiento'],
        $estatus,
        $token,
    ]);

    db()->prepare("INSERT INTO licencia_log (id, cliente_id, accion, detalle) VALUES (?, ?, 'creada', ?)")
        ->execute([uuid(), $id, json_encode(['licencias' => $b['licencias'] ?? 1])]);

    json_ok(['id' => $id, 'token_licencia' => $token, 'estatus' => $estatus], 201);
}

json_error('Método no permitido', 405);
