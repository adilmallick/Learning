import { Injectable } from '@nestjs/common';
import { ITasksRepository } from '../interfaces/tasks-repository.interface';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class PrismaTasksRepository implements ITasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { title: string; description?: string; projectId: string; assigneeId?: string }): Promise<any> {
    return this.prisma.task.create({
      data,
    });
  }

  async findById(id: string): Promise<any | null> {
    return this.prisma.task.findUnique({
      where: { id },
      include: {
        assignee: {
          select: { id: true, email: true, role: true },
        },
        project: true,
      },
    });
  }

  async findByProjectId(projectId: string): Promise<any[]> {
    return this.prisma.task.findMany({
      where: { projectId },
      include: {
        assignee: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }

  async update(id: string, data: Record<string, any>): Promise<any> {
    return this.prisma.task.update({
      where: { id },
      data,
      include: {
        assignee: {
          select: { id: true, email: true, role: true },
        },
        project: true,
      },
    });
  }

  async delete(id: string): Promise<any> {
    return this.prisma.task.delete({
      where: { id },
    });
  }
}
