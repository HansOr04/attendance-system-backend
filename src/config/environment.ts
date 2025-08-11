import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config();

interface DatabaseConfig {
  server: string;
  database: string;
  user: string;
  password: string;
  port: number;
  encrypt: boolean;
  trustServerCertificate: boolean;
}

interface AppConfig {
  port: number;
  nodeEnv: string;
  frontendUrl: string;
}

interface JWTConfig {
  secret: string;
  expiresIn: number; // CAMBIADO: ahora es number (segundos)
  expiresInString: string; // AGREGADO: para mostrar en respuestas
}

interface LogConfig {
  level: string;
}

interface BiometricConfig {
  syncInterval: number;
  defaultPort: number;
}

export interface Config {
  database: DatabaseConfig;
  app: AppConfig;
  jwt: JWTConfig;
  log: LogConfig;
  biometric: BiometricConfig;
}

// Función para validar variables de entorno requeridas
const validateEnvVar = (name: string, defaultValue?: string): string => {
  const value = process.env[name] || defaultValue;
  if (!value) {
    throw new Error(`Variable de entorno requerida no encontrada: ${name}`);
  }
  return value;
};

// Función para convertir tiempo string a segundos
const parseTimeToSeconds = (timeString: string): number => {
  const time = timeString.toLowerCase();
  
  if (time.endsWith('h')) {
    return parseInt(time.slice(0, -1)) * 3600; // horas a segundos
  } else if (time.endsWith('d')) {
    return parseInt(time.slice(0, -1)) * 86400; // días a segundos
  } else if (time.endsWith('m')) {
    return parseInt(time.slice(0, -1)) * 60; // minutos a segundos
  } else if (time.endsWith('s')) {
    return parseInt(time.slice(0, -1)); // segundos
  } else {
    // Si es solo número, asumir que son segundos
    const parsed = parseInt(time);
    return isNaN(parsed) ? 86400 : parsed; // default 24h
  }
};

// Configuración principal
export const config: Config = {
  database: {
    server: validateEnvVar('DB_SERVER', 'localhost'),
    database: validateEnvVar('DB_DATABASE', 'AsistenciaDB'),
    user: validateEnvVar('DB_USER'),
    password: validateEnvVar('DB_PASSWORD'),
    port: parseInt(validateEnvVar('DB_PORT', '1433')),
    encrypt: validateEnvVar('DB_ENCRYPT', 'true') === 'true',
    trustServerCertificate: validateEnvVar('DB_TRUST_SERVER_CERTIFICATE', 'true') === 'true',
  },
  app: {
    port: parseInt(validateEnvVar('PORT', '3001')),
    nodeEnv: validateEnvVar('NODE_ENV', 'development'),
    frontendUrl: validateEnvVar('FRONTEND_URL', 'http://localhost:3000'),
  },
  jwt: {
    secret: validateEnvVar('JWT_SECRET'),
    expiresIn: parseTimeToSeconds(validateEnvVar('JWT_EXPIRES_IN', '24h')), // CONVERTIDO A SEGUNDOS
    expiresInString: validateEnvVar('JWT_EXPIRES_IN', '24h'), // ORIGINAL PARA RESPUESTAS
  },
  log: {
    level: validateEnvVar('LOG_LEVEL', 'info'),
  },
  biometric: {
    syncInterval: parseInt(validateEnvVar('BIOMETRIC_SYNC_INTERVAL', '300000')),
    defaultPort: parseInt(validateEnvVar('DEFAULT_BIOMETRIC_PORT', '4370')),
  },
};

// Validar configuración en tiempo de ejecución
export const validateConfig = (): void => {
  const requiredEnvVars = [
    'DB_USER',
    'DB_PASSWORD',
    'JWT_SECRET'
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(`Variables de entorno faltantes: ${missingVars.join(', ')}`);
  }

  // Validar que el puerto sea válido
  if (isNaN(config.app.port) || config.app.port < 1 || config.app.port > 65535) {
    throw new Error('Puerto de aplicación inválido');
  }

  // Validar que el puerto de la base de datos sea válido
  if (isNaN(config.database.port) || config.database.port < 1 || config.database.port > 65535) {
    throw new Error('Puerto de base de datos inválido');
  }

  console.log('✅ Configuración validada exitosamente');
};

// Función para mostrar configuración (sin datos sensibles)
export const showConfig = (): void => {
  console.log('📋 Configuración de la aplicación:');
  console.log('  🚀 Puerto:', config.app.port);
  console.log('  🌍 Entorno:', config.app.nodeEnv);
  console.log('  🔗 Frontend URL:', config.app.frontendUrl);
  console.log('  🗄️  Base de datos:', `${config.database.server}:${config.database.port}/${config.database.database}`);
  console.log('  📝 Log level:', config.log.level);
  console.log('  🔐 JWT expira en:', config.jwt.expiresInString, `(${config.jwt.expiresIn} segundos)`);
};