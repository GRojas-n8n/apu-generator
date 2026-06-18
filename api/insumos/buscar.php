<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error('Método no permitido', 405);
}

$auth      = require_auth();
$emp_id    = $auth['empresa_id'];
$query     = trim($_GET['q'] ?? '');
$tipo      = trim($_GET['tipo'] ?? 'material');
$semantico = ($_GET['semantico'] ?? '0') === '1';

if (!$query) {
    json_error('El parámetro q es requerido');
}

$tipos_validos = ['material', 'mano_obra', 'maquinaria'];
$tipo          = in_array($tipo, $tipos_validos, true) ? $tipo : 'material';

// Paso 1: búsqueda LIKE para obtener candidatos
$candidatos = busqueda_textual($emp_id, $query, $tipo);

// Paso 2: si se pide semántica y hay candidatos, reordenar con LLM
if ($semantico && count($candidatos) > 0) {
    $candidatos = busqueda_semantica($query, $candidatos, $tipo);
}

json_ok(['resultados' => $candidatos, 'tipo' => $tipo, 'q' => $query]);

function busqueda_textual(string $emp_id, string $query, string $tipo): array
{
    $tabla = match ($tipo) {
        'mano_obra'  => 'mano_obra',
        'maquinaria' => 'maquinaria',
        default      => 'materiales',
    };

    $palabras = array_filter(explode(' ', $query));
    $conditions = [];
    $params     = [$emp_id];

    foreach ($palabras as $palabra) {
        $conditions[] = 'nombre LIKE ?';
        $params[]     = "%$palabra%";
    }

    $where = 'empresa_id = ?';
    if ($conditions) {
        $where .= ' AND (' . implode(' OR ', $conditions) . ')';
    }

    $stmt = db()->prepare("SELECT * FROM $tabla WHERE $where ORDER BY nombre ASC LIMIT 100");
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function busqueda_semantica(string $query, array $candidatos, string $tipo): array
{
    $api_key = getenv('OPENROUTER_API_KEY');
    $model   = getenv('OPENROUTER_MODEL') ?: 'anthropic/claude-haiku-4-5-20251001';

    if (!$api_key) {
        return $candidatos; // sin clave, devuelve resultados textuales
    }

    // Prepara la lista de candidatos para el LLM
    $lista = [];
    foreach ($candidatos as $c) {
        $nombre = $c['nombre'];
        $unidad = $c['unidad'] ?? ($c['cuadrilla'] ?? '');
        $lista[] = "{$c['id']}|$nombre" . ($unidad ? " ($unidad)" : '');
    }
    $lista_str = implode("\n", $lista);

    $tipo_label = match ($tipo) {
        'mano_obra'  => 'cuadrillas o tipos de mano de obra',
        'maquinaria' => 'equipos o maquinaria',
        default      => 'materiales de construcción',
    };

    $prompt = <<<PROMPT
Eres un buscador semántico de catálogos de construcción mexicana.

Consulta del usuario: "$query"

Lista de $tipo_label disponibles (formato: id|nombre):
$lista_str

Devuelve SOLO un JSON array con los IDs de los mejores resultados semánticamente relacionados a la consulta, ordenados de mayor a menor relevancia. Máximo 10 resultados.
Si un ítem no tiene relación semántica con la consulta, no lo incluyas.
Formato esperado: ["id1","id2",...]
No incluyas texto adicional, solo el JSON.
PROMPT;

    $payload = json_encode([
        'model'      => $model,
        'max_tokens' => 200,
        'messages'   => [['role' => 'user', 'content' => $prompt]],
    ]);

    $ch = curl_init('https://openrouter.ai/api/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_HTTPHEADER     => [
            "Authorization: Bearer $api_key",
            'Content-Type: application/json',
            'HTTP-Referer: https://apugenerator.com',
        ],
    ]);

    $response = curl_exec($ch);
    $http     = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($http !== 200 || !$response) {
        return $candidatos; // fallback a textual
    }

    $data    = json_decode($response, true);
    $content = $data['choices'][0]['message']['content'] ?? '[]';

    // Extrae solo el JSON array del contenido (por si el LLM añade texto)
    if (preg_match('/\[.*?\]/s', $content, $matches)) {
        $content = $matches[0];
    }

    $ids_ordenados = json_decode($content, true);
    if (!is_array($ids_ordenados)) {
        return $candidatos;
    }

    // Reordena candidatos según el ranking del LLM
    $index = array_column($candidatos, null, 'id');
    $result = [];
    foreach ($ids_ordenados as $id) {
        if (isset($index[$id])) {
            $result[] = $index[$id];
        }
    }

    return $result ?: $candidatos;
}
