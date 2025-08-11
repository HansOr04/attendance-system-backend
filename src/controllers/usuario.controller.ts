import { Request, Response } from 'express';
import { 
  UsuarioModel, 
  Usuario, 
  CreateUsuarioInput, 
  UpdateUsuarioInput,
  UsuarioFilters,
  PaginationParams 
} from '../models/usuario.model';
import { AuthService } from '../services/auth.service';
import { logger, logSafe } from '../utils/logger';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class UsuarioController {
  // Obtener todos los usuarios con filtros y paginación
  static async getAll(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const filters: UsuarioFilters = {
        rol: req.query.rol as string,
        estado: req.query.estado as string,
        sucursalId: req.query.sucursalId as string,
        search: req.query.search as string
      };

      const pagination: PaginationParams = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10
      };

      // Verificar permisos: empleados no pueden ver otros usuarios
      if (req.user.rol === 'empleado') {
        res.status(403).json({
          success: false,
          message: 'No tienes permisos para ver otros usuarios',
          code: 'INSUFFICIENT_PERMISSIONS'
        });
        return;
      }

      // Encargados solo pueden ver usuarios de su sucursal
      if (req.user.rol === 'encargado' && req.user.sucursalId) {
        filters.sucursalId = req.user.sucursalId;
      }

      logger.api(`Obteniendo usuarios con filtros: ${JSON.stringify(filters)}`);

      const result = await UsuarioModel.findAll(filters, pagination);

      res.status(200).json({
        success: true,
        message: 'Usuarios obtenidos exitosamente',
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener usuarios', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Obtener usuario por ID
  static async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      // Verificar permisos: usuarios solo pueden ver su propio perfil (excepto admin)
      if (req.user.rol !== 'admin' && req.user.userId !== id) {
        res.status(403).json({
          success: false,
          message: 'Solo puedes acceder a tu propio perfil',
          code: 'INSUFFICIENT_PERMISSIONS'
        });
        return;
      }

      logger.api(`Obteniendo usuario por ID: ${id}`);

      const usuario = await UsuarioModel.findById(id);

      if (!usuario) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Remover password hash de la respuesta
      const { passwordHash: _, ...usuarioResponse } = usuario;

      res.status(200).json({
        success: true,
        message: 'Usuario obtenido exitosamente',
        data: usuarioResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener usuario por ID', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Crear nuevo usuario (solo admin)
  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { email, password, rol, sucursalId } = req.body;

      logSafe('Creando nuevo usuario', { email, rol, sucursalId });

      // Verificar que el email no exista
      const existingUser = await UsuarioModel.findByEmail(email);
      if (existingUser) {
        res.status(409).json({
          success: false,
          message: 'El email ya está registrado',
          code: 'EMAIL_ALREADY_EXISTS'
        });
        return;
      }

      // Validar fortaleza de contraseña
      const passwordValidation = AuthService.validatePasswordStrength(password);
      if (!passwordValidation.valid) {
        res.status(400).json({
          success: false,
          message: passwordValidation.message,
          code: 'WEAK_PASSWORD'
        });
        return;
      }

      // Hashear contraseña
      const passwordHash = await AuthService.hashPassword(password);

      // Crear usuario
      const createUserData: CreateUsuarioInput = {
        email,
        passwordHash,
        rol: rol || 'empleado',
        sucursalId: sucursalId || null
      };

      const newUser = await UsuarioModel.create(createUserData);

      // Remover password hash de la respuesta
      const { passwordHash: _, ...userResponse } = newUser;

      logger.auth(`Usuario creado exitosamente por admin: ${email}`);

      res.status(201).json({
        success: true,
        message: 'Usuario creado exitosamente',
        data: userResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al crear usuario', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Actualizar usuario
  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const updateData: UpdateUsuarioInput = req.body;

      // Verificar permisos
      if (req.user.rol !== 'admin' && req.user.userId !== id) {
        res.status(403).json({
          success: false,
          message: 'Solo puedes actualizar tu propio perfil',
          code: 'INSUFFICIENT_PERMISSIONS'
        });
        return;
      }

      // Los empleados no pueden cambiar su rol o sucursal
      if (req.user.rol === 'empleado') {
        delete updateData.rol;
        delete updateData.sucursalId;
        delete updateData.estado;
      }

      // Verificar que el email no esté en uso por otro usuario
      if (updateData.email) {
        const emailExists = await UsuarioModel.emailExists(updateData.email, id);
        if (emailExists) {
          res.status(409).json({
            success: false,
            message: 'El email ya está registrado por otro usuario',
            code: 'EMAIL_ALREADY_EXISTS'
          });
          return;
        }
      }

      logSafe(`Actualizando usuario ${id}`, updateData);

      const updatedUser = await UsuarioModel.update(id, updateData);

      if (!updatedUser) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Remover password hash de la respuesta
      const { passwordHash: _, ...userResponse } = updatedUser;

      logger.auth(`Usuario actualizado exitosamente: ${id}`);

      res.status(200).json({
        success: true,
        message: 'Usuario actualizado exitosamente',
        data: userResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al actualizar usuario', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Eliminar usuario (solo admin)
  static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      // No permitir que el admin se elimine a sí mismo
      if (req.user.userId === id) {
        res.status(400).json({
          success: false,
          message: 'No puedes eliminar tu propia cuenta',
          code: 'CANNOT_DELETE_SELF'
        });
        return;
      }

      logger.auth(`Eliminando usuario: ${id}`);

      const success = await UsuarioModel.softDelete(id);

      if (!success) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      logger.auth(`Usuario eliminado exitosamente: ${id}`);

      res.status(200).json({
        success: true,
        message: 'Usuario eliminado exitosamente'
      });
    } catch (error) {
      logger.errorWithStack('Error al eliminar usuario', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Obtener usuarios por rol
  static async getByRole(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { rol } = req.params;

      // Verificar que el rol sea válido
      if (!['admin', 'encargado', 'empleado'].includes(rol)) {
        res.status(400).json({
          success: false,
          message: 'Rol inválido',
          code: 'INVALID_ROLE'
        });
        return;
      }

      logger.api(`Obteniendo usuarios por rol: ${rol}`);

      const usuarios = await UsuarioModel.findByRole(rol);

      // Remover password hash de todas las respuestas
      const usuariosResponse = usuarios.map(usuario => {
        const { passwordHash: _, ...userResponse } = usuario;
        return userResponse;
      });

      res.status(200).json({
        success: true,
        message: `Usuarios con rol ${rol} obtenidos exitosamente`,
        data: usuariosResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener usuarios por rol', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Obtener usuarios por sucursal
  static async getBySucursal(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { sucursalId } = req.params;

      // Verificar permisos de acceso a la sucursal
      if (req.user.rol !== 'admin') {
        if (req.user.sucursalId !== sucursalId) {
          res.status(403).json({
            success: false,
            message: 'No tienes acceso a esta sucursal',
            code: 'SUCURSAL_ACCESS_DENIED'
          });
          return;
        }
      }

      logger.api(`Obteniendo usuarios por sucursal: ${sucursalId}`);

      const usuarios = await UsuarioModel.findBySucursal(sucursalId);

      // Remover password hash de todas las respuestas
      const usuariosResponse = usuarios.map(usuario => {
        const { passwordHash: _, ...userResponse } = usuario;
        return userResponse;
      });

      res.status(200).json({
        success: true,
        message: 'Usuarios de la sucursal obtenidos exitosamente',
        data: usuariosResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener usuarios por sucursal', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Activar/desactivar usuario (solo admin)
  static async toggleStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { estado } = req.body;

      if (!['activo', 'inactivo'].includes(estado)) {
        res.status(400).json({
          success: false,
          message: 'Estado inválido. Debe ser: activo o inactivo',
          code: 'INVALID_STATUS'
        });
        return;
      }

      // No permitir que el admin se desactive a sí mismo
      if (req.user.userId === id && estado === 'inactivo') {
        res.status(400).json({
          success: false,
          message: 'No puedes desactivar tu propia cuenta',
          code: 'CANNOT_DEACTIVATE_SELF'
        });
        return;
      }

      logger.auth(`Cambiando estado de usuario ${id} a: ${estado}`);

      const updatedUser = await UsuarioModel.update(id, { estado });

      if (!updatedUser) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      // Remover password hash de la respuesta
      const { passwordHash: _, ...userResponse } = updatedUser;

      logger.auth(`Estado de usuario cambiado exitosamente: ${id} -> ${estado}`);

      res.status(200).json({
        success: true,
        message: `Usuario ${estado === 'activo' ? 'activado' : 'desactivado'} exitosamente`,
        data: userResponse
      });
    } catch (error) {
      logger.errorWithStack('Error al cambiar estado de usuario', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }
}