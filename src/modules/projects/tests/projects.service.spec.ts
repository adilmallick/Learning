import { Test, TestingModule } from '@nestjs/testing';
import { ProjectsService } from '../services/projects.service';
import { IProjectsRepository } from '../interfaces/projects-repository.interface';
import { RabbitMQService } from '../../../infrastructure/messaging/rabbitmq.service';
import { NotFoundException } from '@nestjs/common';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let repositoryMock: jest.Mocked<IProjectsRepository>;
  let rabbitmqMock: jest.Mocked<RabbitMQService>;

  const mockProject = {
    id: 'project-uuid-1',
    name: 'Test Project',
    description: 'Test Description',
    ownerId: 'user-uuid-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn().mockResolvedValue(mockProject),
      findById: jest.fn().mockResolvedValue(mockProject),
      findAll: jest.fn().mockResolvedValue([mockProject]),
      update: jest.fn().mockResolvedValue(mockProject),
      delete: jest.fn().mockResolvedValue(mockProject),
    };

    const mockMQ = {
      publish: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: IProjectsRepository, useValue: mockRepo },
        { provide: RabbitMQService, useValue: mockMQ },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
    repositoryMock = module.get<IProjectsRepository>(IProjectsRepository) as jest.Mocked<IProjectsRepository>;
    rabbitmqMock = module.get<RabbitMQService>(RabbitMQService) as jest.Mocked<RabbitMQService>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a project and publish an event', async () => {
      const result = await service.create('Test Project', 'Test Description', 'user-uuid-1');

      expect(repositoryMock.create).toHaveBeenCalled();
      expect(rabbitmqMock.publish).toHaveBeenCalledWith('project.created', expect.any(Object));
      expect(result).toEqual(mockProject);
    });
  });

  describe('findById', () => {
    it('should return project if found', async () => {
      const result = await service.findById('project-uuid-1');
      expect(repositoryMock.findById).toHaveBeenCalledWith('project-uuid-1');
      expect(result).toEqual(mockProject);
    });

    it('should throw NotFoundException if not found', async () => {
      repositoryMock.findById.mockResolvedValueOnce(null);
      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update the project', async () => {
      const result = await service.update('project-uuid-1', 'Updated Name', 'Updated Desc');
      expect(repositoryMock.update).toHaveBeenCalledWith('project-uuid-1', {
        name: 'Updated Name',
        description: 'Updated Desc',
      });
      expect(result).toEqual(mockProject);
    });
  });

  describe('delete', () => {
    it('should delete the project', async () => {
      const result = await service.delete('project-uuid-1');
      expect(repositoryMock.delete).toHaveBeenCalledWith('project-uuid-1');
      expect(result).toEqual(mockProject);
    });
  });
});
