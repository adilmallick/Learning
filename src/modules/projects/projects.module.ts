import { Module } from '@nestjs/common';
import { ProjectsService } from './services/projects.service';
import { ProjectsController } from './controllers/projects.controller';
import { IProjectsRepository } from './interfaces/projects-repository.interface';
import { PrismaProjectsRepository } from './repositories/prisma-projects.repository';

@Module({
  providers: [
    ProjectsService,
    {
      provide: IProjectsRepository,
      useClass: PrismaProjectsRepository,
    },
  ],
  controllers: [ProjectsController],
  exports: [ProjectsService],
})
export class ProjectsModule {}
