import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import * as express from 'express';
import { ApiBearerAuth } from '@nestjs/swagger';
import { ProjectsService } from '../services/projects.service';
import { CreateProjectDto } from '../dto/create-project.dto';
import { UpdateProjectDto } from '../dto/update-project.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { HttpCacheInterceptor } from '../../../common/interceptors/cache.interceptor';

@ApiBearerAuth()
@Controller('projects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async create(
    @Body() dto: CreateProjectDto,
    @Req() request: express.Request,
  ) {
    const user = request.user as { id: string };
    return this.projectsService.create(dto.name, dto.description, user.id);
  }

  @Get()
  @UseInterceptors(HttpCacheInterceptor)
  async findAll() {
    return this.projectsService.findAll();
  }

  @Get(':id')
  @UseInterceptors(HttpCacheInterceptor)
  async findById(@Param('id') id: string) {
    return this.projectsService.findById(id);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, dto.name, dto.description);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async delete(@Param('id') id: string) {
    await this.projectsService.delete(id);
    return { message: 'Project successfully deleted' };
  }
}
