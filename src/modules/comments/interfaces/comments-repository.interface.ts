export interface ICommentsRepository {
  create(data: { content: string; taskId: string; authorId: string }): Promise<any>;
  findById(id: string): Promise<any | null>;
  findByTaskId(taskId: string): Promise<any[]>;
  delete(id: string): Promise<any>;
}

export const ICommentsRepository = Symbol('ICommentsRepository');
