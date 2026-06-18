<?php
declare(strict_types=1);

/**
 * Registra un evento en el log de actividad del proyecto.
 * Llamar después de que la operación principal ya fue commiteada.
 */
function log_actividad(string $proyecto_id, string $usuario_id, string $accion, string $detalle = ''): void
{
    try {
        db()->prepare(
            'INSERT INTO actividad (id, proyecto_id, usuario_id, accion, detalle)
             VALUES (?,?,?,?,?)'
        )->execute([
            bin2hex(random_bytes(16)),
            $proyecto_id,
            $usuario_id,
            $accion,
            $detalle,
        ]);
    } catch (\Throwable) {
        // El log de actividad nunca debe interrumpir la operación principal
    }
}
