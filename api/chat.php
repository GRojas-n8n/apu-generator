<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/lib/ia.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_error('Método no permitido', 405);

$auth       = require_auth();
$emp_id     = $auth['empresa_id'];
$user_id    = $auth['user_id'];
$data       = body();
$pregunta   = trim($data['pregunta']   ?? '');
$proyecto_id = trim($data['proyecto_id'] ?? '');

if (!$pregunta)    json_error('pregunta requerida');
if (!$proyecto_id) json_error('proyecto_id requerido');
if (mb_strlen($pregunta) > 500) json_error('La pregunta no puede superar 500 caracteres');

// Verificar ownership
$stmt = db()->prepare('SELECT * FROM proyectos WHERE id = ? AND empresa_id = ?');
$stmt->execute([$proyecto_id, $emp_id]);
$proyecto = $stmt->fetch();
if (!$proyecto) json_error('Proyecto no encontrado', 404);

// Fetch contexto del proyecto
$stmt = db()->prepare(
    'SELECT id, clave, descripcion, unidad, cantidad, costo_directo, validado_humano, generado_ia
     FROM conceptos WHERE proyecto_id = ? ORDER BY costo_directo DESC'
);
$stmt->execute([$proyecto_id]);
$conceptos = $stmt->fetchAll();

$stmt = db()->prepare('SELECT * FROM sobrecosto_config WHERE proyecto_id = ?');
$stmt->execute([$proyecto_id]);
$sc = $stmt->fetch();
$factor = null;
if ($sc) {
    $factor = (1 + $sc['indirectos'] / 100) *
              (1 + $sc['financiamiento'] / 100) *
              (1 + $sc['utilidad'] / 100) *
              (1 + $sc['cargos'] / 100);
}

// Construir contexto
$context = build_chat_context($proyecto, $conceptos, $factor);

// Llamar a OpenRouter con system prompt + contexto + pregunta
$respuesta = call_chat_ia($context, $pregunta);

if ($respuesta === null) {
    json_error('La IA no está disponible en este momento. Intenta de nuevo.', 503);
}

json_ok(['respuesta' => $respuesta]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function build_chat_context(array $proyecto, array $conceptos, ?float $factor): string
{
    $total     = count($conceptos);
    $validados = count(array_filter($conceptos, fn($c) => $c['validado_humano']));
    $pct       = $total > 0 ? round($validados / $total * 100) : 0;
    $cd_total  = array_reduce($conceptos, fn($s, $c) => $s + (float)($c['costo_directo'] ?? 0), 0.0);
    $pu_total  = $factor ? $cd_total * $factor : null;

    $top = array_slice(
        array_filter($conceptos, fn($c) => $c['costo_directo']),
        0, 5
    );
    $top_str = implode("\n", array_map(function ($c) {
        $tot = (float)$c['costo_directo'] * (float)$c['cantidad'];
        return "  - [{$c['clave']}] {$c['descripcion']}: \${$c['costo_directo']}/{$c['unidad']} × {$c['cantidad']} = \${$tot} total";
    }, $top)) ?: '  (sin datos)';

    $pu_line = $pu_total !== null
        ? sprintf('PU Total (factor ×%.4f): $%.2f', $factor, $pu_total)
        : 'Factor de sobrecosto: no configurado';

    return <<<CTX
CONTEXTO DEL PROYECTO:
Nombre: {$proyecto['nombre']}
Cliente: {$proyecto['cliente']}
Total de conceptos: $total
Validados: $validados ($pct%)
Costo Directo Total: \${$cd_total}
$pu_line

Top 5 conceptos por impacto económico (CD × cantidad):
$top_str
CTX;
}

function call_chat_ia(string $context, string $pregunta): ?string
{
    $api_key = getenv('OPENROUTER_API_KEY');
    $model   = getenv('OPENROUTER_MODEL') ?: 'anthropic/claude-haiku-4-5-20251001';

    if (!$api_key) return null;

    $payload = json_encode([
        'model'      => $model,
        'max_tokens' => 400,
        'messages'   => [
            [
                'role'    => 'system',
                'content' => 'Eres un asistente de costos de construcción mexicana. Responde SOLO con información del contexto del proyecto actual. Si la pregunta es ajena al proyecto, responde exactamente: "Solo puedo responder sobre datos del proyecto actual." Responde en español, de forma concisa (máximo 4 oraciones). No inventes datos.',
            ],
            [
                'role'    => 'user',
                'content' => "$context\n\nPREGUNTA: $pregunta",
            ],
        ],
    ]);

    $ch = curl_init('https://openrouter.ai/api/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_TIMEOUT        => 15,           // spec: timeout 15s
        CURLOPT_HTTPHEADER     => [
            "Authorization: Bearer $api_key",
            'Content-Type: application/json',
            'HTTP-Referer: https://apugenerator.com',
        ],
    ]);

    $response = curl_exec($ch);
    $http     = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($http !== 200 || !$response) return null;

    $decoded = json_decode($response, true);
    return $decoded['choices'][0]['message']['content'] ?? null;
}
