<?php
declare(strict_types=1);
/**
 * api/lib/licencia.php — verificación de licencia en cada instancia cliente.
 *
 * Configurar en api/config.php (o variables de entorno):
 *   LICENCIA_SERVIDOR  https://dashboard.german.com/api/licencia/verificar
 *   TOKEN_CLIENTE      <token de 64 chars entregado al registrar el cliente>
 *
 * Si LICENCIA_SERVIDOR está vacío el check se omite (instalación sin licenciamiento).
 */

define('LICENCIA_GRACE_DIAS', 7);
define('LICENCIA_CACHE_FILE', dirname(__DIR__) . '/.licencia_cache.json');

/**
 * verificarLicencia() — llama al servidor maestro y aplica grace period.
 *
 * @return bool  true = acceso permitido | false = bloqueado
 */
function verificarLicencia(): bool
{
    $servidor = getenv('LICENCIA_SERVIDOR') ?: '';
    $token    = getenv('TOKEN_CLIENTE')     ?: '';

    // Sin configuración → instalación standalone, sin bloqueo
    if (!$servidor || !$token) {
        return true;
    }

    $ch = curl_init($servidor);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode([
            'token'    => $token,
            'instancia' => $_SERVER['HTTP_HOST'] ?? 'unknown',
            'version'  => '1.0',
        ]),
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
        CURLOPT_TIMEOUT        => 5,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);

    $res   = curl_exec($ch);
    $http  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $cerr  = curl_error($ch);
    curl_close($ch);

    // Error de red o timeout → grace period
    if ($cerr || $http !== 200) {
        return _licencia_grace_activo();
    }

    $data = json_decode((string) $res, true);

    // Licencia explícitamente inválida → bloquear sin grace period
    if (!($data['valida'] ?? false)) {
        _licencia_clear_cache();
        return false;
    }

    // Licencia válida → refrescar caché
    _licencia_write_cache([
        'valida' => true,
        'ts'     => time(),
        'vence'  => $data['vence'] ?? null,
    ]);

    return true;
}

// ── Helpers privados ──────────────────────────────────────────────────────────

function _licencia_grace_activo(): bool
{
    $cache = _licencia_read_cache();
    if (!$cache || !($cache['valida'] ?? false)) {
        return false;
    }
    $dias_desde = (time() - (int)($cache['ts'] ?? 0)) / 86400;
    return $dias_desde <= LICENCIA_GRACE_DIAS;
}

function _licencia_read_cache(): ?array
{
    if (!file_exists(LICENCIA_CACHE_FILE)) {
        return null;
    }
    $data = json_decode((string) file_get_contents(LICENCIA_CACHE_FILE), true);
    return is_array($data) ? $data : null;
}

function _licencia_write_cache(array $data): void
{
    file_put_contents(LICENCIA_CACHE_FILE, json_encode($data), LOCK_EX);
}

function _licencia_clear_cache(): void
{
    if (file_exists(LICENCIA_CACHE_FILE)) {
        unlink(LICENCIA_CACHE_FILE);
    }
}
