import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { IProjectsRepository } from '../interfaces/projects-repository.interface';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(IProjectsRepository)
    private readonly projectsRepository: IProjectsRepository,
    private readonly rabbitmqService: RabbitMQService,
  ) {}

  async create(name: string, description: string | undefined, ownerId: string): Promise<any> {
    const project = await this.projectsRepository.create({ name, description, ownerId });
    
    await this.rabbitmqService.publish('project.created', {
      id: project.id,
      name: project.name,
      ownerId: project.ownerId,
      createdAt: project.createdAt,
    });

    return project;
  }

  async findById(id: string): Promise<any> {
    const project = await this.projectsRepository.findById(id);
    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }
    return project;
  }

  async findAll(): Promise<any[]> {
    return this.projectsRepository.findAll();
  }

  async update(id: string, name?: string, description?: string): Promise<any> {
    await this.findById(id);
    return this.projectsRepository.update(id, { name, description });
  }

  async delete(id: string): Promise<any> {
    await this.findById(id);
    return this.projectsRepository.delete(id);
  }
}
