import Joi from 'joi';

// Esquemas de validación para usuarios
export const usuarioSchemas = {
  // Validación para registro de usuario
  register: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required()
      .messages({
        'string.email': 'Debe ser un email válido',
        'any.required': 'Email es requerido'
      }),
    password: Joi.string()
      .min(6)
      .max(50)
      .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)'))
      .required()
      .messages({
        'string.min': 'La contraseña debe tener al menos 6 caracteres',
        'string.max': 'La contraseña no puede tener más de 50 caracteres',
        'string.pattern.base': 'La contraseña debe contener al menos una mayúscula, una minúscula y un número',
        'any.required': 'Contraseña es requerida'
      }),
    confirmPassword: Joi.string()
      .valid(Joi.ref('password'))
      .required()
      .messages({
        'any.only': 'Las contraseñas deben coincidir',
        'any.required': 'Confirmación de contraseña es requerida'
      }),
    rol: Joi.string()
      .valid('admin', 'encargado', 'empleado')
      .default('empleado')
      .messages({
        'any.only': 'Rol debe ser: admin, encargado o empleado'
      })
  }),

  // Validación para login
  login: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required()
      .messages({
        'string.email': 'Debe ser un email válido',
        'any.required': 'Email es requerido'
      }),
    password: Joi.string()
      .required()
      .messages({
        'any.required': 'Contraseña es requerida'
      })
  }),

  // Validación para actualizar usuario
  update: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .optional()
      .messages({
        'string.email': 'Debe ser un email válido'
      }),
    rol: Joi.string()
      .valid('admin', 'encargado', 'empleado')
      .optional()
      .messages({
        'any.only': 'Rol debe ser: admin, encargado o empleado'
      }),
    estado: Joi.string()
      .valid('activo', 'inactivo')
      .optional()
      .messages({
        'any.only': 'Estado debe ser: activo o inactivo'
      }),
    sucursalId: Joi.string()
      .guid({ version: 'uuidv4' })
      .optional()
      .allow(null)
      .messages({
        'string.guid': 'SucursalId debe ser un UUID válido'
      })
  }),

  // Validación para cambiar contraseña
  changePassword: Joi.object({
    currentPassword: Joi.string()
      .required()
      .messages({
        'any.required': 'Contraseña actual es requerida'
      }),
    newPassword: Joi.string()
      .min(6)
      .max(50)
      .pattern(new RegExp('^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)'))
      .required()
      .messages({
        'string.min': 'La nueva contraseña debe tener al menos 6 caracteres',
        'string.max': 'La nueva contraseña no puede tener más de 50 caracteres',
        'string.pattern.base': 'La nueva contraseña debe contener al menos una mayúscula, una minúscula y un número',
        'any.required': 'Nueva contraseña es requerida'
      }),
    confirmNewPassword: Joi.string()
      .valid(Joi.ref('newPassword'))
      .required()
      .messages({
        'any.only': 'Las nuevas contraseñas deben coincidir',
        'any.required': 'Confirmación de nueva contraseña es requerida'
      })
  })
};

// Validaciones comunes
export const commonValidators = {
  // Validar UUID
  uuid: Joi.string()
    .guid({ version: 'uuidv4' })
    .required()
    .messages({
      'string.guid': 'Debe ser un UUID válido',
      'any.required': 'ID es requerido'
    }),

  // Validar paginación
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
      })
  }),

  // Validar fechas
  dateRange: Joi.object({
    fechaInicio: Joi.date()
      .iso()
      .required()
      .messages({
        'date.format': 'Fecha de inicio debe estar en formato ISO',
        'any.required': 'Fecha de inicio es requerida'
      }),
    fechaFin: Joi.date()
      .iso()
      .min(Joi.ref('fechaInicio'))
      .required()
      .messages({
        'date.format': 'Fecha de fin debe estar en formato ISO',
        'date.min': 'Fecha de fin debe ser posterior a la fecha de inicio',
        'any.required': 'Fecha de fin es requerida'
      })
  })
};

// Función helper para validar datos
export const validateData = <T>(schema: Joi.ObjectSchema<T>, data: any): { error?: string; value?: T } => {
  const { error, value } = schema.validate(data, {
    abortEarly: false, // Retornar todos los errores
    stripUnknown: true, // Remover campos no definidos en el schema
    convert: true // Convertir tipos automáticamente
  });

  if (error) {
    const errorMessage = error.details
      .map(detail => detail.message)
      .join(', ');
    return { error: errorMessage };
  }

  return { value };
};

// Función para validar parámetros de ruta - CORREGIDO
export const validateParams = (schema: Joi.ObjectSchema, params: any) => {
  return validateData(schema, params);
};

// Función para validar query parameters - CORREGIDO
export const validateQuery = (schema: Joi.ObjectSchema, query: any) => {
  return validateData(schema, query);
};

// Función para validar cuerpo de request - CORREGIDO
export const validateBody = (schema: Joi.ObjectSchema, body: any) => {
  return validateData(schema, body);
};

// Validadores específicos para campos comunes
export const fieldValidators = {
  email: (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  password: (password: string): { valid: boolean; message?: string } => {
    if (password.length < 6) {
      return { valid: false, message: 'La contraseña debe tener al menos 6 caracteres' };
    }
    if (password.length > 50) {
      return { valid: false, message: 'La contraseña no puede tener más de 50 caracteres' };
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return { valid: false, message: 'La contraseña debe contener al menos una mayúscula, una minúscula y un número' };
    }
    return { valid: true };
  },

  uuid: (id: string): boolean => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  }
};