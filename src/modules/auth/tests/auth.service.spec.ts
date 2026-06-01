import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../services/auth.service';
import { UsersService } from '../../users/services/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';
import { UserEntity } from '../../users/entities/user.entity';
import { UserRole } from '@prisma/client';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let service: AuthService;
  let usersServiceMock: jest.Mocked<UsersService>;
  let jwtServiceMock: jest.Mocked<JwtService>;
  let configServiceMock: jest.Mocked<ConfigService>;
  let redisServiceMock: jest.Mocked<RedisService>;
  let rabbitmqServiceMock: jest.Mocked<RabbitMQService>;

  const mockUser = new UserEntity({
    id: 'user-uuid-1234',
    email: 'test@example.com',
    password: 'hashed-password',
    role: UserRole.MEMBER,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(async () => {
    const mockUsersService = {
      findByEmail: jest.fn(),
      create: jest.fn(),
      findById: jest.fn(),
    };

    const mockJwtService = {
      signAsync: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'jwt.secret') return 'access-secret';
        if (key === 'jwt.expiresIn') return '15m';
        if (key === 'jwt.refreshSecret') return 'refresh-secret';
        if (key === 'jwt.refreshExpiresIn') return '7d';
        return undefined;
      }),
    };

    const mockRedisService = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    const mockRabbitMQService = {
      publish: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: RabbitMQService, useValue: mockRabbitMQService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersServiceMock = module.get<UsersService>(UsersService) as jest.Mocked<UsersService>;
    jwtServiceMock = module.get<JwtService>(JwtService) as jest.Mocked<JwtService>;
    configServiceMock = module.get<ConfigService>(ConfigService) as jest.Mocked<ConfigService>;
    redisServiceMock = module.get<RedisService>(RedisService) as jest.Mocked<RedisService>;
    rabbitmqServiceMock = module.get<RabbitMQService>(RabbitMQService) as jest.Mocked<RabbitMQService>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should create a new user if email is not taken', async () => {
      usersServiceMock.findByEmail.mockResolvedValueOnce(null);
      usersServiceMock.create.mockResolvedValueOnce(mockUser);

      const dto = { email: 'test@example.com', password: 'password123', role: UserRole.MEMBER };
      const result = await service.register(dto);

      expect(usersServiceMock.findByEmail).toHaveBeenCalledWith(dto.email);
      expect(usersServiceMock.create).toHaveBeenCalled();
      expect(rabbitmqServiceMock.publish).toHaveBeenCalledWith('user.created', expect.any(Object));
      expect(result.email).toBe(dto.email);
      expect(result.password).toBeUndefined();
    });

    it('should throw ConflictException if email is already taken', async () => {
      usersServiceMock.findByEmail.mockResolvedValueOnce(mockUser);

      const dto = { email: 'test@example.com', password: 'password123', role: UserRole.MEMBER };

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('should return a token pair and user context on valid credentials', async () => {
      const plainPassword = 'password123';
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(plainPassword, salt);
      
      const userWithHash = new UserEntity({ ...mockUser, password: hash });
      usersServiceMock.findByEmail.mockResolvedValueOnce(userWithHash);
      jwtServiceMock.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await service.login({ email: 'test@example.com', password: plainPassword });

      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(result.user.email).toBe(mockUser.email);
      expect(result.user.password).toBeUndefined();
      expect(redisServiceMock.set).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException on invalid credentials', async () => {
      usersServiceMock.findByEmail.mockResolvedValueOnce(null);

      await expect(
        service.login({ email: 'wrong@example.com', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should successfully rotate tokens on valid refresh token', async () => {
      usersServiceMock.findById.mockResolvedValueOnce(mockUser);
      redisServiceMock.get.mockResolvedValueOnce('old-refresh-token');
      jwtServiceMock.signAsync
        .mockResolvedValueOnce('new-access-token')
        .mockResolvedValueOnce('new-refresh-token');

      const result = await service.refresh(mockUser.id, 'old-refresh-token');

      expect(redisServiceMock.get).toHaveBeenCalledWith(`refresh_token:${mockUser.id}`);
      expect(jwtServiceMock.signAsync).toHaveBeenCalled();
      expect(redisServiceMock.set).toHaveBeenCalled();
      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
    });

    it('should throw UnauthorizedException if token is missing in Redis', async () => {
      usersServiceMock.findById.mockResolvedValueOnce(mockUser);
      redisServiceMock.get.mockResolvedValueOnce(null);

      await expect(
        service.refresh(mockUser.id, 'some-refresh-token'),
      ).rejects.toThrow(UnauthorizedException);
      expect(redisServiceMock.del).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if incoming token does not match cached token', async () => {
      usersServiceMock.findById.mockResolvedValueOnce(mockUser);
      redisServiceMock.get.mockResolvedValueOnce('cached-different-token');

      await expect(
        service.refresh(mockUser.id, 'incoming-theft-token'),
      ).rejects.toThrow(UnauthorizedException);
      expect(redisServiceMock.del).toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should evict the refresh token from Redis', async () => {
      await service.logout(mockUser.id);
      expect(redisServiceMock.del).toHaveBeenCalledWith(`refresh_token:${mockUser.id}`);
    });
  });
});
