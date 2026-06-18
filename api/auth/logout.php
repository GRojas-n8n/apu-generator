<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

handle_cors();

// El JWT es stateless; el logout real ocurre en el cliente borrando el token.
// Este endpoint existe para que el frontend tenga un endpoint canónico al que llamar.
json_ok(['message' => 'Sesión cerrada correctamente']);
