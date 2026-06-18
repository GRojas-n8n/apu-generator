<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';
require_once dirname(__DIR__) . '/lib/ia.php';
require_once dirname(__DIR__) . '/lib/actividad.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido', 405);

$auth        = require_auth();
$emp_id      = $auth['empresa_id'];
$data        = body();
$concepto_id = trim($data['concepto_id'] ?? '');

if (!$concepto_id) json_error('concepto_id requerido');

// Fetch concepto + verificar ownership
$stmt = db()->prepare(
    'SELECT c.* FROM conceptos c JOIN proyectos p ON p.id = c.proyecto_id
     WHERE c.id = ? AND p.empresa_id = ?'
);
$stmt->execute([$concepto_id, $emp_id]);
$concepto = $stmt->fetch();
if (!$concepto) json_error('Concepto no encontrado', 404);

// Fetch catálogo de insumos
$materiales = fetch_insumos('materiales',  $emp_id, 'id, nombre, unidad, precio AS precio_unitario');
$mano_obra  = fetch_insumos('mano_obra',   $emp_id, 'id, nombre, cuadrilla, rendimiento_diario, salario_real');
$maquinaria = fetch_insumos('maquinaria',  $emp_id, 'id, nombre, costo_horario, rendimiento_horario');

if (empty($materiales) && empty($mano_obra)) {
    header('X-Catalog-Warning: empty');
}

// Llamar a IA con retry (máx 2 reintentos; error_ia se marca internamente si falla)
$prompt  = build_ia_prompt($concepto, $materiales, $mano_obra, $maquinaria);
$content = call_ia($prompt, $concepto_id);

if ($content === null) {
    json_error('Error al procesar con IA — verifique la clave OPENROUTER_API_KEY', 503);
}

// Parsear respuesta JSON — si falla, reintentar con prompt simplificado (spec M03)
$parsed = parse_ia_json($content);
if (!is_array($parsed) || !isset($parsed['materiales'])) {
    $content2 = call_ia_simple($concepto);
    $parsed   = $content2 !== null ? parse_ia_json($content2) : null;
    if (!is_array($parsed) || !isset($parsed['materiales'])) {
        _mark_error_ia($concepto_id);
        json_error('Respuesta de IA inválida tras reintento simplificado.', 503);
    }
}

// Guardar detalle
$herrPct = (float)($parsed['herramienta_porcentaje'] ?? $concepto['herramienta_porcentaje'] ?? 3);
save_detalle($concepto_id, $parsed, $herrPct);

// Marcar como generado (limpia error_ia si había fallado antes)
db()->prepare('UPDATE conceptos SET generado_ia = 1, error_ia = 0, herramienta_porcentaje = ? WHERE id = ?')
   ->execute([$herrPct, $concepto_id]);

// Log de actividad — preserva versión original IA en detalle (spec M09)
log_actividad(
    $concepto['proyecto_id'],
    $auth['user_id'],
    'ia_genero',
    json_encode([
        'concepto_id'  => $concepto_id,
        'clave'        => $concepto['clave'],
        'descripcion'  => $concepto['descripcion'],
        'version_ia'   => $parsed,          // versión original preservada
    ], JSON_UNESCAPED_UNICODE)
);

// Devolver resultado
$stmt = db()->prepare('SELECT * FROM detalle_concepto WHERE concepto_id = ? ORDER BY FIELD(tipo,"material","mano_obra","maquinaria"), nombre');
$stmt->execute([$concepto_id]);
$detalle = $stmt->fetchAll();

$stmt = db()->prepare('SELECT costo_directo FROM conceptos WHERE id = ?');
$stmt->execute([$concepto_id]);
$cd = $stmt->fetchColumn();

json_ok(['detalle' => $detalle, 'costo_directo' => $cd, 'herramienta_porcentaje' => $herrPct]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parse_ia_json(string $content): ?array
{
    $parsed = json_decode($content, true);
    if (is_array($parsed)) return $parsed;
    // Extraer bloque JSON si la IA incluyó texto extra
    if (preg_match('/\{.*\}/s', $content, $m)) {
        $parsed = json_decode($m[0], true);
        if (is_array($parsed)) return $parsed;
    }
    return null;
}

function fetch_insumos(string $tabla, string $emp_id, string $cols): array
{
    $stmt = db()->prepare("SELECT $cols FROM $tabla WHERE empresa_id = ? LIMIT 80");
    $stmt->execute([$emp_id]);
    return $stmt->fetchAll();
}

function save_detalle(string $concepto_id, array $parsed, float $herrPct): void
{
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

        foreach ($parsed['materiales'] ?? [] as $m) {
            $cant   = (float)($m['cantidad'] ?? 0);
            $precio = (float)($m['precio_unitario'] ?? 0);
            $desp   = max(0.0, min(20.0, (float)($m['desperdicio'] ?? 5)));
            $sm    += $cant * $precio * (1 + $desp / 100);
            $stmt->execute([
                uuid(), $concepto_id, 'material',
                $m['nombre'] ?? '', $m['unidad'] ?? '',
                $cant, $precio, $desp,
                ($m['id_material'] ?: null),
            ]);
        }

        foreach ($parsed['mano_obra'] ?? [] as $mo) {
            $rend  = (float)($mo['rendimiento_diario'] ?? 0);
            $sal   = (float)($mo['salario_real'] ?? 0);
            $cant  = $rend > 0 ? round(1 / $rend, 6) : 0;
            $smo  += $cant * $sal;
            $cuadrilla = $mo['cuadrilla'] ?? $mo['nombre'] ?? '';
            $stmt->execute([
                uuid(), $concepto_id, 'mano_obra',
                $cuadrilla, 'cuadrilla',
                $cant, $sal, 0,
                ($mo['id_mo'] ?: null),
            ]);
        }

        foreach ($parsed['maquinaria'] ?? [] as $maq) {
            $horas = (float)($maq['horas'] ?? 0);
            $costo = (float)($maq['costo_horario'] ?? 0);
            $smaq += $horas * $costo;
            $stmt->execute([
                uuid(), $concepto_id, 'maquinaria',
                $maq['nombre'] ?? '', 'hr',
                $horas, $costo, 0,
                ($maq['id_maquinaria'] ?: null),
            ]);
        }

        $sh = $smo * $herrPct / 100;
        $cd = round($sm + $smo + $smaq + $sh, 2);

        $db->prepare('UPDATE conceptos SET costo_directo = ? WHERE id = ?')->execute([$cd, $concepto_id]);
        $db->commit();
    } catch (\Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}
