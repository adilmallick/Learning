import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import * as express from 'express';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CommentsService } from '../services/comments.service';
import { CreateCommentDto } from '../dto/create-comment.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { HttpCacheInterceptor } from '../../../common/interceptors/cache.interceptor';

@ApiBearerAuth()
@Controller('comments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  async create(
    @Body() dto: CreateCommentDto,
    @Req() request: express.Request,
  ) {
    const user = request.user as { id: string };
    return this.commentsService.create(dto.content, dto.taskId, user.id);
  }

  @Get()
  @UseInterceptors(HttpCacheInterceptor)
  async findByTaskId(@Query('taskId') taskId: string) {
    return this.commentsService.findByTaskId(taskId);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    await this.commentsService.delete(id);
    return { message: 'Comment successfully deleted' };
  }
}
