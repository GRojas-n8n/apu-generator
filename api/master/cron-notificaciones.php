<?php
declare(strict_types=1);
/**
 * api/master/cron-notificaciones.php — cron diario 07:00 CDMX (America/Mexico_City).
 *
 * Configurar en cPanel / Hostinger:
 *   0 13 * * *  php /ruta/completa/api/master/cron-notificaciones.php
 *   (13 UTC = 07:00 CDMX en horario de verano)
 *
 * Variables de entorno requeridas (en .env.local o en el server):
 *   TELEGRAM_BOT_TOKEN   <token del bot>
 *   TELEGRAM_CHAT_ID     <chat_id de Germán>
 *
 * Se puede invocar manualmente:   php api/master/cron-notificaciones.php
 */
require_once dirname(__DIR__) . '/config.php';

// ── Configuración Telegram ────────────────────────────────────────────────────
$bot_token = getenv('TELEGRAM_BOT_TOKEN') ?: '';
$chat_id   = getenv('TELEGRAM_CHAT_ID')   ?: '';

if (!$bot_token || !$chat_id) {
    echo "[CRON] TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID no configurados — omitiendo envío.\n";
    exit(0);
}

// ── Cargar clientes y auto-actualizar estatus ─────────────────────────────────
$rows = db()->query("SELECT * FROM clientes ORDER BY fecha_vencimiento ASC")->fetchAll();
$hoy  = date('Y-m-d');

$clientes = [];
foreach ($rows as $r) {
    if ($r['estatus'] !== 'suspendido') {
        $dias = (int) round((strtotime($r['fecha_vencimiento']) - strtotime($hoy)) / 86400);
        $nuevo = $dias < 0 ? 'vencido' : ($dias <= 30 ? 'proximo_vencer' : 'activo');
        if ($nuevo !== $r['estatus']) {
            db()->prepare("UPDATE clientes SET estatus = ? WHERE id = ?")->execute([$nuevo, $r['id']]);
            $r['estatus'] = $nuevo;
        }
    }
    $r['total_mensual']  = (float)$r['renta_mensual'] + (int)$r['licencias'] * (float)$r['costo_licencia'];
    $r['dias_restantes'] = (int) round((strtotime($r['fecha_vencimiento']) - strtotime($hoy)) / 86400);
    $clientes[] = $r;
}

// ── Segmentar ─────────────────────────────────────────────────────────────────
$urgentes = array_filter($clientes, fn($c) =>
    $c['estatus'] !== 'suspendido' && $c['dias_restantes'] >= 0 && $c['dias_restantes'] <= 7
);
$proximos = array_filter($clientes, fn($c) =>
    $c['estatus'] !== 'suspendido' && $c['dias_restantes'] > 7 && $c['dias_restantes'] <= 30
);
$vencidos = array_filter($clientes, fn($c) => $c['estatus'] === 'vencido');
$activos  = array_filter($clientes, fn($c) => in_array($c['estatus'], ['activo', 'proximo_vencer'], true));

$ingreso = array_sum(array_column(iterator_to_array($activos), 'total_mensual'));
$fmt     = fn($n) => number_format((float)$n, 0, '.', ',');

// ── Construir mensaje ─────────────────────────────────────────────────────────
$lines = ["💰 APU Generator — Estado de rentas\n"];

if ($urgentes) {
    $lines[] = "🔴 Vencen pronto (≤7 días):";
    foreach ($urgentes as $c) {
        $d = $c['dias_restantes'];
        $label = $d === 0 ? 'vence hoy' : ($d === 1 ? 'vence mañana' : "vence en {$d} días");
        $lines[] = "  - {$c['nombre']} — {$label} (\${$fmt($c['total_mensual'])}/mes)";
    }
    $lines[] = '';
}

if ($proximos) {
    $lines[] = "🟡 Vencen este mes (≤30 días):";
    foreach ($proximos as $c) {
        $d      = $c['dias_restantes'];
        $lines[] = "  - {$c['nombre']} — vence en {$d} días (\${$fmt($c['total_mensual'])}/mes)";
    }
    $lines[] = '';
}

if ($vencidos) {
    $lines[] = "🔴 Vencidos:";
    foreach ($vencidos as $c) {
        $d      = abs($c['dias_restantes']);
        $lines[] = "  - {$c['nombre']} — vence hace {$d} días (\${$fmt($c['total_mensual'])}/mes) ⚠️";
    }
    $lines[] = '';
}

$n_activos    = count(array_filter($clientes, fn($c) => in_array($c['estatus'], ['activo', 'proximo_vencer'], true)));
$n_suspendidos = count(array_filter($clientes, fn($c) => $c['estatus'] === 'suspendido'));

$lines[] = "💰 Ingreso mensual proyectado: \${$fmt($ingreso)}";
$lines[] = "💰 Clientes activos: {$n_activos} | Suspendidos: {$n_suspendidos}";

$mensaje = implode("\n", $lines);

// Si no hay nada urgente ni vencido, omitir envío
if (!$urgentes && !$vencidos) {
    echo "[CRON] Sin alertas urgentes — envío omitido.\n";
    // Igual enviamos el resumen diario
}

// ── Enviar a Telegram ─────────────────────────────────────────────────────────
$url  = "https://api.telegram.org/bot{$bot_token}/sendMessage";
$ch   = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => json_encode([
        'chat_id'    => $chat_id,
        'text'       => $mensaje,
        'parse_mode' => 'HTML',
    ]),
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_TIMEOUT        => 10,
]);

$res  = curl_exec($ch);
$http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$cerr = curl_error($ch);
curl_close($ch);

if ($cerr || $http !== 200) {
    echo "[CRON] Error enviando a Telegram: " . ($cerr ?: "HTTP {$http}") . "\n";
    exit(1);
}

$data = json_decode((string) $res, true);
if (!($data['ok'] ?? false)) {
    echo "[CRON] Telegram respondió error: " . ($data['description'] ?? 'desconocido') . "\n";
    exit(1);
}

echo "[CRON] Notificación enviada correctamente.\n";
exit(0);
