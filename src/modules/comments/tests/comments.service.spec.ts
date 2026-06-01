import { Test, TestingModule } from '@nestjs/testing';
import { CommentsService } from '../services/comments.service';
import { ICommentsRepository } from '../interfaces/comments-repository.interface';
import { NotFoundException } from '@nestjs/common';

describe('CommentsService', () => {
  let service: CommentsService;
  let repositoryMock: jest.Mocked<ICommentsRepository>;

  const mockComment = {
    id: 'comment-uuid-1',
    content: 'Test Comment',
    taskId: 'task-uuid-1',
    authorId: 'user-uuid-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockRepo = {
      create: jest.fn().mockResolvedValue(mockComment),
      findById: jest.fn().mockResolvedValue(mockComment),
      findByTaskId: jest.fn().mockResolvedValue([mockComment]),
      delete: jest.fn().mockResolvedValue(mockComment),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: ICommentsRepository, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    repositoryMock = module.get<ICommentsRepository>(ICommentsRepository) as jest.Mocked<ICommentsRepository>;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a comment', async () => {
      const result = await service.create('Test Comment', 'task-uuid-1', 'user-uuid-1');
      expect(repositoryMock.create).toHaveBeenCalled();
      expect(result).toEqual(mockComment);
    });
  });

  describe('findById', () => {
    it('should return comment if found', async () => {
      const result = await service.findById('comment-uuid-1');
      expect(repositoryMock.findById).toHaveBeenCalledWith('comment-uuid-1');
      expect(result).toEqual(mockComment);
    });

    it('should throw NotFoundException if not found', async () => {
      repositoryMock.findById.mockResolvedValueOnce(null);
      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByTaskId', () => {
    it('should return comments for a task', async () => {
      const result = await service.findByTaskId('task-uuid-1');
      expect(repositoryMock.findByTaskId).toHaveBeenCalledWith('task-uuid-1');
      expect(result).toEqual([mockComment]);
    });
  });

  describe('delete', () => {
    it('should delete a comment', async () => {
      const result = await service.delete('comment-uuid-1');
      expect(repositoryMock.delete).toHaveBeenCalledWith('comment-uuid-1');
      expect(result).toEqual(mockComment);
    });
  });
});
