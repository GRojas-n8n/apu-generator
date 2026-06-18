<?php
declare(strict_types=1);

/**
 * Llama a OpenRouter con retry (máx 2 reintentos).
 * Si todos los intentos fallan, marca el concepto como error_ia y devuelve null.
 */
function call_ia(string $prompt, string $concepto_id): ?string
{
    $max_retries = 2;
    for ($attempt = 0; $attempt <= $max_retries; $attempt++) {
        $result = _openrouter_request($prompt);
        if ($result !== null) return $result;
        if ($attempt < $max_retries) sleep(1);
    }
    _mark_error_ia($concepto_id);
    return null;
}

function _mark_error_ia(string $concepto_id): void
{
    db()->prepare('UPDATE conceptos SET error_ia = 1, generado_ia = 0 WHERE id = ?')
        ->execute([$concepto_id]);
}

function _openrouter_request(string $prompt): ?string
{
    $api_key = getenv('OPENROUTER_API_KEY');
    $model   = getenv('OPENROUTER_MODEL') ?: 'anthropic/claude-haiku-4-5-20251001';

    if (!$api_key) return null;

    $payload = json_encode([
        'model'      => $model,
        'max_tokens' => 1500,
        'messages'   => [['role' => 'user', 'content' => $prompt]],
    ]);

    $ch = curl_init('https://openrouter.ai/api/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_TIMEOUT        => 30,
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

    $data = json_decode($response, true);
    return $data['choices'][0]['message']['content'] ?? null;
}

/**
 * Un solo intento con prompt simplificado cuando el JSON de la respuesta fue malformado.
 * No hace HTTP-retry ni marca error_ia — el caller decide qué hacer si devuelve null.
 */
function call_ia_simple(array $concepto): ?string
{
    return _openrouter_request(build_ia_prompt_simple($concepto));
}

/**
 * Prompt mínimo para el reintento de JSON malformado.
 * Sin catálogo de insumos para reducir tokens y ruido de formato.
 */
function build_ia_prompt_simple(array $c): string
{
    return <<<PROMPT
Genera un APU simplificado para el siguiente concepto de construcción en México.

Concepto: {$c['descripcion']}
Unidad de medida: {$c['unidad']}

Responde ÚNICAMENTE con JSON válido, sin texto antes ni después:
{"materiales":[{"id_material":null,"nombre":"Material principal","unidad":"kg","cantidad":1.0,"precio_unitario":100.0,"desperdicio":5}],"mano_obra":[{"id_mo":null,"nombre":"Cuadrilla básica","cuadrilla":"1 Albañil + 1 Peón","rendimiento_diario":8.0,"salario_real":400.0}],"maquinaria":[],"herramienta_porcentaje":3.0,"costo_directo_estimado":0.0}

Reemplaza los valores del ejemplo con los reales para "{$c['descripcion']}".
PROMPT;
}

function build_ia_prompt(array $c, array $mat, array $mo, array $maq): string
{
    $fmt_mat = implode("\n", array_map(
        fn($m) => "- {$m['id']}|{$m['nombre']} ({$m['unidad']}) \${$m['precio_unitario']}",
        $mat
    )) ?: '(catálogo vacío — usa precios típicos México 2025)';

    $fmt_mo = implode("\n", array_map(
        fn($m) => "- {$m['id']}|{$m['nombre']}: cuadrilla={$m['cuadrilla']}, rend={$m['rendimiento_diario']}/día, salario=\${$m['salario_real']}/día",
        $mo
    )) ?: '(catálogo vacío — usa salarios típicos México 2025)';

    $fmt_maq = implode("\n", array_map(
        fn($m) => "- {$m['id']}|{$m['nombre']}: \${$m['costo_horario']}/hr, rend={$m['rendimiento_horario']}/hr",
        $maq
    )) ?: '(catálogo vacío — incluye maquinaria solo si es indispensable)';

    return <<<PROMPT
Eres un ingeniero de costos senior con 20 años de experiencia en construcción mexicana.

Concepto a analizar:
Clave: {$c['clave']}
Descripción: {$c['descripcion']}
Unidad: {$c['unidad']}
Cantidad: {$c['cantidad']}

Materiales disponibles:
$fmt_mat

Mano de obra disponible:
$fmt_mo

Maquinaria disponible:
$fmt_maq

Genera la estructura de Precio Unitario para ESTE concepto (por unidad de {$c['unidad']}).
Devuelve SOLO un JSON con esta estructura exacta, sin texto adicional:

{
  "materiales": [
    { "id_material": "uuid-del-catalogo-o-null", "nombre": "...", "unidad": "...", "cantidad": 0.00, "precio_unitario": 0.00, "desperdicio": 5.0 }
  ],
  "mano_obra": [
    { "id_mo": "uuid-del-catalogo-o-null", "nombre": "...", "cuadrilla": "...", "rendimiento_diario": 0.00, "salario_real": 0.00 }
  ],
  "maquinaria": [
    { "id_maquinaria": "uuid-del-catalogo-o-null", "nombre": "...", "costo_horario": 0.00, "rendimiento_horario": 0.00, "horas": 0.00 }
  ],
  "herramienta_porcentaje": 3.0,
  "costo_directo_estimado": 0.00
}

REGLAS:
- id_material/id_mo/id_maquinaria: usa el UUID exacto del catálogo si coincide, o null si es nuevo.
- rendimiento_diario en mano_obra: unidades del concepto que produce la cuadrilla en 1 día.
- horas en maquinaria: horas de máquina necesarias por unidad del concepto.
- desperdicio entre 2% y 15% según material. Acero: 3%, block: 3%, cemento: 5%, madera: 10%.
- herramienta_porcentaje: 2-5% del costo de mano de obra.
- NO incluyas indirectos, financiamiento ni utilidad.
- Omite maquinaria si el proceso es manual.
PROMPT;
}
