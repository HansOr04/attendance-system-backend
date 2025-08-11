import { database, sql } from '../config/database';
import { logger } from '../utils/logger';

export interface Usuario {
  id: string;
  email: string;
  passwordHash: string;
  rol: 'admin' | 'encargado' | 'empleado';
  sucursalId?: string | null;
  estado: 'activo' | 'inactivo';
  fechaCreacion: Date;
  fechaModificacion: Date;
}

export interface CreateUsuarioInput {
  email: string;
  passwordHash: string;
  rol?: 'admin' | 'encargado' | 'empleado';
  sucursalId?: string | null;
}

export interface UpdateUsuarioInput {
  email?: string;
  rol?: 'admin' | 'encargado' | 'empleado';
  sucursalId?: string | null;
  estado?: 'activo' | 'inactivo';
}

export interface UsuarioFilters {
  rol?: string;
  estado?: string;
  sucursalId?: string;
  search?: string; // Para buscar por email
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class UsuarioModel {
  // Crear usuario - CORREGIDO PARA CREAR COMO ACTIVO POR DEFECTO
  static async create(usuarioData: CreateUsuarioInput): Promise<Usuario> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      const query = `
        INSERT INTO Usuarios (Email, PasswordHash, Rol, SucursalId, Estado, FechaCreacion, FechaModificacion)
        OUTPUT INSERTED.*
        VALUES (@email, @passwordHash, @rol, @sucursalId, 'activo', GETDATE(), GETDATE())
      `;

      request.input('email', sql.NVarChar(100), usuarioData.email);
      request.input('passwordHash', sql.NVarChar(255), usuarioData.passwordHash);
      request.input('rol', sql.NVarChar(20), usuarioData.rol || 'empleado');
      request.input('sucursalId', sql.UniqueIdentifier, usuarioData.sucursalId || null);

      const result = await request.query(query);
      
      if (result.recordset.length === 0) {
        throw new Error('No se pudo crear el usuario');
      }

      logger.auth(`Usuario creado exitosamente: ${usuarioData.email}`);
      return result.recordset[0];
    } catch (error) {
      logger.errorWithStack('Error al crear usuario', error as Error);
      throw error;
    }
  }

  // Buscar usuario por ID - CORREGIDO PARA INCLUIR INACTIVOS
  static async findById(id: string): Promise<Usuario | null> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      // CORREGIDO: Buscar usuario independientemente del estado
      const query = `
        SELECT * FROM Usuarios 
        WHERE Id = @id
      `;

      request.input('id', sql.UniqueIdentifier, id);
      const result = await request.query(query);

      return result.recordset.length > 0 ? result.recordset[0] : null;
    } catch (error) {
      logger.errorWithStack('Error al buscar usuario por ID', error as Error);
      throw error;
    }
  }

  // Buscar usuario por email - CORREGIDO PARA INCLUIR INACTIVOS
  // Buscar usuario por email - CORREGIDO CON MAPEO DE CAMPOS
static async findByEmail(email: string): Promise<Usuario | null> {
  try {
    const pool = database.getPool();
    const request = pool.request();

    const query = `
      SELECT * FROM Usuarios 
      WHERE Email = @email
    `;

    request.input('email', sql.NVarChar(100), email);
    const result = await request.query(query);

    if (result.recordset.length === 0) {
      return null;
    }

    // MAPEAR CAMPOS DE SQL SERVER (mayúsculas) A JAVASCRIPT (minúsculas)
    const usuario = result.recordset[0];
    const usuarioMapeado = {
      id: usuario.Id,
      email: usuario.Email,
      passwordHash: usuario.PasswordHash,
      rol: usuario.Rol,
      sucursalId: usuario.SucursalId,
      estado: usuario.Estado,  // ← MAPEO CLAVE: Estado → estado
      fechaCreacion: usuario.FechaCreacion,
      fechaModificacion: usuario.FechaModificacion
    };

    return usuarioMapeado;
  } catch (error) {
    logger.errorWithStack('Error al buscar usuario por email', error as Error);
    throw error;
  }
}

  // Obtener todos los usuarios con paginación y filtros
  static async findAll(
    filters: UsuarioFilters = {},
    pagination: PaginationParams = { page: 1, limit: 10 }
  ): Promise<PaginatedResult<Usuario>> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      // Construir WHERE clause dinámicamente
      const whereConditions: string[] = ["Estado = 'activo'"]; // Solo usuarios activos en listados
      
      if (filters.rol) {
        whereConditions.push("Rol = @rol");
        request.input('rol', sql.NVarChar(20), filters.rol);
      }

      if (filters.sucursalId) {
        whereConditions.push("SucursalId = @sucursalId");
        request.input('sucursalId', sql.UniqueIdentifier, filters.sucursalId);
      }

      if (filters.search) {
        whereConditions.push("Email LIKE @search");
        request.input('search', sql.NVarChar(100), `%${filters.search}%`);
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

      // Query para contar total de registros
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM Usuarios 
        ${whereClause}
      `;

      // Query para obtener datos paginados
      const offset = (pagination.page - 1) * pagination.limit;
      request.input('offset', sql.Int, offset);
      request.input('limit', sql.Int, pagination.limit);

      const dataQuery = `
        SELECT * FROM Usuarios 
        ${whereClause}
        ORDER BY FechaCreacion DESC
        OFFSET @offset ROWS
        FETCH NEXT @limit ROWS ONLY
      `;

      // Ejecutar ambas queries
      const [countResult, dataResult] = await Promise.all([
        request.query(countQuery),
        request.query(dataQuery)
      ]);

      const total = countResult.recordset[0].total;
      const totalPages = Math.ceil(total / pagination.limit);

      return {
        data: dataResult.recordset,
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages
        }
      };
    } catch (error) {
      logger.errorWithStack('Error al obtener usuarios', error as Error);
      throw error;
    }
  }

  // Actualizar usuario
  static async update(id: string, updateData: UpdateUsuarioInput): Promise<Usuario | null> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      // Construir SET clause dinámicamente
      const setFields: string[] = ['FechaModificacion = GETDATE()'];
      
      if (updateData.email !== undefined) {
        setFields.push('Email = @email');
        request.input('email', sql.NVarChar(100), updateData.email);
      }

      if (updateData.rol !== undefined) {
        setFields.push('Rol = @rol');
        request.input('rol', sql.NVarChar(20), updateData.rol);
      }

      if (updateData.sucursalId !== undefined) {
        setFields.push('SucursalId = @sucursalId');
        request.input('sucursalId', sql.UniqueIdentifier, updateData.sucursalId);
      }

      if (updateData.estado !== undefined) {
        setFields.push('Estado = @estado');
        request.input('estado', sql.NVarChar(20), updateData.estado);
      }

      const query = `
        UPDATE Usuarios 
        SET ${setFields.join(', ')}
        OUTPUT INSERTED.*
        WHERE Id = @id
      `;

      request.input('id', sql.UniqueIdentifier, id);
      const result = await request.query(query);

      if (result.recordset.length === 0) {
        return null;
      }

      logger.auth(`Usuario actualizado exitosamente: ${id}`);
      return result.recordset[0];
    } catch (error) {
      logger.errorWithStack('Error al actualizar usuario', error as Error);
      throw error;
    }
  }

  // Soft delete - cambiar estado a inactivo
  static async softDelete(id: string): Promise<boolean> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      const query = `
        UPDATE Usuarios 
        SET Estado = 'inactivo', FechaModificacion = GETDATE()
        WHERE Id = @id
      `;

      request.input('id', sql.UniqueIdentifier, id);
      const result = await request.query(query);

      const success = result.rowsAffected[0] > 0;
      
      if (success) {
        logger.auth(`Usuario eliminado (soft delete): ${id}`);
      }

      return success;
    } catch (error) {
      logger.errorWithStack('Error al eliminar usuario', error as Error);
      throw error;
    }
  }

  // Verificar si email ya existe - CORREGIDO PARA INCLUIR INACTIVOS
  static async emailExists(email: string, excludeId?: string): Promise<boolean> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      // CORREGIDO: Verificar email independientemente del estado
      let query = `
        SELECT COUNT(*) as count 
        FROM Usuarios 
        WHERE Email = @email
      `;

      if (excludeId) {
        query += ' AND Id != @excludeId';
        request.input('excludeId', sql.UniqueIdentifier, excludeId);
      }

      request.input('email', sql.NVarChar(100), email);
      const result = await request.query(query);

      return result.recordset[0].count > 0;
    } catch (error) {
      logger.errorWithStack('Error al verificar email existente', error as Error);
      throw error;
    }
  }

  // Obtener usuarios por rol
  static async findByRole(rol: string): Promise<Usuario[]> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      const query = `
        SELECT * FROM Usuarios 
        WHERE Rol = @rol AND Estado = 'activo'
        ORDER BY FechaCreacion DESC
      `;

      request.input('rol', sql.NVarChar(20), rol);
      const result = await request.query(query);

      return result.recordset;
    } catch (error) {
      logger.errorWithStack('Error al buscar usuarios por rol', error as Error);
      throw error;
    }
  }

  // Obtener usuarios por sucursal
  static async findBySucursal(sucursalId: string): Promise<Usuario[]> {
    try {
      const pool = database.getPool();
      const request = pool.request();

      const query = `
        SELECT * FROM Usuarios 
        WHERE SucursalId = @sucursalId AND Estado = 'activo'
        ORDER BY FechaCreacion DESC
      `;

      request.input('sucursalId', sql.UniqueIdentifier, sucursalId);
      const result = await request.query(query);

      return result.recordset;
    } catch (error) {
      logger.errorWithStack('Error al buscar usuarios por sucursal', error as Error);
      throw error;
    }
  }
}