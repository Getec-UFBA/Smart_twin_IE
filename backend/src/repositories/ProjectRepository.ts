// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { db } from '../config/firebase';
import { IProject } from '../models/IProject';

/** Acesso à coleção `projects`. */
class ProjectRepository {
  private get collection() {
    if (!db) {
      throw new Error('Firestore database is not initialized. Check your Firebase credentials in .env');
    }
    return db.collection('projects');
  }

  public async findAll(): Promise<IProject[]> {
    try {
      console.log(`[ProjectRepository] Fetching all projects from collection: projects`);
      const snapshot = await this.collection.get();
      console.log(`[ProjectRepository] Snapshot size: ${snapshot.size}`);
      const projects = snapshot.docs.map(doc => {
        const data = doc.data();
        return { id: doc.id, ...data } as IProject;
      });
      return projects;
    } catch (error) {
      console.error('[ProjectRepository] Error fetching projects:', error);
      throw error;
    }
  }

  public async findByUserId(userId: string): Promise<IProject[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as IProject));
  }

  public async findById(projectId: string): Promise<IProject | undefined> {
    const doc = await this.collection.doc(projectId).get();
    if (!doc.exists) return undefined;
    return { id: doc.id, ...doc.data() } as IProject;
  }

  public async create(projectData: IProject): Promise<IProject> {
    const { id, ...data } = projectData;
    await this.collection.doc(id).set(data);
    return projectData;
  }

  public async delete(projectId: string): Promise<void> {
    await this.collection.doc(projectId).delete();
  }

  public async update(projectId: string, updatedData: Partial<IProject>): Promise<IProject | undefined> {
    const { id, ...data } = updatedData;
    const cleanedData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleanedData[key] = value;
      }
    }
    await this.collection.doc(projectId).update(cleanedData);
    return this.findById(projectId);
  }

  /**
   * Altera um projeto a partir do seu estado atual, em uma transação.
   * Use sempre que o novo valor depender do anterior (listas): sem isso, duas pessoas
   * salvando ao mesmo tempo apagam as alterações uma da outra.
   * `change` pode rodar mais de uma vez, então não deve ter efeitos colaterais.
   */
  public async modify(projectId: string, change: (project: IProject) => Partial<IProject>): Promise<IProject> {
    const ref = this.collection.doc(projectId);
    return db.runTransaction(async transaction => {
      const doc = await transaction.get(ref);
      if (!doc.exists) throw new Error('Projeto não encontrado.');

      const project = { id: doc.id, ...doc.data() } as IProject;
      const changes = change(project);
      transaction.update(ref, { ...changes });
      return { ...project, ...changes };
    });
  }
}

export default ProjectRepository;
