# Sistema de Registro de Asistencia - Backend

## Descripción
API backend para sistema de registro de asistencia con integración biométrica FACEID 360.

## Tecnologías
- Node.js + Express + TypeScript
- SQL Server 2019/2022
- JWT para autenticación
- Jest para testing

## Instalación

```bash
# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales

# Ejecutar migraciones
npm run migrate

# Iniciar en desarrollo
npm run dev
```

## Scripts Disponibles

- `npm run dev` - Modo desarrollo con hot reload
- `npm run build` - Compilar TypeScript
- `npm start` - Ejecutar en producción
- `npm test` - Ejecutar tests
- `npm run migrate` - Ejecutar migraciones de BD
- `npm run seed` - Insertar datos de prueba

## Estructura del Proyecto

```
src/
├── config/         # Configuración de BD y entorno
├── controllers/    # Controladores de rutas
├── models/         # Modelos de datos
├── routes/         # Definición de rutas
├── services/       # Lógica de negocio
├── middleware/     # Middleware personalizado
├── utils/          # Utilidades y helpers
└── database/       # Migraciones y seeds
```

## Variables de Entorno

Ver `.env.example` para la configuración completa.

## Fase 1 - Autenticación y Usuarios

✅ Configuración base del proyecto
✅ Conexión a SQL Server
✅ Sistema de autenticación JWT
✅ CRUD de usuarios
✅ Middleware de autorización
✅ Validaciones de entrada
✅ Logging y manejo de errores

## Próximas Fases

- Fase 2: Empleados y Organización
- Fase 3: Asistencias Manuales
- Fase 4: Alimentación y Transporte
- Fase 5: Cálculo de Horas Extras
- Fase 6: Vacaciones y Permisos
- Fase 7: Reportes Mensuales
- Fase 8: Integración Biométrica FACEID 360
