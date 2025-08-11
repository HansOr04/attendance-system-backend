import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateBody, validateQuery } from '../middleware/validation.middleware';
import { authenticateToken, optionalAuth } from '../middleware/auth.middleware';
import { usuarioSchemas } from '../utils/validators';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();

// Rutas públicas (sin autenticación)
router.post(
  '/login',
  validateBody(usuarioSchemas.login),
  asyncHandler(AuthController.login)
);

router.post(
  '/register',
  validateBody(usuarioSchemas.register),
  asyncHandler(AuthController.register)
);

// Validar fortaleza de contraseña (público)
router.post(
  '/validate-password',
  asyncHandler(AuthController.validatePassword)
);

// Refrescar token (requiere token válido pero no necesariamente activo)
router.post(
  '/refresh',
  asyncHandler(AuthController.refreshToken)
);

// Rutas protegidas (requieren autenticación)
router.get(
  '/profile',
  authenticateToken,
  asyncHandler(AuthController.getProfile)
);

router.post(
  '/change-password',
  authenticateToken,
  validateBody(usuarioSchemas.changePassword),
  asyncHandler(AuthController.changePassword)
);

router.post(
  '/logout',
  authenticateToken,
  asyncHandler(AuthController.logout)
);

// Verificar si token es válido
router.get(
  '/verify',
  authenticateToken,
  asyncHandler(AuthController.verifyToken)
);

// Obtener información completa de la sesión
router.get(
  '/session',
  authenticateToken,
  asyncHandler(AuthController.getSession)
);

export default router;