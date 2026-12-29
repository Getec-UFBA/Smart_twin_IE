// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { db } from '../config/firebase';
import { IUser } from '../models/IUser';

/** Acesso à coleção `users`. */
class UserRepository {
  private collection = db.collection('users');

  public async findByEmail(email: string): Promise<IUser | undefined> {
    const snapshot = await this.collection.where('email', '==', email.toLowerCase()).get();
    if (snapshot.empty) return undefined;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() } as IUser;
  }

  public async findById(id: string): Promise<IUser | undefined> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) return undefined;
    return { id: doc.id, ...doc.data() } as IUser;
  }

  public async findAll(): Promise<IUser[]> {
    const snapshot = await this.collection.get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as IUser));
  }

  public async saveUser(user: IUser): Promise<IUser> {
    // O documento usa como ID o UID do Firebase Auth
    const { id, ...userData } = user;
    await this.collection.doc(id).set({ id, ...userData }, { merge: true });
    return user;
  }

  public async updateUser(updatedUser: IUser): Promise<IUser> {
    const { id, ...userData } = updatedUser;
    await this.collection.doc(id).update({ ...userData });
    return updatedUser;
  }

  public async findByResetToken(token: string): Promise<IUser | undefined> {
    const snapshot = await this.collection.where('resetPasswordToken', '==', token).get();
    if (snapshot.empty) return undefined;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() } as IUser;
  }
}

export default UserRepository;
