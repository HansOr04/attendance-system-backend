import { Request, Response, NextFunction } from 'express';
import { AuthService, JWTPayload } from '../services/auth.service';
import { logger } from '../utils/logger';

// Extender el tipo Request para incluir user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user: JWTPayload;
}

// Middleware para verificar autenticación
export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      res.status(401).json({
        success: false,
        message: 'Token de acceso requerido',
        code: 'TOKEN_REQUIRED'
      });
      return;
    }

    const token = authHeader.startsWith('Bearer ') 
      ? authHeader.slice(7) 
      : authHeader;

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Formato de token inválido',
        code: 'INVALID_TOKEN_FORMAT'
      });
      return;
    }

    // Verificar token
    const decoded = AuthService.verifyToken(token);
    
    // Agregar información del usuario al request
    req.user = decoded;
    
    logger.auth(`Usuario autenticado: ${decoded.email} (${decoded.rol})`);
    next();
  } catch (error) {
    logger.errorWithStack('Error en autenticación', error as Error);
    
    let message = 'Token inválido';
    let code = 'INVALID_TOKEN';

    if (error instanceof Error) {
      if (error.message === 'Token expirado') {
        message = 'Token expirado';
        code = 'TOKEN_EXPIRED';
      } else if (error.message === 'Token inválido') {
        message = 'Token inválido';
        code = 'INVALID_TOKEN';
      }
    }

    res.status(401).json({
      success: false,
      message,
      code
    });
  }
};

// Middleware para verificar roles específicos
export const requireRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = req.user;
      
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
        return;
      }

      if (!allowedRoles.includes(user.rol)) {
        logger.auth(`Acceso denegado para rol ${user.rol}. Roles permitidos: ${allowedRoles.join(', ')}`);
        
        res.status(403).json({
          success: false,
          message: 'No tienes permisos para acceder a este recurso',
          code: 'INSUFFICIENT_PERMISSIONS',
          requiredRoles: allowedRoles,
          userRole: user.rol
        });
        return;
      }

      logger.auth(`Acceso autorizado para rol ${user.rol}`);
      next();
    } catch (error) {
      logger.errorWithStack('Error en verificación de roles', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

// Middleware para verificar que el usuario sea admin
export const requireAdmin = requireRole(['admin']);

// Middleware para verificar que el usuario sea admin o encargado
export const requireAdminOrEncargado = requireRole(['admin', 'encargado']);

// Middleware para verificar acceso a sucursal específica
export const requireSucursalAccess = (getSucursalId?: (req: Request) => string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = req.user;
      
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
        return;
      }

      // Admin puede acceder a cualquier sucursal
      if (user.rol === 'admin') {
        next();
        return;
      }

      // Obtener ID de sucursal objetivo
      let targetSucursalId: string;
      
      if (getSucursalId) {
        targetSucursalId = getSucursalId(req);
      } else {
        // Por defecto, tomar de params o body
        targetSucursalId = req.params.sucursalId || req.body.sucursalId;
      }

      if (!targetSucursalId) {
        res.status(400).json({
          success: false,
          message: 'ID de sucursal requerido',
          code: 'SUCURSAL_ID_REQUIRED'
        });
        return;
      }

      // Verificar acceso según rol
      const hasAccess = AuthService.canAccessSucursal(
        user.rol, 
        user.sucursalId || null, 
        targetSucursalId
      );

      if (!hasAccess) {
        logger.auth(`Acceso denegado a sucursal ${targetSucursalId} para usuario ${user.email}`);
        
        res.status(403).json({
          success: false,
          message: 'No tienes acceso a esta sucursal',
          code: 'SUCURSAL_ACCESS_DENIED',
          userSucursal: user.sucursalId,
          targetSucursal: targetSucursalId
        });
        return;
      }

      logger.auth(`Acceso autorizado a sucursal ${targetSucursalId} para usuario ${user.email}`);
      next();
    } catch (error) {
      logger.errorWithStack('Error en verificación de acceso a sucursal', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

// Middleware opcional de autenticación (no falla si no hay token)
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      next();
      return;
    }

    const token = authHeader.startsWith('Bearer ') 
      ? authHeader.slice(7) 
      : authHeader;

    if (!token) {
      next();
      return;
    }

    try {
      const decoded = AuthService.verifyToken(token);
      req.user = decoded;
      logger.auth(`Usuario autenticado opcionalmente: ${decoded.email}`);
    } catch (error) {
      // En auth opcional, ignoramos errores de token
      logger.debug('Token opcional inválido, continuando sin autenticación');
    }

    next();
  } catch (error) {
    logger.errorWithStack('Error en autenticación opcional', error as Error);
    next(); // Continuar sin autenticación en caso de error
  }
};

// Middleware para verificar que el usuario solo acceda a sus propios datos
export const requireSelfOrAdmin = (getUserId?: (req: Request) => string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = req.user;
      
      if (!user) {
        res.status(401).json({
          success: false,
          message: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
        return;
      }

      // Admin puede acceder a datos de cualquier usuario
      if (user.rol === 'admin') {
        next();
        return;
      }

      // Obtener ID del usuario objetivo
      let targetUserId: string;
      
      if (getUserId) {
        targetUserId = getUserId(req);
      } else {
        targetUserId = req.params.userId || req.params.id;
      }

      if (!targetUserId) {
        res.status(400).json({
          success: false,
          message: 'ID de usuario requerido',
          code: 'USER_ID_REQUIRED'
        });
        return;
      }

      // Verificar que el usuario solo acceda a sus propios datos
      if (user.userId !== targetUserId) {
        logger.auth(`Acceso denegado: usuario ${user.email} intentó acceder a datos de ${targetUserId}`);
        
        res.status(403).json({
          success: false,
          message: 'Solo puedes acceder a tus propios datos',
          code: 'SELF_ACCESS_ONLY'
        });
        return;
      }

      next();
    } catch (error) {
      logger.errorWithStack('Error en verificación de acceso propio', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR'
      });
    }
  };
};

// Middleware para rate limiting básico por usuario
const userRequestCounts = new Map<string, { count: number; resetTime: number }>();

export const rateLimitByUser = (maxRequests: number = 100, windowMs: number = 60000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = req.user;
      
      if (!user) {
        next();
        return;
      }

      const now = Date.now();
      const userKey = user.userId;
      const userLimit = userRequestCounts.get(userKey);

      if (!userLimit || now > userLimit.resetTime) {
        // Reset o primera vez
        userRequestCounts.set(userKey, {
          count: 1,
          resetTime: now + windowMs
        });
        next();
        return;
      }

      if (userLimit.count >= maxRequests) {
        logger.auth(`Rate limit excedido para usuario ${user.email}`);
        
        res.status(429).json({
          success: false,
          message: 'Demasiadas solicitudes, intenta más tarde',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil((userLimit.resetTime - now) / 1000)
        });
        return;
      }

      userLimit.count++;
      next();
    } catch (error) {
      logger.errorWithStack('Error en rate limiting', error as Error);
      next(); // Continuar en caso de error
    }
  };
};