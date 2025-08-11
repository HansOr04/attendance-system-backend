import { Router } from 'express';
import authRoutes from './auth.routes';
import usuarioRoutes from './usuario.routes';

const router = Router();

// Rutas de autenticación
router.use('/auth', authRoutes);

// Rutas de usuarios
router.use('/usuarios', usuarioRoutes);

// Ruta de salud del sistema
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API funcionando correctamente',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Ruta de información de la API
router.get('/info', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Sistema de Registro de Asistencia - API',
    version: '1.0.0',
    phase: 'Fase 1 - Autenticación y Usuarios',
    features: [
      'Autenticación JWT',
      'Gestión de usuarios',
      'Roles y permisos',
      'Validaciones de entrada',
      'Logging y manejo de errores'
    ],
    endpoints: {
      auth: '/api/auth',
      usuarios: '/api/usuarios',
      health: '/api/health',
      info: '/api/info'
    }
  });
});

export default router;