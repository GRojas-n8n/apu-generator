<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
handle_cors();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_error('Método no permitido', 405);

$auth       = require_auth();
$emp_id     = $auth['empresa_id'];
$proyecto_id = trim($_GET['proyecto_id'] ?? '');

if (!$proyecto_id) json_error('proyecto_id requerido');

// Verificar que el proyecto pertenece a la empresa
$stmt = db()->prepare('SELECT id FROM proyectos WHERE id = ? AND empresa_id = ?');
$stmt->execute([$proyecto_id, $emp_id]);
if (!$stmt->fetch()) json_error('Proyecto no encontrado', 404);

// Filtros opcionales
$accion      = trim($_GET['accion']      ?? '');
$usuario_id  = trim($_GET['usuario_id']  ?? '');
$fecha_desde = trim($_GET['fecha_desde'] ?? '');
$fecha_hasta = trim($_GET['fecha_hasta'] ?? '');
$limit       = max(1, min(200, (int)($_GET['limit'] ?? 50)));
$offset      = max(0, (int)($_GET['offset'] ?? 0));

// Construir query con filtros dinámicos
$where  = ['a.proyecto_id = ?'];
$params = [$proyecto_id];

if ($accion)      { $where[] = 'a.accion = ?';                      $params[] = $accion; }
if ($usuario_id)  { $where[] = 'a.usuario_id = ?';                  $params[] = $usuario_id; }
if ($fecha_desde) { $where[] = 'DATE(a.created_at) >= ?';           $params[] = $fecha_desde; }
if ($fecha_hasta) { $where[] = 'DATE(a.created_at) <= ?';           $params[] = $fecha_hasta; }

$whereClause = implode(' AND ', $where);

// Total para paginación
$countStmt = db()->prepare("SELECT COUNT(*) FROM actividad a WHERE $whereClause");
$countStmt->execute($params);
$total = (int)$countStmt->fetchColumn();

// Resultados con JOIN a usuarios para nombre
$params[] = $limit;
$params[] = $offset;
$stmt = db()->prepare(
    "SELECT a.id, a.proyecto_id, a.usuario_id, u.nombre AS usuario_nombre,
            a.accion, a.detalle, a.created_at
     FROM actividad a
     LEFT JOIN usuarios u ON u.id = a.usuario_id
     WHERE $whereClause
     ORDER BY a.created_at DESC
     LIMIT ? OFFSET ?"
);
$stmt->execute($params);
$items = $stmt->fetchAll();

json_ok(['items' => $items, 'total' => $total, 'limit' => $limit, 'offset' => $offset]);
