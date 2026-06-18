<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido', 405);

$auth    = require_auth();
$user_id = $auth['user_id'];
$emp_id  = $auth['empresa_id'];
$data    = body();
$cambios = $data['cambios'] ?? [];

if (!is_array($cambios) || empty($cambios)) {
    json_error('cambios debe ser un array no vacío');
}

$synced         = [];
$conflicts      = [];
$pending_review = [];

const DIAS_REVISION = 7;

foreach ($cambios as $cambio) {
    $uuid        = trim($cambio['uuid']        ?? '');
    $concepto_id = trim($cambio['concepto_id'] ?? '');
    $accion      = trim($cambio['accion']      ?? '');
    $cambio_data = $cambio['data']             ?? [];
    $timestamp   = trim($cambio['timestamp']   ?? '');

    if (!$uuid || !$concepto_id || !in_array($accion, ['creado', 'modificado', 'validado'], true)) {
        $conflicts[] = $uuid;
        continue;
    }

    // Verificar que el concepto pertenece a la empresa del usuario
    $stmt = db()->prepare(
        'SELECT c.id, c.updated_at FROM conceptos c
         JOIN proyectos p ON p.id = c.proyecto_id
         WHERE c.id = ? AND p.empresa_id = ?'
    );
    $stmt->execute([$concepto_id, $emp_id]);
    $concepto = $stmt->fetch();

    if (!$concepto) {
        $conflicts[] = $uuid;
        continue;
    }

    // Cambio offline > 7 días → pending_review
    $ts_cambio = $timestamp ? strtotime($timestamp) : 0;
    if ($ts_cambio && (time() - $ts_cambio) > DIAS_REVISION * 86400) {
        $pending_review[] = $uuid;
        log_sync($concepto_id, $user_id, $accion, $cambio_data);
        continue;
    }

    // Last-write-wins: si la BD fue actualizada después del timestamp local, es conflicto
    $db_updated = strtotime($concepto['updated_at'] ?? '');
    if ($db_updated && $ts_cambio && $db_updated > $ts_cambio) {
        $conflicts[] = $uuid;
        continue;
    }

    // Aplicar el cambio
    try {
        apply_cambio($concepto_id, $accion, $cambio_data);
        log_sync($concepto_id, $user_id, $accion, $cambio_data);
        $synced[] = $uuid;
    } catch (\Throwable $e) {
        $conflicts[] = $uuid;
    }
}

json_ok([
    'synced'         => $synced,
    'conflicts'      => $conflicts,
    'pending_review' => $pending_review,
]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function apply_cambio(string $concepto_id, string $accion, array $data): void
{
    $db = db();

    if ($accion === 'validado') {
        $db->prepare('UPDATE conceptos SET validado_humano = 1 WHERE id = ?')
           ->execute([$concepto_id]);
        return;
    }

    if ($accion === 'modificado') {
        $detalle  = $data['detalle']               ?? [];
        $herrPct  = (float)($data['herramienta_porcentaje'] ?? 3);

        $db->beginTransaction();
        try {
            $db->prepare('DELETE FROM detalle_concepto WHERE concepto_id = ?')
               ->execute([$concepto_id]);

            $stmt = $db->prepare(
                'INSERT INTO detalle_concepto
                 (id, concepto_id, tipo, nombre, unidad, cantidad, precio_unitario, desperdicio, id_insumo_origen)
                 VALUES (?,?,?,?,?,?,?,?,?)'
            );

            $sm = $smo = $smaq = 0.0;

            foreach ($detalle as $row) {
                $tipo   = $row['tipo']           ?? 'material';
                $cant   = (float)($row['cantidad']        ?? 0);
                $precio = (float)($row['precio_unitario'] ?? 0);
                $desp   = max(0.0, min(20.0, (float)($row['desperdicio'] ?? 0)));

                match ($tipo) {
                    'material'   => $sm   += $cant * $precio * (1 + $desp / 100),
                    'mano_obra'  => $smo  += $cant * $precio,
                    'maquinaria' => $smaq += $cant * $precio,
                    default      => null,
                };

                $stmt->execute([
                    bin2hex(random_bytes(16)),
                    $concepto_id,
                    $tipo,
                    $row['nombre']          ?? '',
                    $row['unidad']          ?? '',
                    $cant,
                    $precio,
                    $desp,
                    $row['id_insumo_origen'] ?? null,
                ]);
            }

            $sh = $smo * $herrPct / 100;
            $cd = round($sm + $smo + $smaq + $sh, 2);

            $db->prepare('UPDATE conceptos SET costo_directo = ?, herramienta_porcentaje = ? WHERE id = ?')
               ->execute([$cd, $herrPct, $concepto_id]);

            $db->commit();
        } catch (\Throwable $e) {
            $db->rollBack();
            throw $e;
        }
        return;
    }

    // accion === 'creado' no aplica a detalle (solo actualiza si existe)
}

function log_sync(string $concepto_id, string $user_id, string $accion, array $data): void
{
    db()->prepare(
        'INSERT INTO sync_log (id, concepto_id, usuario_id, accion, payload)
         VALUES (?,?,?,?,?)'
    )->execute([
        bin2hex(random_bytes(16)),
        $concepto_id,
        $user_id,
        $accion,
        json_encode($data),
    ]);
}
