import { Router } from 'express';
import { UsuarioController } from '../controllers/usuario.controller';
import { 
  authenticateToken, 
  requireAdmin, 
  requireAdminOrEncargado,
  requireSelfOrAdmin 
} from '../middleware/auth.middleware';
import { 
  validateBody, 
  validateParams, 
  validateQuery,
  commonSchemas 
} from '../middleware/validation.middleware';
import { usuarioSchemas, commonValidators } from '../utils/validators';
import { asyncHandler } from '../middleware/error.middleware';
import Joi from 'joi';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticateToken);

// Obtener todos los usuarios (con filtros y paginación)
router.get(
  '/',
  requireAdminOrEncargado, // Solo admin y encargado pueden ver lista de usuarios
  validateQuery(commonValidators.pagination),
  asyncHandler(UsuarioController.getAll)
);

// Obtener usuario por ID
router.get(
  '/:id',
  validateParams(commonSchemas.userId),
  requireSelfOrAdmin(), // Solo puede ver su propio perfil o admin puede ver cualquiera
  asyncHandler(UsuarioController.getById)
);

// Crear nuevo usuario (solo admin)
router.post(
  '/',
  requireAdmin,
  validateBody(usuarioSchemas.register),
  asyncHandler(UsuarioController.create)
);

// Actualizar usuario
router.put(
  '/:id',
  validateParams(commonSchemas.userId),
  requireSelfOrAdmin(), // Solo puede actualizar su propio perfil o admin puede actualizar cualquiera
  validateBody(usuarioSchemas.update),
  asyncHandler(UsuarioController.update)
);

// Eliminar usuario (solo admin)
router.delete(
  '/:id',
  requireAdmin,
  validateParams(commonSchemas.userId),
  asyncHandler(UsuarioController.delete)
);

// Obtener usuarios por rol (solo admin)
router.get(
  '/role/:rol',
  requireAdmin,
  asyncHandler(UsuarioController.getByRole)
);

// Obtener usuarios por sucursal
router.get(
  '/sucursal/:sucursalId',
  requireAdminOrEncargado, // Admin ve cualquier sucursal, encargado solo la suya
  validateParams(commonSchemas.userId), // Reutilizamos para sucursalId (también es UUID)
  asyncHandler(UsuarioController.getBySucursal)
);

// Activar/desactivar usuario (solo admin) - CORREGIDO
router.patch(
  '/:id/status',
  requireAdmin,
  validateParams(commonSchemas.userId),
  validateBody(Joi.object({
    estado: Joi.string()
      .valid('activo', 'inactivo')
      .required()
      .messages({
        'any.only': 'Estado debe ser: activo o inactivo',
        'any.required': 'Estado es requerido'
      })
  })),
  asyncHandler(UsuarioController.toggleStatus)
);

export default router;