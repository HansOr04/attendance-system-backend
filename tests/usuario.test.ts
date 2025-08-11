import request from 'supertest';
import App from '../src/app';
import { database } from '../src/config/database';

const app = new App().app;

describe('Usuario Endpoints', () => {
  let adminToken: string;
  let encargadoToken: string;
  let empleadoToken: string;
  let testUserId: string;

  beforeAll(async () => {
    await database.connect();

    // Login como admin
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@empresa.com',
        password: 'Admin123!'
      });
    adminToken = adminLogin.body.data.token;

    // Login como encargado
    const encargadoLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'encargado@empresa.com',
        password: 'Encargado123!'
      });
    encargadoToken = encargadoLogin.body.data.token;

    // Login como empleado
    const empleadoLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'empleado@empresa.com',
        password: 'Empleado123!'
      });
    empleadoToken = empleadoLogin.body.data.token;
  });

  afterAll(async () => {
    await database.disconnect();
  });

  describe('GET /api/usuarios', () => {
    it('should get users list as admin', async () => {
      const response = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body).toHaveProperty('pagination');
    });

    it('should get users list as encargado', async () => {
      const response = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${encargadoToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });

    it('should not get users list as empleado', async () => {
      const response = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${empleadoToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INSUFFICIENT_PERMISSIONS');
    });

    it('should not get users without authentication', async () => {
      const response = await request(app)
        .get('/api/usuarios')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'TOKEN_REQUIRED');
    });

    it('should filter users by search term', async () => {
      const response = await request(app)
        .get('/api/usuarios?search=admin')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.length).toBeGreaterThan(0);
      // CORREGIDO: Cambiar 'email' por 'Email'
      expect(response.body.data[0].Email).toContain('admin');
    });

    it('should paginate users correctly', async () => {
      const response = await request(app)
        .get('/api/usuarios?page=1&limit=2')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.pagination).toHaveProperty('page', 1);
      expect(response.body.pagination).toHaveProperty('limit', 2);
      expect(response.body.data.length).toBeLessThanOrEqual(2);
    });
  });

  describe('POST /api/usuarios', () => {
    it('should create user as admin', async () => {
      const userData = {
        email: 'newuser@example.com',
        password: 'NewUser123!',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(userData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'email' por 'Email' y 'rol' por 'Rol'
      expect(response.body.data).toHaveProperty('Email', userData.email);
      expect(response.body.data).toHaveProperty('Rol', userData.rol);
      expect(response.body.data).not.toHaveProperty('passwordHash');
      expect(response.body.data).not.toHaveProperty('PasswordHash');

      // Guardar ID para pruebas posteriores
      // CORREGIDO: Cambiar 'id' por 'Id'
      testUserId = response.body.data.Id;
    });

    it('should not create user as non-admin', async () => {
      const userData = {
        email: 'unauthorized@example.com',
        password: 'Test123!',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${encargadoToken}`)
        .send(userData)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INSUFFICIENT_PERMISSIONS');
    });

    it('should not create user with existing email', async () => {
      const userData = {
        email: 'admin@empresa.com',
        password: 'Test123!',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(userData)
        .expect(409);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'EMAIL_ALREADY_EXISTS');
    });

    it('should not create user with weak password', async () => {
      const userData = {
        email: 'weakpass@example.com',
        password: '123',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/usuarios')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(userData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'WEAK_PASSWORD');
    });
  });

  describe('GET /api/usuarios/:id', () => {
    it('should get user by ID as admin', async () => {
      const response = await request(app)
        .get(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'id' por 'Id'
      expect(response.body.data).toHaveProperty('Id', testUserId);
      expect(response.body.data).not.toHaveProperty('passwordHash');
      expect(response.body.data).not.toHaveProperty('PasswordHash');
    });

    it('should get own profile as employee', async () => {
      // Primero obtener el ID del empleado logueado
      const profileResponse = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${empleadoToken}`);

      // CORREGIDO: Cambiar 'id' por 'Id'
      const empleadoId = profileResponse.body.data.Id;

      const response = await request(app)
        .get(`/api/usuarios/${empleadoId}`)
        .set('Authorization', `Bearer ${empleadoToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'id' por 'Id'
      expect(response.body.data).toHaveProperty('Id', empleadoId);
    });

    it('should not get other user profile as employee', async () => {
      const response = await request(app)
        .get(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${empleadoToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INSUFFICIENT_PERMISSIONS');
    });

    it('should return 404 for non-existent user', async () => {
      const fakeId = '12345678-1234-1234-1234-123456789012';
      
      const response = await request(app)
        .get(`/api/usuarios/${fakeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'USER_NOT_FOUND');
    });
  });

  describe('PUT /api/usuarios/:id', () => {
    it('should update user as admin', async () => {
      const updateData = {
        email: 'updated@example.com',
        rol: 'encargado'
      };

      const response = await request(app)
        .put(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'email' por 'Email' y 'rol' por 'Rol'
      expect(response.body.data).toHaveProperty('Email', updateData.email);
      expect(response.body.data).toHaveProperty('Rol', updateData.rol);
    });

    it('should update own profile as employee (limited fields)', async () => {
      // Obtener ID del empleado
      const profileResponse = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${empleadoToken}`);

      // CORREGIDO: Cambiar 'id' por 'Id'
      const empleadoId = profileResponse.body.data.Id;

      const updateData = {
        email: 'empleado.updated@empresa.com'
        // Empleados no pueden cambiar rol o sucursal
      };

      const response = await request(app)
        .put(`/api/usuarios/${empleadoId}`)
        .set('Authorization', `Bearer ${empleadoToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'email' por 'Email'
      expect(response.body.data).toHaveProperty('Email', updateData.email);
    });

    it('should not update other user as employee', async () => {
      const updateData = {
        email: 'hacker@example.com'
      };

      const response = await request(app)
        .put(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${empleadoToken}`)
        .send(updateData)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should not update with existing email', async () => {
      const updateData = {
        email: 'admin@empresa.com' // Email que ya existe
      };

      const response = await request(app)
        .put(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(409);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'EMAIL_ALREADY_EXISTS');
    });
  });

  describe('PATCH /api/usuarios/:id/status', () => {
    it('should activate/deactivate user as admin', async () => {
      const response = await request(app)
        .patch(`/api/usuarios/${testUserId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'inactivo' })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      // CORREGIDO: Cambiar 'estado' por 'Estado'
      expect(response.body.data).toHaveProperty('Estado', 'inactivo');
    });

    it('should not change status as non-admin', async () => {
      const response = await request(app)
        .patch(`/api/usuarios/${testUserId}/status`)
        .set('Authorization', `Bearer ${encargadoToken}`)
        .send({ estado: 'activo' })
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
    });
  });

  describe('DELETE /api/usuarios/:id', () => {
    it('should delete user as admin', async () => {
      const response = await request(app)
        .delete(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Usuario eliminado exitosamente');
    });

    it('should not delete user as non-admin', async () => {
      const response = await request(app)
        .delete(`/api/usuarios/${testUserId}`)
        .set('Authorization', `Bearer ${encargadoToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should not delete non-existent user', async () => {
      const fakeId = '12345678-1234-1234-1234-123456789012';
      
      const response = await request(app)
        .delete(`/api/usuarios/${fakeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'USER_NOT_FOUND');
    });
  });
});