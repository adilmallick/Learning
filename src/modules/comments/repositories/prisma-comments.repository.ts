import { Injectable } from '@nestjs/common';
import { ICommentsRepository } from '../interfaces/comments-repository.interface';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class PrismaCommentsRepository implements ICommentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { content: string; taskId: string; authorId: string }): Promise<any> {
    return this.prisma.comment.create({
      data,
    });
  }

  async findById(id: string): Promise<any | null> {
    return this.prisma.comment.findUnique({
      where: { id },
    });
  }

  async findByTaskId(taskId: string): Promise<any[]> {
    return this.prisma.comment.findMany({
      where: { taskId },
      include: {
        author: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }

  async delete(id: string): Promise<any> {
    return this.prisma.comment.delete({
      where: { id },
    });
  }
}
