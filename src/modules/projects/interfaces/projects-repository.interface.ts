export interface IProjectsRepository {
  create(data: { name: string; description?: string; ownerId: string }): Promise<any>;
  findById(id: string): Promise<any | null>;
  findAll(): Promise<any[]>;
  update(id: string, data: { name?: string; description?: string }): Promise<any>;
  delete(id: string): Promise<any>;
}

export const IProjectsRepository = Symbol('IProjectsRepository');
