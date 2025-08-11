-- ===============================================
-- MIGRACIÓN 001: CREAR TABLA USUARIOS
-- Sistema de Registro de Asistencia - Fase 1
-- ===============================================

USE AsistenciaDB;

-- Verificar si la tabla existe antes de crearla
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Usuarios' AND xtype='U')
BEGIN
    CREATE TABLE Usuarios (
        Id UNIQUEIDENTIFIER DEFAULT NEWID() PRIMARY KEY,
        Email NVARCHAR(100) UNIQUE NOT NULL,
        PasswordHash NVARCHAR(255) NOT NULL,
        Rol NVARCHAR(20) NOT NULL DEFAULT 'empleado', 
        -- 'admin', 'encargado', 'empleado'
        SucursalId UNIQUEIDENTIFIER NULL, -- Para futuras fases
        Estado NVARCHAR(20) DEFAULT 'activo',
        FechaCreacion DATETIME2 DEFAULT GETDATE(),
        FechaModificacion DATETIME2 DEFAULT GETDATE()
    );

    -- Crear índices para optimizar consultas
    CREATE INDEX IX_Usuarios_Email ON Usuarios(Email);
    CREATE INDEX IX_Usuarios_Rol ON Usuarios(Rol);
    CREATE INDEX IX_Usuarios_Estado ON Usuarios(Estado);

    PRINT 'Tabla Usuarios creada exitosamente.';
END
ELSE
BEGIN
    PRINT 'La tabla Usuarios ya existe.';
END

-- Crear usuario administrador por defecto
IF NOT EXISTS (SELECT * FROM Usuarios WHERE Email = 'admin@empresa.com')
BEGIN
    INSERT INTO Usuarios (Email, PasswordHash, Rol, Estado)
    VALUES (
        'admin@empresa.com',
        '$2b$10$K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8', -- password: admin123
        'admin',
        'activo'
    );
    
    PRINT 'Usuario administrador creado exitosamente.';
    PRINT 'Email: admin@empresa.com';
    PRINT 'Password: admin123';
END

-- Verificar que la tabla se creó correctamente
SELECT 
    TABLE_NAME, 
    COLUMN_NAME, 
    DATA_TYPE, 
    IS_NULLABLE,
    COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS 
WHERE TABLE_NAME = 'Usuarios'
ORDER BY ORDINAL_POSITION;

PRINT 'Migración 001 completada exitosamente.';