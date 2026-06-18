<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
require_once dirname(__DIR__) . '/lib/actividad.php';
handle_cors();

$auth   = require_auth();
$emp_id = $auth['empresa_id'];
$method = $_SERVER['REQUEST_METHOD'];

function verify_concepto_owns(string $concepto_id, string $emp_id): void
{
    $stmt = db()->prepare(
        'SELECT c.id FROM conceptos c JOIN proyectos p ON p.id = c.proyecto_id
         WHERE c.id = ? AND p.empresa_id = ?'
    );
    $stmt->execute([$concepto_id, $emp_id]);
    if (!$stmt->fetch()) json_error('Concepto no encontrado', 404);
}

// ─── GET ──────────────────────────────────────────────────────────────────────
if ($method === 'GET') {
    $concepto_id = trim($_GET['concepto_id'] ?? '');
    if (!$concepto_id) json_error('concepto_id requerido');
    verify_concepto_owns($concepto_id, $emp_id);

    $stmt = db()->prepare(
        'SELECT * FROM detalle_concepto WHERE concepto_id = ? ORDER BY FIELD(tipo,"material","mano_obra","maquinaria"), nombre'
    );
    $stmt->execute([$concepto_id]);
    json_ok($stmt->fetchAll());
}

// ─── PUT — reemplaza todo el detalle y recalcula CD ───────────────────────────
if ($method === 'PUT') {
    $concepto_id = trim($_GET['concepto_id'] ?? '');
    $data        = body();
    $detalle     = $data['detalle'] ?? [];

    if (!$concepto_id) json_error('concepto_id requerido');
    verify_concepto_owns($concepto_id, $emp_id);
    if (!is_array($detalle)) json_error('detalle debe ser un array');

    $tipos_validos = ['material', 'mano_obra', 'maquinaria'];

    $db = db();
    $db->beginTransaction();
    try {
        $db->prepare('DELETE FROM detalle_concepto WHERE concepto_id = ?')->execute([$concepto_id]);

        $stmt = $db->prepare(
            'INSERT INTO detalle_concepto
             (id, concepto_id, tipo, nombre, unidad, cantidad, precio_unitario, desperdicio, id_insumo_origen)
             VALUES (?,?,?,?,?,?,?,?,?)'
        );

        $sm = $smo = $smaq = 0.0;
        foreach ($detalle as $row) {
            $tipo = $row['tipo'] ?? '';
            if (!in_array($tipo, $tipos_validos, true)) continue;

            $cant  = (float)($row['cantidad'] ?? 0);
            $precio = (float)($row['precio_unitario'] ?? 0);
            $desp  = (float)($row['desperdicio'] ?? 0);
            $costo = $cant * $precio * (1 + $desp / 100);

            match ($tipo) {
                'material'   => $sm   += $costo,
                'mano_obra'  => $smo  += $costo,
                'maquinaria' => $smaq += $costo,
            };

            $stmt->execute([
                uuid(), $concepto_id, $tipo,
                trim($row['nombre'] ?? ''),
                trim($row['unidad'] ?? ''),
                $cant, $precio, $desp,
                $row['id_insumo_origen'] ?? null,
            ]);
        }

        $sth = $db->prepare('SELECT herramienta_porcentaje FROM conceptos WHERE id = ?');
        $sth->execute([$concepto_id]);
        $herrPct = (float)($sth->fetchColumn() ?? 3);

        $sh = $smo * $herrPct / 100;
        $cd = round($sm + $smo + $smaq + $sh, 2);

        $db->prepare('UPDATE conceptos SET costo_directo = ? WHERE id = ?')->execute([$cd, $concepto_id]);
        $db->commit();
    } catch (\Throwable $e) {
        $db->rollBack();
        json_error('Error al guardar detalle: ' . $e->getMessage(), 500);
    }

    // Log de actividad
    $proy = db()->prepare('SELECT proyecto_id, clave, descripcion FROM conceptos WHERE id = ?');
    $proy->execute([$concepto_id]);
    $c = $proy->fetch();
    log_actividad(
        $c['proyecto_id'],
        $auth['user_id'],
        'usuario_edito',
        "[{$c['clave']}] {$c['descripcion']} — CD: \${$cd}"
    );

    json_ok(['ok' => true, 'costo_directo' => $cd]);
}

// ─── POST — agrega una fila ───────────────────────────────────────────────────
if ($method === 'POST') {
    $data        = body();
    $concepto_id = trim($data['concepto_id'] ?? '');
    if (!$concepto_id) json_error('concepto_id requerido');
    verify_concepto_owns($concepto_id, $emp_id);

    $tipos_validos = ['material', 'mano_obra', 'maquinaria'];
    $tipo = $data['tipo'] ?? '';
    if (!in_array($tipo, $tipos_validos, true)) json_error('tipo inválido');

    $id = uuid();
    db()->prepare(
        'INSERT INTO detalle_concepto
         (id, concepto_id, tipo, nombre, unidad, cantidad, precio_unitario, desperdicio, id_insumo_origen)
         VALUES (?,?,?,?,?,?,?,?,?)'
    )->execute([
        $id, $concepto_id, $tipo,
        trim($data['nombre'] ?? ''),
        trim($data['unidad'] ?? ''),
        (float)($data['cantidad'] ?? 0),
        (float)($data['precio_unitario'] ?? 0),
        (float)($data['desperdicio'] ?? 0),
        $data['id_insumo_origen'] ?? null,
    ]);

    json_ok(['id' => $id], 201);
}

// ─── DELETE ───────────────────────────────────────────────────────────────────
if ($method === 'DELETE') {
    $id = trim($_GET['id'] ?? '');
    if (!$id) json_error('id requerido');
    $stmt = db()->prepare(
        'DELETE dc FROM detalle_concepto dc
         JOIN conceptos c ON c.id = dc.concepto_id
         JOIN proyectos p ON p.id = c.proyecto_id
         WHERE dc.id = ? AND p.empresa_id = ?'
    );
    $stmt->execute([$id, $emp_id]);
    if ($stmt->rowCount() === 0) json_error('Fila no encontrada', 404);
    json_ok(['ok' => true]);
}

json_error('Método no permitido', 405);
