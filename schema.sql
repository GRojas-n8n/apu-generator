-- APU Generator — Schema completo
-- Módulos M01-M10 (MVP) + V2 (Licenciamiento / Dashboard Maestro)
-- Convención: UUID como PK (CHAR(36)), snake_case

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ─── M01: Empresas y Usuarios ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS empresas (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  logo_url VARCHAR(500),
  color_primario VARCHAR(7) NOT NULL DEFAULT '#1e293b',
  sistema_nombre VARCHAR(100) NOT NULL DEFAULT 'APU Generator',
  fecha_vencimiento DATE,
  estatus ENUM('activa','bloqueada','suspendida') NOT NULL DEFAULT 'activa',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  rol ENUM('master_admin','admin','analista','residente') NOT NULL DEFAULT 'analista',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email (email),
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M02: Catálogo de insumos ────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS categorias_insumo (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  nombre VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_empresa_categoria (empresa_id, nombre),
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS materiales (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  unidad VARCHAR(50) NOT NULL,
  precio DECIMAL(12,2) NOT NULL,
  desperdicio DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  categoria VARCHAR(100),
  proveedor VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  FULLTEXT KEY ft_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mano_obra (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  cuadrilla VARCHAR(255),
  rendimiento_diario DECIMAL(10,2),
  salario_real DECIMAL(12,2),
  fsr DECIMAL(5,4) DEFAULT 1.0000,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  FULLTEXT KEY ft_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS maquinaria (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  costo_horario DECIMAL(12,2),
  rendimiento_horario DECIMAL(10,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  FULLTEXT KEY ft_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M03: Proyectos y Procesamiento IA ─────────────────────────────────────

CREATE TABLE IF NOT EXISTS proyectos (
  id CHAR(36) PRIMARY KEY,
  empresa_id CHAR(36) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  cliente VARCHAR(255),
  fecha_captura DATE,
  estatus ENUM('borrador','en_proceso','completado') NOT NULL DEFAULT 'borrador',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conceptos (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL,
  clave VARCHAR(50) NOT NULL,
  descripcion TEXT NOT NULL,
  unidad VARCHAR(50) NOT NULL,
  cantidad DECIMAL(12,4) NOT NULL DEFAULT 1,
  costo_directo DECIMAL(14,2),
  precio_unitario DECIMAL(14,2),
  herramienta_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 3.00,
  orden INT NOT NULL DEFAULT 0,
  generado_ia TINYINT(1) NOT NULL DEFAULT 0,
  error_ia TINYINT(1) NOT NULL DEFAULT 0,
  validado_humano TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M04: Detalle de APU ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS detalle_concepto (
  id CHAR(36) PRIMARY KEY,
  concepto_id CHAR(36) NOT NULL,
  tipo ENUM('material','mano_obra','maquinaria') NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  unidad VARCHAR(50),
  cantidad DECIMAL(12,4) NOT NULL,
  precio_unitario DECIMAL(12,2) NOT NULL,
  desperdicio DECIMAL(5,2) NOT NULL DEFAULT 0,
  id_insumo_origen CHAR(36),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (concepto_id) REFERENCES conceptos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M05: Sobrecosto ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sobrecosto_config (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL,
  indirectos DECIMAL(5,2) NOT NULL DEFAULT 0,
  financiamiento DECIMAL(5,2) NOT NULL DEFAULT 0,
  utilidad DECIMAL(5,2) NOT NULL DEFAULT 0,
  cargos DECIMAL(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_proyecto (proyecto_id),
  FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M09: Historial y auditoría ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS actividad (
  id CHAR(36) PRIMARY KEY,
  proyecto_id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  accion VARCHAR(100) NOT NULL,
  detalle TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── M08: Offline sync ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS sync_log (
  id CHAR(36) PRIMARY KEY,
  concepto_id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  accion ENUM('creado','modificado','validado') NOT NULL,
  payload JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (concepto_id) REFERENCES conceptos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── V2: Dashboard Maestro de Rentas ─────────────────────────────────────────
-- Estas tablas viven en la instalación de Germán (master dashboard).
-- NO se crean en las instancias de los clientes.

CREATE TABLE IF NOT EXISTS clientes (
  id CHAR(36) PRIMARY KEY,
  nombre VARCHAR(255) NOT NULL,
  instancia_url VARCHAR(500) NOT NULL,
  licencias INT NOT NULL DEFAULT 1,
  renta_mensual DECIMAL(10,2) NOT NULL,
  costo_licencia DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  fecha_inicio DATE NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  estatus ENUM('activo','proximo_vencer','vencido','suspendido') NOT NULL DEFAULT 'activo',
  token_licencia CHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_token (token_licencia),
  UNIQUE KEY uq_instancia (instancia_url)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pagos_clientes (
  id CHAR(36) PRIMARY KEY,
  cliente_id CHAR(36) NOT NULL,
  monto DECIMAL(10,2) NOT NULL,
  concepto VARCHAR(255),
  fecha_pago DATE NOT NULL,
  metodo_pago VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS licencia_log (
  id CHAR(36) PRIMARY KEY,
  cliente_id CHAR(36) NOT NULL,
  accion ENUM('creada','renovada','suspendida','reactivada','licencias_cambiadas') NOT NULL,
  detalle TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Datos iniciales ─────────────────────────────────────────────────────────

-- Empresa demo (password: password) — cambiar antes de producción
INSERT IGNORE INTO empresas (id, nombre, color_primario, sistema_nombre)
VALUES ('00000000000000000000000000000001', 'Demo Constructora', '#2563eb', 'APU Generator');

INSERT IGNORE INTO usuarios (id, empresa_id, email, password_hash, nombre, rol)
VALUES (
  '00000000000000000000000000000002',
  '00000000000000000000000000000001',
  'admin@demo.com',
  '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
  'Administrador Demo',
  'admin'
);
