import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ITasksRepository } from '../interfaces/tasks-repository.interface';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';

@Injectable()
export class TasksService {
  constructor(
    @Inject(ITasksRepository)
    private readonly tasksRepository: ITasksRepository,
    private readonly rabbitmqService: RabbitMQService,
  ) {}

  async create(title: string, description: string | undefined, projectId: string, assigneeId?: string): Promise<any> {
    const task = await this.tasksRepository.create({ title, description, projectId, assigneeId });

    await this.rabbitmqService.publish('task.created', {
      id: task.id,
      title: task.title,
      projectId: task.projectId,
      assigneeId: task.assigneeId,
      createdAt: task.createdAt,
    });

    return task;
  }

  async findById(id: string): Promise<any> {
    const task = await this.tasksRepository.findById(id);
    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }
    return task;
  }

  async findByProjectId(projectId: string): Promise<any[]> {
    return this.tasksRepository.findByProjectId(projectId);
  }

  async update(id: string, data: { title?: string; description?: string; status?: string }): Promise<any> {
    const existingTask = await this.findById(id);
    const updatedTask = await this.tasksRepository.update(id, data);

    if (data.status === 'DONE' && existingTask.status !== 'DONE') {
      await this.rabbitmqService.publish('task.completed', {
        id: updatedTask.id,
        title: updatedTask.title,
        projectId: updatedTask.projectId,
        assigneeId: updatedTask.assigneeId,
        completedAt: new Date(),
      });
    }

    return updatedTask;
  }

  async assign(id: string, assigneeId: string): Promise<any> {
    await this.findById(id);
    const updatedTask = await this.tasksRepository.update(id, { assigneeId });

    await this.rabbitmqService.publish('task.assigned', {
      id: updatedTask.id,
      title: updatedTask.title,
      projectId: updatedTask.projectId,
      assigneeId: updatedTask.assigneeId,
      assignedAt: new Date(),
    });

    return updatedTask;
  }

  async delete(id: string): Promise<any> {
    await this.findById(id);
    return this.tasksRepository.delete(id);
  }
}
