import { promises as fs } from 'fs';
import path from 'path';
import { database } from '../src/config/database';
import { logger } from '../src/utils/logger';

class MigrationRunner {
  private migrationsPath: string;

  constructor() {
    this.migrationsPath = path.join(__dirname, '../src/database/migrations');
  }

  async runMigrations(): Promise<void> {
    try {
      logger.info('🔄 Iniciando migraciones de base de datos...');

      // Conectar a base de datos
      await database.connect();

      // Obtener archivos de migración
      const migrationFiles = await this.getMigrationFiles();

      if (migrationFiles.length === 0) {
        logger.info('No se encontraron migraciones para ejecutar');
        return;
      }

      // Ejecutar migraciones en orden
      for (const file of migrationFiles) {
        await this.runMigration(file);
      }

      logger.info('✅ Migraciones completadas exitosamente');

    } catch (error) {
      logger.error('❌ Error ejecutando migraciones:', error);
      throw error;
    } finally {
      await database.disconnect();
    }
  }

  private async getMigrationFiles(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.migrationsPath);
      return files
        .filter(file => file.endsWith('.sql'))
        .sort(); // Ejecutar en orden alfabético
    } catch (error) {
      logger.error('Error leyendo directorio de migraciones:', error);
      throw error;
    }
  }

  private async runMigration(filename: string): Promise<void> {
    try {
      logger.info(`📄 Ejecutando migración: ${filename}`);

      const filePath = path.join(this.migrationsPath, filename);
      const sqlContent = await fs.readFile(filePath, 'utf-8');

      // Dividir en declaraciones SQL individuales
      const statements = sqlContent
        .split('GO')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0);

      const pool = database.getPool();

      for (const statement of statements) {
        if (statement.trim()) {
          await pool.request().query(statement);
        }
      }

      logger.info(`✅ Migración completada: ${filename}`);

    } catch (error) {
      logger.error(`❌ Error en migración ${filename}:`, error);
      throw error;
    }
  }
}

// Función principal
async function runMigrations(): Promise<void> {
  const runner = new MigrationRunner();
  await runner.runMigrations();
}

// Ejecutar si es llamado directamente
if (require.main === module) {
  runMigrations()
    .then(() => {
      logger.info('🎉 Proceso de migración finalizado');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('💥 Error en proceso de migración:', error);
      process.exit(1);
    });
}

export { runMigrations };