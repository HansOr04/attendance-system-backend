import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config, validateConfig, showConfig } from './config/environment';
import { database } from './config/database';
import { logger } from './utils/logger';
import routes from './routes';
import { 
  errorHandler, 
  notFoundHandler, 
  requestTimeout,
  responseLogger,
  validateResponse 
} from './middleware/error.middleware';

class App {
  public app: express.Application;

  constructor() {
    this.app = express();
    this.validateEnvironment();
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private validateEnvironment(): void {
    try {
      validateConfig();
      if (config.app.nodeEnv === 'development') {
        showConfig();
      }
    } catch (error) {
      logger.error('Error en configuración:', error);
      process.exit(1);
    }
  }

  private initializeMiddlewares(): void {
    // Seguridad
    this.app.use(helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS
    this.app.use(cors({
      origin: config.app.frontendUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }));

    // Parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Logging
    if (config.app.nodeEnv === 'development') {
      this.app.use(morgan('dev'));
    } else {
      this.app.use(morgan('combined'));
    }

    // Middleware personalizado
    this.app.use(requestTimeout(30000)); // 30 segundos timeout
    this.app.use(responseLogger);
    this.app.use(validateResponse);

    logger.info('Middlewares inicializados correctamente');
  }

  private initializeRoutes(): void {
    // Rutas principales
    this.app.use('/api', routes);

    // Ruta raíz
    this.app.get('/', (req, res) => {
      res.status(200).json({
        success: true,
        message: 'Sistema de Registro de Asistencia - API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        documentation: '/api/info',
        health: '/api/health'
      });
    });

    logger.info('Rutas inicializadas correctamente');
  }

  private initializeErrorHandling(): void {
    // Manejar rutas no encontradas
    this.app.use(notFoundHandler);

    // Manejador global de errores
    this.app.use(errorHandler);

    logger.info('Manejo de errores inicializado correctamente');
  }

  public async connectDatabase(): Promise<void> {
    try {
      await database.connect();
      logger.info('Conexión a base de datos establecida');
      
      // Probar conexión
      const isConnected = await database.testConnection();
      if (!isConnected) {
        throw new Error('Fallo en test de conexión de base de datos');
      }
      
      logger.info('Base de datos funcionando correctamente');
    } catch (error) {
      logger.error('Error conectando a base de datos:', error);
      throw error;
    }
  }

  public async disconnectDatabase(): Promise<void> {
    try {
      await database.disconnect();
      logger.info('Conexión a base de datos cerrada');
    } catch (error) {
      logger.error('Error cerrando conexión de base de datos:', error);
    }
  }

  public listen(): void {
    const server = this.app.listen(config.app.port, () => {
      logger.info(`🚀 Servidor ejecutándose en puerto ${config.app.port}`);
      logger.info(`🌍 Entorno: ${config.app.nodeEnv}`);
      logger.info(`📋 Documentación: http://localhost:${config.app.port}/api/info`);
      logger.info(`💊 Health Check: http://localhost:${config.app.port}/api/health`);
    });

    // Manejar cierre graceful
    process.on('SIGTERM', () => {
      logger.info('SIGTERM recibido, cerrando servidor...');
      server.close(async () => {
        logger.info('Servidor HTTP cerrado');
        await this.disconnectDatabase();
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT recibido, cerrando servidor...');
      server.close(async () => {
        logger.info('Servidor HTTP cerrado');
        await this.disconnectDatabase();
        process.exit(0);
      });
    });

    // Manejar errores no capturados
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
      server.close(async () => {
        await this.disconnectDatabase();
        process.exit(1);
      });
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      server.close(async () => {
        await this.disconnectDatabase();
        process.exit(1);
      });
    });
  }
}

// Función principal para iniciar la aplicación
async function startServer(): Promise<void> {
  try {
    const app = new App();
    
    // Conectar a base de datos antes de iniciar servidor
    await app.connectDatabase();
    
    // Iniciar servidor
    app.listen();
    
  } catch (error) {
    logger.error('Error iniciando servidor:', error);
    process.exit(1);
  }
}

// Solo ejecutar si este archivo es el principal
if (require.main === module) {
  startServer().catch((error) => {
    logger.error('Error fatal:', error);
    process.exit(1);
  });
}

export default App;