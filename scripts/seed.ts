import { database } from '../src/config/database';
import { AuthService } from '../src/services/auth.service';
import { logger } from '../src/utils/logger';

interface SeedUser {
  email: string;
  password: string;
  rol: 'admin' | 'encargado' | 'empleado';
}

class SeederRunner {
  async runSeeds(): Promise<void> {
    try {
      logger.info('🌱 Iniciando seed de datos...');

      // Conectar a base de datos
      await database.connect();

      // Ejecutar seeds
      await this.seedUsers();

      logger.info('✅ Seeds completados exitosamente');

    } catch (error) {
      logger.error('❌ Error ejecutando seeds:', error);
      throw error;
    } finally {
      await database.disconnect();
    }
  }

  private async seedUsers(): Promise<void> {
    logger.info('👥 Creando usuarios por defecto...');

    const defaultUsers: SeedUser[] = [
      {
        email: 'admin@empresa.com',
        password: 'Admin123!',
        rol: 'admin'
      },
      {
        email: 'encargado@empresa.com',
        password: 'Encargado123!',
        rol: 'encargado'
      },
      {
        email: 'empleado@empresa.com',
        password: 'Empleado123!',
        rol: 'empleado'
      }
    ];

    for (const userData of defaultUsers) {
      try {
        // Verificar si el usuario ya existe
        const pool = database.getPool();
        const request = pool.request();
        
        const checkQuery = 'SELECT Id FROM Usuarios WHERE Email = @email';
        request.input('email', userData.email);
        const result = await request.query(checkQuery);

        if (result.recordset.length > 0) {
          logger.info(`👤 Usuario ya existe: ${userData.email}`);
          continue;
        }

        // Crear usuario usando el servicio de autenticación
        await AuthService.register({
          email: userData.email,
          password: userData.password,
          rol: userData.rol
        });

        logger.info(`✅ Usuario creado: ${userData.email} (${userData.rol})`);

      } catch (error) {
        logger.error(`❌ Error creando usuario ${userData.email}:`, error);
        // Continuar con el siguiente usuario
      }
    }
  }

  async createTestData(): Promise<void> {
    logger.info('🧪 Creando datos de prueba adicionales...');

    try {
      // Aquí se pueden agregar más datos de prueba según las necesidades
      // Por ejemplo: áreas, sucursales, empleados adicionales, etc.
      
      // Por ahora solo mostramos el mensaje
      logger.info('📝 Para futuras fases se agregarán más datos de prueba');
      
    } catch (error) {
      logger.error('❌ Error creando datos de prueba:', error);
      throw error;
    }
  }

  async showSeedSummary(): Promise<void> {
    try {
      const pool = database.getPool();
      
      // Contar usuarios por rol
      const userCountQuery = `
        SELECT 
          Rol,
          COUNT(*) as Total
        FROM Usuarios 
        WHERE Estado = 'activo'
        GROUP BY Rol
      `;
      
      const result = await pool.request().query(userCountQuery);
      
      logger.info('📊 Resumen de datos creados:');
      logger.info('👥 Usuarios por rol:');
      
      result.recordset.forEach(row => {
        logger.info(`   - ${row.Rol}: ${row.Total}`);
      });

      // Mostrar usuarios creados
      const usersQuery = `
        SELECT Email, Rol, FechaCreacion 
        FROM Usuarios 
        WHERE Estado = 'activo'
        ORDER BY FechaCreacion DESC
      `;
      
      const usersResult = await pool.request().query(usersQuery);
      
      logger.info('📋 Usuarios disponibles:');
      usersResult.recordset.forEach(user => {
        logger.info(`   - ${user.Email} (${user.Rol})`);
      });

      logger.info('🔑 Contraseñas por defecto:');
      logger.info('   - Admin: Admin123!');
      logger.info('   - Encargado: Encargado123!');
      logger.info('   - Empleado: Empleado123!');

    } catch (error) {
      logger.error('Error mostrando resumen:', error);
    }
  }
}

// Función principal
async function runSeeds(): Promise<void> {
  const seeder = new SeederRunner();
  await seeder.runSeeds();
  await seeder.showSeedSummary();
}

// Función para crear datos de prueba adicionales
async function createTestData(): Promise<void> {
  const seeder = new SeederRunner();
  await database.connect();
  await seeder.createTestData();
  await database.disconnect();
}

// Ejecutar si es llamado directamente
if (require.main === module) {
  const action = process.argv[2];
  
  if (action === 'test') {
    createTestData()
      .then(() => {
        logger.info('🎉 Datos de prueba creados');
        process.exit(0);
      })
      .catch((error) => {
        logger.error('💥 Error creando datos de prueba:', error);
        process.exit(1);
      });
  } else {
    runSeeds()
      .then(() => {
        logger.info('🎉 Proceso de seeding finalizado');
        process.exit(0);
      })
      .catch((error) => {
        logger.error('💥 Error en proceso de seeding:', error);
        process.exit(1);
      });
  }
}

export { runSeeds, createTestData };