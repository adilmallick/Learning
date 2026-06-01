import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { TasksService } from '../services/tasks.service';
import { CreateTaskDto } from '../dto/create-task.dto';
import { UpdateTaskDto } from '../dto/update-task.dto';
import { AssignTaskDto } from '../dto/assign-task.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { HttpCacheInterceptor } from '../../../common/interceptors/cache.interceptor';

@ApiBearerAuth()
@Controller('tasks')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  async create(@Body() dto: CreateTaskDto) {
    return this.tasksService.create(dto.title, dto.description, dto.projectId, dto.assigneeId);
  }

  @Get()
  @UseInterceptors(HttpCacheInterceptor)
  async findByProjectId(@Query('projectId') projectId: string) {
    return this.tasksService.findByProjectId(projectId);
  }

  @Get(':id')
  @UseInterceptors(HttpCacheInterceptor)
  async findById(@Param('id') id: string) {
    return this.tasksService.findById(id);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(id, dto);
  }

  @Post(':id/assign')
  async assign(
    @Param('id') id: string,
    @Body() dto: AssignTaskDto,
  ) {
    return this.tasksService.assign(id, dto.assigneeId);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    await this.tasksService.delete(id);
    return { message: 'Task successfully deleted' };
  }
}
