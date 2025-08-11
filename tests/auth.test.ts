import request from 'supertest';
import App from '../src/app';
import { database } from '../src/config/database';

const app = new App().app;

describe('Auth Endpoints', () => {
  beforeAll(async () => {
    await database.connect();
  });

  afterAll(async () => {
    await database.disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'Test123!',
        confirmPassword: 'Test123!',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('token');
      // CORREGIDO: Ahora devuelve 'email' (minúscula)
      expect(response.body.data.user).toHaveProperty('email', userData.email);
      expect(response.body.data.user).not.toHaveProperty('passwordHash');
      expect(response.body.data.user).not.toHaveProperty('PasswordHash');
    });

    it('should not register user with existing email', async () => {
      const userData = {
        email: 'admin@empresa.com', // Usuario que ya existe en seeds
        password: 'Test123!',
        confirmPassword: 'Test123!',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(409);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'EMAIL_ALREADY_EXISTS');
    });

    it('should not register user with weak password', async () => {
      const userData = {
        email: 'test2@example.com',
        password: '123', // Contraseña débil
        confirmPassword: '123',
        rol: 'empleado'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const credentials = {
        email: 'admin@empresa.com',
        password: 'Admin123!'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('token');
      // CORREGIDO: Ahora devuelve 'email' (minúscula)
      expect(response.body.data.user).toHaveProperty('email', credentials.email);
      expect(response.body.data.user).not.toHaveProperty('passwordHash');
      expect(response.body.data.user).not.toHaveProperty('PasswordHash');
    });

    it('should not login with invalid credentials', async () => {
      const credentials = {
        email: 'admin@empresa.com',
        password: 'wrongpassword'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INVALID_CREDENTIALS');
    });

    it('should not login with non-existent user', async () => {
      const credentials = {
        email: 'nonexistent@example.com',
        password: 'Test123!'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INVALID_CREDENTIALS');
    });
  });

  describe('GET /api/auth/profile', () => {
    let authToken: string;

    beforeAll(async () => {
      // Login para obtener token
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@empresa.com',
          password: 'Admin123!'
        });
      
      authToken = loginResponse.body.data.token;
    });

    it('should get user profile with valid token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      // CORREGIDO: Ahora devuelve 'email' (minúscula)
      expect(response.body.data).toHaveProperty('email', 'admin@empresa.com');
      expect(response.body.data).not.toHaveProperty('passwordHash');
      expect(response.body.data).not.toHaveProperty('PasswordHash');
    });

    it('should not get profile without token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'TOKEN_REQUIRED');
    });

    it('should not get profile with invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'INVALID_TOKEN');
    });
  });

  describe('POST /api/auth/change-password', () => {
    let authToken: string;

    beforeAll(async () => {
      // Crear un usuario de prueba y hacer login
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'testpassword@example.com',
          password: 'OldPassword123!',
          confirmPassword: 'OldPassword123!',
          rol: 'empleado'
        });

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'testpassword@example.com',
          password: 'OldPassword123!'
        });
      
      authToken = loginResponse.body.data.token;
    });

    it('should change password with valid data', async () => {
      const passwordData = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewPassword123!',
        confirmNewPassword: 'NewPassword123!'
      };

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send(passwordData)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Contraseña cambiada exitosamente');
    });

    it('should not change password with wrong current password', async () => {
      const passwordData = {
        currentPassword: 'WrongPassword123!',
        newPassword: 'NewPassword123!',
        confirmNewPassword: 'NewPassword123!'
      };

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send(passwordData)
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body).toHaveProperty('code', 'CURRENT_PASSWORD_INCORRECT');
    });
  });

  describe('POST /api/auth/logout', () => {
    let authToken: string;

    beforeAll(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@empresa.com',
          password: 'Admin123!'
        });
      
      authToken = loginResponse.body.data.token;
    });

    it('should logout successfully', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message', 'Logout exitoso');
    });
  });

  describe('GET /api/auth/verify', () => {
    let authToken: string;

    beforeAll(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@empresa.com',
          password: 'Admin123!'
        });
      
      authToken = loginResponse.body.data.token;
    });

    it('should verify valid token', async () => {
      const response = await request(app)
        .get('/api/auth/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('tokenValid', true);
    });
  });

  describe('POST /api/auth/validate-password', () => {
    it('should validate strong password', async () => {
      const response = await request(app)
        .post('/api/auth/validate-password')
        .send({ password: 'StrongPassword123!' })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('valid', true);
    });

    it('should reject weak password', async () => {
      const response = await request(app)
        .post('/api/auth/validate-password')
        .send({ password: '123' })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('valid', false);
      expect(response.body.data).toHaveProperty('message');
    });
  });
});