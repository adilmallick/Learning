import { Injectable } from '@nestjs/common';
import { IProjectsRepository } from '../interfaces/projects-repository.interface';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class PrismaProjectsRepository implements IProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { name: string; description?: string; ownerId: string }): Promise<any> {
    return this.prisma.project.create({
      data,
    });
  }

  async findById(id: string): Promise<any | null> {
    return this.prisma.project.findUnique({
      where: { id },
      include: {
        owner: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }

  async findAll(): Promise<any[]> {
    return this.prisma.project.findMany({
      include: {
        owner: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }

  async update(id: string, data: { name?: string; description?: string }): Promise<any> {
    return this.prisma.project.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<any> {
    return this.prisma.project.delete({
      where: { id },
    });
  }
}
