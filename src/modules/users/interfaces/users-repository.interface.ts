import { UserEntity } from '../entities/user.entity';
import { UserRole } from '@prisma/client';

export interface IUsersRepository {
  create(data: { email: string; passwordHash: string; role?: UserRole }): Promise<UserEntity>;
  findByEmail(email: string): Promise<UserEntity | null>;
  findById(id: string): Promise<UserEntity | null>;
  update(id: string, data: Partial<UserEntity>): Promise<UserEntity>;
}

export const IUsersRepository = Symbol('IUsersRepository');
