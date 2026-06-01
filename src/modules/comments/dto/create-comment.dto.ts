import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty({ message: 'Comment content is required' })
  content: string;

  @IsUUID('4', { message: 'Task ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Task ID is required' })
  taskId: string;
}
