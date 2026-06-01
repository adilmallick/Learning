import { Module } from '@nestjs/common';
import { TasksService } from './services/tasks.service';
import { TasksController } from './controllers/tasks.controller';
import { ITasksRepository } from './interfaces/tasks-repository.interface';
import { PrismaTasksRepository } from './repositories/prisma-tasks.repository';

@Module({
  providers: [
    TasksService,
    {
      provide: ITasksRepository,
      useClass: PrismaTasksRepository,
    },
  ],
  controllers: [TasksController],
  exports: [TasksService],
})
export class TasksModule {}
