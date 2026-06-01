import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from '../services/users.service';
import { IUsersRepository } from '../interfaces/users-repository.interface';
import { UserEntity } from '../entities/user.entity';
import { UserRole } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  let repositoryMock: jest.Mocked<IUsersRepository>;

  const mockUserEntity = new UserEntity({
    id: 'user-uuid-1234',
    email: 'test@example.com',
    password: 'hashed-password',
    role: UserRole.MEMBER,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(async () => {
    const mockRepo: Partial<IUsersRepository> = {
      create: jest.fn().mockResolvedValue(mockUserEntity),
      findByEmail: jest.fn().mockResolvedValue(mockUserEntity),
      findById: jest.fn().mockResolvedValue(mockUserEntity),
      update: jest.fn().mockResolvedValue(mockUserEntity),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: IUsersRepository,
          useValue: mockRepo,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repositoryMock = module.get<IUsersRepository>(IUsersRepository) as jest.Mocked<IUsersRepository>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should call create on users repository', async () => {
      const email = 'test@example.com';
      const pass = 'hashed';
      const role = UserRole.MEMBER;
      
      const result = await service.create(email, pass, role);

      expect(repositoryMock.create).toHaveBeenCalledWith({
        email,
        passwordHash: pass,
        role,
      });
      expect(result).toEqual(mockUserEntity);
    });
  });

  describe('findByEmail', () => {
    it('should return a user if found by email', async () => {
      const result = await service.findByEmail('test@example.com');

      expect(repositoryMock.findByEmail).toHaveBeenCalledWith('test@example.com');
      expect(result).toEqual(mockUserEntity);
    });

    it('should return null if user not found by email', async () => {
      repositoryMock.findByEmail.mockResolvedValueOnce(null);

      const result = await service.findByEmail('not-found@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    it('should return a user if found by ID', async () => {
      const result = await service.findById('user-uuid-1234');

      expect(repositoryMock.findById).toHaveBeenCalledWith('user-uuid-1234');
      expect(result).toEqual(mockUserEntity);
    });

    it('should throw NotFoundException if user not found by ID', async () => {
      repositoryMock.findById.mockResolvedValueOnce(null);

      await expect(service.findById('unknown-id')).rejects.toThrow(NotFoundException);
    });
  });
});
