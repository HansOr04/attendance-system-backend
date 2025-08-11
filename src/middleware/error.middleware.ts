import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

// Interfaz para errores personalizados
export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  isOperational?: boolean;
}

// Clase para errores de aplicación
export class ApplicationError extends Error implements AppError {
  public statusCode: number;
  public code: string;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code: string = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

// Errores específicos de la aplicación
export class ValidationError extends ApplicationError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class AuthenticationError extends ApplicationError {
  constructor(message: string = 'No autorizado') {
    super(message, 401, 'AUTHENTICATION_ERROR');
  }
}

export class AuthorizationError extends ApplicationError {
  constructor(message: string = 'Acceso denegado') {
    super(message, 403, 'AUTHORIZATION_ERROR');
  }
}

export class NotFoundError extends ApplicationError {
  constructor(message: string = 'Recurso no encontrado') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends ApplicationError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT_ERROR');
  }
}

export class DatabaseError extends ApplicationError {
  constructor(message: string = 'Error en la base de datos') {
    super(message, 500, 'DATABASE_ERROR');
  }
}

// Middleware para manejo de errores no encontrados (404)
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = new NotFoundError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`);
  next(error);
};

// Middleware principal de manejo de errores
export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Log del error
    if (error.statusCode && error.statusCode >= 500) {
      logger.errorWithStack('Error interno del servidor', error);
    } else {
      logger.error('Error de aplicación:', error.message);
    }

    // Determinar código de estado y mensaje
    const statusCode = error.statusCode || 500;
    const code = error.code || 'INTERNAL_ERROR';
    let message = error.message || 'Error interno del servidor';

    // En producción, ocultar detalles internos
    if (process.env.NODE_ENV === 'production' && statusCode >= 500) {
      message = 'Error interno del servidor';
    }

    // Respuesta de error estandarizada
    const errorResponse: any = {
      success: false,
      message,
      code,
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      method: req.method
    };

    // Agregar stack trace solo en desarrollo
    if (process.env.NODE_ENV === 'development' && error.stack) {
      errorResponse.stack = error.stack;
    }

    // Agregar información adicional según el tipo de error
    if (statusCode === 400) {
      errorResponse.hint = 'Verifica los datos enviados';
    } else if (statusCode === 401) {
      errorResponse.hint = 'Inicia sesión o verifica tu token';
    } else if (statusCode === 403) {
      errorResponse.hint = 'No tienes permisos para esta acción';
    } else if (statusCode === 404) {
      errorResponse.hint = 'El recurso solicitado no existe';
    } else if (statusCode === 409) {
      errorResponse.hint = 'El recurso ya existe o hay un conflicto';
    }

    res.status(statusCode).json(errorResponse);
  } catch (handlingError) {
    // Si hay error manejando el error, responder con error básico
    logger.errorWithStack('Error manejando error', handlingError as Error);
    
    res.status(500).json({
      success: false,
      message: 'Error crítico del servidor',
      code: 'CRITICAL_ERROR',
      timestamp: new Date().toISOString()
    });
  }
};

// Middleware para errores async/await
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Middleware para validar que la respuesta tenga el formato correcto
export const validateResponse = (req: Request, res: Response, next: NextFunction): void => {
  const originalSend = res.send;
  
  res.send = function(data: any) {
    try {
      // Si la respuesta es JSON, validar estructura
      if (res.getHeader('content-type')?.toString().includes('application/json')) {
        const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
        
        // Validar que tenga la estructura esperada
        if (!parsedData.hasOwnProperty('success')) {
          logger.warn(`Respuesta sin campo 'success': ${req.method} ${req.originalUrl}`);
        }
      }
    } catch (validationError) {
      logger.debug('Error validando respuesta:', validationError);
    }
    
    return originalSend.call(this, data);
  };
  
  next();
};

// Middleware para timeout de requests
export const requestTimeout = (timeoutMs: number = 30000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        const error = new ApplicationError(
          'Request timeout - la operación tardó demasiado',
          408,
          'REQUEST_TIMEOUT'
        );
        next(error);
      }
    }, timeoutMs);

    // Limpiar timeout cuando la respuesta termine
    res.on('finish', () => {
      clearTimeout(timeout);
    });

    res.on('close', () => {
      clearTimeout(timeout);
    });

    next();
  };
};

// Middleware para logging de respuestas
export const responseLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { method, originalUrl } = req;
    const { statusCode } = res;
    
    logger.request(method, originalUrl, statusCode, duration);
  });
  
  next();
};

// Middleware para manejo de errores de base de datos específicos
export const databaseErrorHandler = (error: any): AppError => {
  // Errores específicos de SQL Server
  if (error.code) {
    switch (error.code) {
      case 'EREQUEST':
        if (error.number === 2) {
          return new DatabaseError('No se pudo conectar a la base de datos');
        }
        if (error.number === 2627) {
          return new ConflictError('Ya existe un registro con esos datos');
        }
        if (error.number === 515) {
          return new ValidationError('Faltan campos requeridos');
        }
        break;
        
      case 'ELOGIN':
        return new DatabaseError('Error de autenticación en la base de datos');
        
      case 'ETIMEOUT':
        return new DatabaseError('Timeout de conexión a la base de datos');
        
      case 'ECONNRESET':
        return new DatabaseError('Conexión a la base de datos perdida');
    }
  }
  
  // Error genérico de base de datos
  return new DatabaseError('Error en la operación de base de datos');
};

// Helper para crear respuestas de éxito estandarizadas
export const successResponse = (
  res: Response,
  data: any = null,
  message: string = 'Operación exitosa',
  statusCode: number = 200
): void => {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
};

// Helper para crear respuestas paginadas
export const paginatedResponse = (
  res: Response,
  data: any[],
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  },
  message: string = 'Datos obtenidos exitosamente'
): void => {
  res.status(200).json({
    success: true,
    message,
    data,
    pagination,
    timestamp: new Date().toISOString()
  });
};