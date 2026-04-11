import { AuthService } from '../src/auth/auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let mockPrisma: any;
  let mockNats: any;
  let mockConfig: any;

  beforeEach(() => {
    mockPrisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    mockNats = { publish: jest.fn().mockResolvedValue(undefined) };
    mockConfig = { get: jest.fn().mockReturnValue(undefined) };

    service = new AuthService(mockPrisma, mockNats, mockConfig);
  });

  describe('register', () => {
    it('should throw if email already exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: '1', email: 'test@test.com' });
      await expect(service.register('test@test.com', 'pass', 'Test')).rejects.toThrow('already registered');
    });
  });

  describe('login rate limiting', () => {
    it('should block after 5 failed attempts', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      for (let i = 0; i < 5; i++) {
        try { await service.login('test@test.com', 'wrong'); } catch {}
      }

      await expect(service.login('test@test.com', 'wrong')).rejects.toThrow('Too many login attempts');
    });
  });

  describe('verifyAccessToken', () => {
    it('should return invalid for malformed token', async () => {
      const result = await service.verifyAccessToken('invalid-token');
      expect(result.valid).toBe(false);
    });
  });
});
