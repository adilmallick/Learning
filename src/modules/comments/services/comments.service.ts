import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ICommentsRepository } from '../interfaces/comments-repository.interface';

@Injectable()
export class CommentsService {
  constructor(
    @Inject(ICommentsRepository)
    private readonly commentsRepository: ICommentsRepository,
  ) {}

  async create(content: string, taskId: string, authorId: string): Promise<any> {
    return this.commentsRepository.create({ content, taskId, authorId });
  }

  async findById(id: string): Promise<any> {
    const comment = await this.commentsRepository.findById(id);
    if (!comment) {
      throw new NotFoundException(`Comment with ID ${id} not found`);
    }
    return comment;
  }

  async findByTaskId(taskId: string): Promise<any[]> {
    return this.commentsRepository.findByTaskId(taskId);
  }

  async delete(id: string): Promise<any> {
    await this.findById(id);
    return this.commentsRepository.delete(id);
  }
}
