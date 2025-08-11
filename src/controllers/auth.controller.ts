import { Request, Response } from 'express';
import { AuthService, LoginCredentials, RegisterData } from '../services/auth.service';
import { logger, logSafe } from '../utils/logger';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class AuthController {
  // Registro de usuario
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const registerData: RegisterData = req.body;

      logSafe('Intento de registro de usuario', { email: registerData.email, rol: registerData.rol });

      const result = await AuthService.register(registerData);

      logger.auth(`Usuario registrado exitosamente: ${registerData.email}`);

      res.status(201).json({
        success: true,
        message: 'Usuario registrado exitosamente',
        data: result
      });
    } catch (error) {
      logger.errorWithStack('Error en registro de usuario', error as Error);

      // Manejar errores específicos
      if (error instanceof Error) {
        if (error.message === 'El email ya está registrado') {
          res.status(409).json({
            success: false,
            message: error.message,
            code: 'EMAIL_ALREADY_EXISTS'
          });
          return;
        }

        if (error.message.includes('validación')) {
          res.status(400).json({
            success: false,
            message: error.message,
            code: 'VALIDATION_ERROR'
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Inicio de sesión
  static async login(req: Request, res: Response): Promise<void> {
    try {
      const credentials: LoginCredentials = req.body;

      logSafe('Intento de login', { email: credentials.email });

      const result = await AuthService.login(credentials);

      logger.auth(`Login exitoso: ${credentials.email}`);

      res.status(200).json({
        success: true,
        message: 'Login exitoso',
        data: result
      });
    } catch (error) {
      logger.errorWithStack('Error en login', error as Error);

      // Manejar errores específicos
      if (error instanceof Error) {
        if (error.message === 'Credenciales inválidas') {
          res.status(401).json({
            success: false,
            message: 'Email o contraseña incorrectos',
            code: 'INVALID_CREDENTIALS'
          });
          return;
        }

        if (error.message === 'Usuario inactivo') {
          res.status(403).json({
            success: false,
            message: 'Usuario inactivo. Contacta al administrador',
            code: 'USER_INACTIVE'
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Obtener perfil del usuario autenticado
  static async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user.userId;

      logger.auth(`Solicitud de perfil para usuario: ${userId}`);

      const userProfile = await AuthService.getProfile(userId);

      if (!userProfile) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Perfil obtenido exitosamente',
        data: userProfile
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener perfil', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Cambiar contraseña
  static async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user.userId;
      const { currentPassword, newPassword } = req.body;

      logger.auth(`Solicitud de cambio de contraseña para usuario: ${userId}`);

      const success = await AuthService.changePassword(userId, currentPassword, newPassword);

      if (!success) {
        res.status(400).json({
          success: false,
          message: 'No se pudo cambiar la contraseña',
          code: 'PASSWORD_CHANGE_FAILED'
        });
        return;
      }

      logger.auth(`Contraseña cambiada exitosamente para usuario: ${userId}`);

      res.status(200).json({
        success: true,
        message: 'Contraseña cambiada exitosamente'
      });
    } catch (error) {
      logger.errorWithStack('Error al cambiar contraseña', error as Error);

      // Manejar errores específicos
      if (error instanceof Error) {
        if (error.message === 'Usuario no encontrado') {
          res.status(404).json({
            success: false,
            message: error.message,
            code: 'USER_NOT_FOUND'
          });
          return;
        }

        if (error.message === 'Contraseña actual incorrecta') {
          res.status(400).json({
            success: false,
            message: error.message,
            code: 'CURRENT_PASSWORD_INCORRECT'
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Refrescar token
  static async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader) {
        res.status(401).json({
          success: false,
          message: 'Token requerido para refresh',
          code: 'TOKEN_REQUIRED'
        });
        return;
      }

      const token = authHeader.startsWith('Bearer ') 
        ? authHeader.slice(7) 
        : authHeader;

      logger.auth('Solicitud de refresh token');

      const result = await AuthService.refreshToken(token);

      res.status(200).json({
        success: true,
        message: 'Token refrescado exitosamente',
        data: result
      });
    } catch (error) {
      logger.errorWithStack('Error al refrescar token', error as Error);

      // Manejar errores específicos
      if (error instanceof Error) {
        if (error.message.includes('Token')) {
          res.status(401).json({
            success: false,
            message: error.message,
            code: 'INVALID_TOKEN'
          });
          return;
        }

        if (error.message === 'Usuario no válido') {
          res.status(401).json({
            success: false,
            message: 'Usuario no válido o inactivo',
            code: 'USER_INVALID'
          });
          return;
        }
      }

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Logout
  static async logout(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') 
        ? authHeader.slice(7) 
        : authHeader;

      if (!token) {
        res.status(400).json({
          success: false,
          message: 'Token requerido para logout',
          code: 'TOKEN_REQUIRED'
        });
        return;
      }

      logger.auth(`Logout de usuario: ${req.user.email}`);

      const success = await AuthService.logout(token);

      if (!success) {
        res.status(400).json({
          success: false,
          message: 'Error en logout',
          code: 'LOGOUT_FAILED'
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Logout exitoso'
      });
    } catch (error) {
      logger.errorWithStack('Error en logout', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Validar fortaleza de contraseña
  static async validatePassword(req: Request, res: Response): Promise<void> {
    try {
      const { password } = req.body;

      if (!password) {
        res.status(400).json({
          success: false,
          message: 'Contraseña requerida',
          code: 'PASSWORD_REQUIRED'
        });
        return;
      }

      const validation = AuthService.validatePasswordStrength(password);

      res.status(200).json({
        success: true,
        message: 'Validación de contraseña completada',
        data: validation
      });
    } catch (error) {
      logger.errorWithStack('Error al validar contraseña', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Verificar token (útil para verificar si el token sigue siendo válido)
  static async verifyToken(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      // Si llegamos aquí, el token ya fue validado por el middleware
      res.status(200).json({
        success: true,
        message: 'Token válido',
        data: {
          user: req.user,
          tokenValid: true
        }
      });
    } catch (error) {
      logger.errorWithStack('Error al verificar token', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }

  // Obtener información de la sesión actual
  static async getSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = req.user;

      // Obtener datos completos del usuario
      const userProfile = await AuthService.getProfile(user.userId);

      if (!userProfile) {
        res.status(404).json({
          success: false,
          message: 'Usuario no encontrado',
          code: 'USER_NOT_FOUND'
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Información de sesión obtenida',
        data: {
          user: userProfile,
          sessionInfo: {
            loginTime: new Date(), // En implementación real, se guardaría en la BD
            tokenExpiry: user.exp ? new Date(user.exp * 1000) : null,
            permissions: {
              isAdmin: user.rol === 'admin',
              isEncargado: user.rol === 'encargado',
              isEmpleado: user.rol === 'empleado',
              sucursalAccess: user.sucursalId
            }
          }
        }
      });
    } catch (error) {
      logger.errorWithStack('Error al obtener información de sesión', error as Error);

      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  }
}