import { Module } from '@nestjs/common';
import { CommentsService } from './services/comments.service';
import { CommentsController } from './controllers/comments.controller';
import { ICommentsRepository } from './interfaces/comments-repository.interface';
import { PrismaCommentsRepository } from './repositories/prisma-comments.repository';

@Module({
  providers: [
    CommentsService,
    {
      provide: ICommentsRepository,
      useClass: PrismaCommentsRepository,
    },
  ],
  controllers: [CommentsController],
  exports: [CommentsService],
})
export class CommentsModule {}
