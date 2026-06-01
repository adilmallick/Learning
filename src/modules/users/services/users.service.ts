import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { IUsersRepository } from '../interfaces/users-repository.interface';
import { UserEntity } from '../entities/user.entity';
import { UserRole } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(
    @Inject(IUsersRepository)
    private readonly usersRepository: IUsersRepository,
  ) {}

  async create(email: string, passwordHash: string, role?: UserRole): Promise<UserEntity> {
    return this.usersRepository.create({ email, passwordHash, role });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.usersRepository.findByEmail(email);
  }

  async findById(id: string): Promise<UserEntity> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async update(id: string, data: Partial<UserEntity>): Promise<UserEntity> {
    await this.findById(id); // Ensure user exists
    return this.usersRepository.update(id, data);
  }
}
