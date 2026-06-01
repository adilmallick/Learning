export interface ITasksRepository {
  create(data: { title: string; description?: string; projectId: string; assigneeId?: string }): Promise<any>;
  findById(id: string): Promise<any | null>;
  findByProjectId(projectId: string): Promise<any[]>;
  update(id: string, data: Record<string, any>): Promise<any>;
  delete(id: string): Promise<any>;
}

export const ITasksRepository = Symbol('ITasksRepository');
