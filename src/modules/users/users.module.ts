import { Module } from '@nestjs/common';
import { UsersService } from './services/users.service';
import { IUsersRepository } from './interfaces/users-repository.interface';
import { PrismaUsersRepository } from './repositories/prisma-users.repository';

@Module({
  providers: [
    UsersService,
    {
      provide: IUsersRepository,
      useClass: PrismaUsersRepository,
    },
  ],
  exports: [UsersService],
})
export class UsersModule {}
