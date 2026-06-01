import { Test, TestingModule } from '@nestjs/testing';
import { TasksService } from '../services/tasks.service';
import { ITasksRepository } from '../interfaces/tasks-repository.interface';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';
import { NotFoundException } from '@nestjs/common';

describe('TasksService', () => {
  let service: TasksService;
  let repositoryMock: jest.Mocked<ITasksRepository>;
  let rabbitmqMock: jest.Mocked<RabbitMQService>;

  const mockTask = {
    id: 'task-uuid-1',
    title: 'Test Task',
    description: 'Test Description',
    status: 'TODO',
    projectId: 'project-uuid-1',
    assigneeId: 'user-uuid-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn().mockResolvedValue(mockTask),
      findById: jest.fn().mockResolvedValue(mockTask),
      findByProjectId: jest.fn().mockResolvedValue([mockTask]),
      update: jest.fn().mockResolvedValue(mockTask),
      delete: jest.fn().mockResolvedValue(mockTask),
    };

    const mockMQ = {
      publish: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: ITasksRepository, useValue: mockRepo },
        { provide: RabbitMQService, useValue: mockMQ },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
    repositoryMock = module.get<ITasksRepository>(ITasksRepository) as jest.Mocked<ITasksRepository>;
    rabbitmqMock = module.get<RabbitMQService>(RabbitMQService) as jest.Mocked<RabbitMQService>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a task and publish an event', async () => {
      const result = await service.create('Test Task', 'Test Description', 'project-uuid-1', 'user-uuid-1');

      expect(repositoryMock.create).toHaveBeenCalled();
      expect(rabbitmqMock.publish).toHaveBeenCalledWith('task.created', expect.any(Object));
      expect(result).toEqual(mockTask);
    });
  });

  describe('assign', () => {
    it('should update assignee and publish a task.assigned event', async () => {
      const updatedTask = { ...mockTask, assigneeId: 'new-user' };
      repositoryMock.update.mockResolvedValueOnce(updatedTask);

      const result = await service.assign('task-uuid-1', 'new-user');

      expect(repositoryMock.update).toHaveBeenCalledWith('task-uuid-1', { assigneeId: 'new-user' });
      expect(rabbitmqMock.publish).toHaveBeenCalledWith('task.assigned', expect.any(Object));
      expect(result.assigneeId).toBe('new-user');
    });
  });

  describe('update', () => {
    it('should trigger task.completed event if status transitions to DONE', async () => {
      const updatedTask = { ...mockTask, status: 'DONE' };
      repositoryMock.update.mockResolvedValueOnce(updatedTask);

      const result = await service.update('task-uuid-1', { status: 'DONE' });

      expect(rabbitmqMock.publish).toHaveBeenCalledWith('task.completed', expect.any(Object));
      expect(result.status).toBe('DONE');
    });
  });
});
