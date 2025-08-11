import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { logger } from '../utils/logger';

// Tipos para validación
export type ValidationType = 'body' | 'params' | 'query';

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

export interface ValidationOptions {
  abortEarly?: boolean;
  stripUnknown?: boolean;
  convert?: boolean;
}

// Middleware principal de validación
export const validate = (
  schema: Joi.ObjectSchema,
  type: ValidationType = 'body',
  options: ValidationOptions = {}
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const defaultOptions: ValidationOptions = {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
        ...options
      };

      // Obtener datos a validar según el tipo
      let dataToValidate: any;
      switch (type) {
        case 'body':
          dataToValidate = req.body;
          break;
        case 'params':
          dataToValidate = req.params;
          break;
        case 'query':
          dataToValidate = req.query;
          break;
        default:
          throw new Error(`Tipo de validación no soportado: ${type}`);
      }

      // Validar datos
      const { error, value } = schema.validate(dataToValidate, defaultOptions);

      if (error) {
        const validationErrors: ValidationError[] = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        }));

        logger.debug(`Errores de validación en ${type}:`, validationErrors);

        res.status(400).json({
          success: false,
          message: 'Errores de validación',
          code: 'VALIDATION_ERROR',
          errors: validationErrors
        });
        return;
      }

      // Actualizar request con datos validados y sanitizados
      switch (type) {
        case 'body':
          req.body = value;
          break;
        case 'params':
          req.params = value;
          break;
        case 'query':
          req.query = value;
          break;
      }

      next();
    } catch (error) {
      logger.errorWithStack('Error en middleware de validación', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno de validación',
        code: 'VALIDATION_INTERNAL_ERROR'
      });
    }
  };
};

// Middleware específico para validar body
export const validateBody = (schema: Joi.ObjectSchema, options?: ValidationOptions) => {
  return validate(schema, 'body', options);
};

// Middleware específico para validar params
export const validateParams = (schema: Joi.ObjectSchema, options?: ValidationOptions) => {
  return validate(schema, 'params', options);
};

// Middleware específico para validar query
export const validateQuery = (schema: Joi.ObjectSchema, options?: ValidationOptions) => {
  return validate(schema, 'query', options);
};

// Schemas comunes reutilizables
export const commonSchemas = {
  // ID de usuario (UUID)
  userId: Joi.object({
    id: Joi.string()
      .guid({ version: 'uuidv4' })
      .required()
      .messages({
        'string.guid': 'ID debe ser un UUID válido',
        'any.required': 'ID es requerido'
      })
  }),

  // Paginación
  pagination: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(1)
      .messages({
        'number.integer': 'Página debe ser un número entero',
        'number.min': 'Página debe ser mayor a 0'
      }),
    limit: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .default(10)
      .messages({
        'number.integer': 'Límite debe ser un número entero',
        'number.min': 'Límite debe ser mayor a 0',
        'number.max': 'Límite no puede ser mayor a 100'
      }),
    search: Joi.string()
      .max(100)
      .optional()
      .messages({
        'string.max': 'Búsqueda no puede tener más de 100 caracteres'
      })
  }),

  // Filtros de fecha
  dateRange: Joi.object({
    fechaInicio: Joi.date()
      .iso()
      .optional()
      .messages({
        'date.format': 'Fecha de inicio debe estar en formato ISO'
      }),
    fechaFin: Joi.date()
      .iso()
      .min(Joi.ref('fechaInicio'))
      .optional()
      .messages({
        'date.format': 'Fecha de fin debe estar en formato ISO',
        'date.min': 'Fecha de fin debe ser posterior a la fecha de inicio'
      })
  })
};

// Middleware para sanitizar entrada
export const sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Función recursiva para limpiar strings
    const sanitizeObject = (obj: any): any => {
      if (typeof obj === 'string') {
        return obj
          .trim()
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#x27;')
          .replace(/\//g, '&#x2F;');
      }
      
      if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
      }
      
      if (obj && typeof obj === 'object') {
        const sanitized: any = {};
        for (const key in obj) {
          sanitized[key] = sanitizeObject(obj[key]);
        }
        return sanitized;
      }
      
      return obj;
    };

    // Sanitizar body, query y params
    if (req.body) {
      req.body = sanitizeObject(req.body);
    }
    
    if (req.query) {
      req.query = sanitizeObject(req.query);
    }
    
    if (req.params) {
      req.params = sanitizeObject(req.params);
    }

    next();
  } catch (error) {
    logger.errorWithStack('Error en sanitización de entrada', error as Error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor',
      code: 'SANITIZATION_ERROR'
    });
  }
};

// Middleware para validar Content-Type
export const validateContentType = (allowedTypes: string[] = ['application/json']) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      // Solo validar en métodos que envían body
      if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
        next();
        return;
      }

      const contentType = req.headers['content-type'];
      
      if (!contentType) {
        res.status(400).json({
          success: false,
          message: 'Content-Type header requerido',
          code: 'CONTENT_TYPE_REQUIRED',
          allowedTypes
        });
        return;
      }

      const isValidType = allowedTypes.some(type => 
        contentType.toLowerCase().includes(type.toLowerCase())
      );

      if (!isValidType) {
        res.status(415).json({
          success: false,
          message: 'Content-Type no soportado',
          code: 'UNSUPPORTED_CONTENT_TYPE',
          receivedType: contentType,
          allowedTypes
        });
        return;
      }

      next();
    } catch (error) {
      logger.errorWithStack('Error en validación de Content-Type', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'CONTENT_TYPE_VALIDATION_ERROR'
      });
    }
  };
};

// Middleware para validar tamaño del body
export const validateBodySize = (maxSizeBytes: number = 1024 * 1024) => { // 1MB por defecto
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const contentLength = req.headers['content-length'];
      
      if (contentLength && parseInt(contentLength) > maxSizeBytes) {
        res.status(413).json({
          success: false,
          message: 'Payload demasiado grande',
          code: 'PAYLOAD_TOO_LARGE',
          maxSize: maxSizeBytes,
          receivedSize: parseInt(contentLength)
        });
        return;
      }

      next();
    } catch (error) {
      logger.errorWithStack('Error en validación de tamaño de body', error as Error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        code: 'BODY_SIZE_VALIDATION_ERROR'
      });
    }
  };
};

// Middleware combinado para validaciones comunes
export const commonValidation = [
  validateContentType(['application/json']),
  validateBodySize(1024 * 1024), // 1MB
  sanitizeInput
];

// Helper para crear validación completa
export const createValidation = (schemas: {
  body?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
}) => {
  const middlewares: any[] = [...commonValidation];

  if (schemas.params) {
    middlewares.push(validateParams(schemas.params));
  }

  if (schemas.query) {
    middlewares.push(validateQuery(schemas.query));
  }

  if (schemas.body) {
    middlewares.push(validateBody(schemas.body));
  }

  return middlewares;
};