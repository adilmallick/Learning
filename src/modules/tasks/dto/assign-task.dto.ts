import { IsNotEmpty, IsUUID } from 'class-validator';

export class AssignTaskDto {
  @IsUUID('4', { message: 'Assignee ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Assignee ID is required' })
  assigneeId: string;
}
