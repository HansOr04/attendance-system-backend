import sql from 'mssql';
import { config } from './environment';
import { logger } from '../utils/logger';

class DatabaseConnection {
  private pool: sql.ConnectionPool | null = null;
  private static instance: DatabaseConnection;

  private constructor() {}

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public async connect(): Promise<sql.ConnectionPool> {
    if (this.pool && this.pool.connected) {
      return this.pool;
    }

    try {
      const dbConfig: sql.config = {
        server: config.database.server,
        database: config.database.database,
        user: config.database.user,
        password: config.database.password,
        port: config.database.port,
        options: {
          encrypt: config.database.encrypt,
          trustServerCertificate: config.database.trustServerCertificate,
          enableArithAbort: true,
          requestTimeout: 30000,
          connectTimeout: 30000, // CORREGIDO: era connectionTimeout
        },
        pool: {
          max: 10,
          min: 0,
          idleTimeoutMillis: 30000,
        },
      };

      this.pool = await sql.connect(dbConfig);
      
      logger.info('Conexión a SQL Server establecida exitosamente');
      
      // Configurar handlers para eventos de la conexión
      this.pool.on('error', (err) => {
        logger.error('Error en la conexión de base de datos:', err);
      });

      return this.pool;
    } catch (error) {
      logger.error('Error al conectar con SQL Server:', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.close();
      this.pool = null;
      logger.info('Conexión a SQL Server cerrada');
    }
  }

  public getPool(): sql.ConnectionPool {
    if (!this.pool || !this.pool.connected) {
      throw new Error('Base de datos no conectada. Llama a connect() primero.');
    }
    return this.pool;
  }

  public async executeQuery<T = any>(query: string, params?: any[]): Promise<T[]> {
    try {
      const pool = this.getPool();
      const request = pool.request();

      // Agregar parámetros si existen
      if (params) {
        params.forEach((param, index) => {
          request.input(`param${index}`, param);
        });
      }

      const result = await request.query(query);
      return result.recordset;
    } catch (error) {
      logger.error('Error ejecutando query:', error);
      throw error;
    }
  }

  public async executeStoredProcedure<T = any>(
    procedureName: string, 
    params?: Record<string, any>
  ): Promise<T[]> {
    try {
      const pool = this.getPool();
      const request = pool.request();

      // Agregar parámetros si existen
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          request.input(key, value);
        });
      }

      const result = await request.execute(procedureName);
      return result.recordset;
    } catch (error) {
      logger.error('Error ejecutando stored procedure:', error);
      throw error;
    }
  }

  public async testConnection(): Promise<boolean> {
    try {
      await this.executeQuery('SELECT 1 as test');
      return true;
    } catch (error) {
      logger.error('Test de conexión falló:', error);
      return false;
    }
  }
}

// Exportar instancia singleton
export const database = DatabaseConnection.getInstance();

// Función helper para obtener la conexión
export const getDatabase = () => database;

// Exportar tipos SQL para uso en otros archivos
export { sql };