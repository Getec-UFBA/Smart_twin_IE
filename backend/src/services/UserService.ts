// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { auth as firebaseAuth, db } from '../config/firebase';
import { IUser } from '../models/IUser';
import UserRepository from '../repositories/UserRepository';
import { errorCode } from '../utils/errors';

/** Contas e papéis, mantidos iguais no Firestore e no Firebase Auth. */
class UserService {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  public async isEmailAuthorized(email: string): Promise<boolean> {
    const cleanEmail = email.toLowerCase().trim();
    const doc = await db.collection('authorized_emails').doc(cleanEmail).get();
    return doc.exists;
  }

  public async registerUser(newUser: Omit<IUser, 'role'>, emailVerified: boolean): Promise<IUser> {
    const cleanEmail = newUser.email.toLowerCase().trim();
    const existingUser = await this.userRepository.findById(newUser.id);
    
    // Quem se cadastra é 'user'. Um papel pré-autorizado só vale com e-mail verificado;
    // sem isso, um admin precisa promover a conta depois (POST /users/authorize).
    // Um papel já definido prevalece: rebaixar alguém não pode ser desfeito refazendo o cadastro.
    let finalRole: 'admin' | 'user' = existingUser?.role || 'user';

    try {
      const authDoc = await db.collection('authorized_emails').doc(cleanEmail).get();
      if (authDoc.exists && emailVerified) {
        const authData = authDoc.data();
        if (!existingUser?.role && authData?.role) {
          finalRole = authData.role;
        }
        await authDoc.ref.update({ 
          status: 'registered', 
          registeredAt: new Date(),
          uid: newUser.id,
          role: finalRole
        });
      }
    } catch (authDocErr) {
      console.warn('authorized_emails não consultado/erro ignorado:', authDocErr);
    }

    const userData: IUser = { ...newUser, email: cleanEmail, role: finalRole, createdAt: new Date() };

    const user = await this.userRepository.saveUser(userData);
    
    // O papel também vai no token (custom claims)
    try {
      await firebaseAuth.setCustomUserClaims(userData.id, { role: finalRole });
    } catch (claimErr) {
      console.warn('Erro ao aplicar custom claims no Firebase Auth:', claimErr);
    }
    
    return user;
  }

  public async listUsers(): Promise<Omit<IUser, 'password' | 'securityAnswer'>[]> {
    const users = await this.userRepository.findAll();
    const userMap = new Map<string, Omit<IUser, 'password' | 'securityAnswer'>>();

    users.forEach(u => {
      const { password, securityAnswer, ...safeUser } = u;
      userMap.set(u.id, safeUser);
    });

    try {
      const listAuthUsers = await firebaseAuth.listUsers(100);
      for (const authUser of listAuthUsers.users) {
        if (!userMap.has(authUser.uid)) {
          const newUser: Omit<IUser, 'password' | 'securityAnswer'> = {
            id: authUser.uid,
            email: authUser.email || '',
            name: authUser.displayName || authUser.email?.split('@')[0] || 'Usuário',
            avatarUrl: authUser.photoURL || undefined,
            role: authUser.customClaims?.role || 'user',
            createdAt: authUser.metadata.creationTime ? new Date(authUser.metadata.creationTime) : new Date(),
          };
          userMap.set(authUser.uid, newUser);
        } else {
          const existing = userMap.get(authUser.uid)!;
          if (!existing.email && authUser.email) existing.email = authUser.email;
          if (!existing.name && authUser.displayName) existing.name = authUser.displayName;
          if (!existing.avatarUrl && authUser.photoURL) existing.avatarUrl = authUser.photoURL;
        }
      }
    } catch (authErr) {
      console.warn('Aviso: Não foi possível sincronizar com listUsers do Firebase Auth:', authErr);
    }

    return Array.from(userMap.values());
  }

  public async getUserProfile(id: string): Promise<Omit<IUser, 'password' | 'securityAnswer'> | null> {
    const user = await this.userRepository.findById(id);
    if (user) {
      const { password, securityAnswer, ...userData } = user;
      return userData;
    }

    // Contas que nunca concluíram o cadastro só existem no Firebase Auth
    try {
      const authUser = await firebaseAuth.getUser(id);
      if (authUser) {
        return {
          id: authUser.uid,
          email: authUser.email || '',
          name: authUser.displayName || authUser.email?.split('@')[0] || 'Usuário',
          avatarUrl: authUser.photoURL || undefined,
          role: authUser.customClaims?.role || 'user',
          createdAt: authUser.metadata.creationTime ? new Date(authUser.metadata.creationTime) : new Date(),
        };
      }
    } catch {
      // Conta inexistente: devolve null
    }

    return null;
  }

  /** Muda o papel de uma conta. Retorna false se ela não existir. */
  public async updateRole(id: string, role: 'admin' | 'user'): Promise<boolean> {
    let authUser;
    try {
      authUser = await firebaseAuth.getUser(id);
    } catch (error) {
      if (errorCode(error) === 'auth/user-not-found') return false;
      throw error;
    }

    await firebaseAuth.setCustomUserClaims(id, { ...authUser.customClaims, role });
    await db.collection('users').doc(id).set({
      role,
      ...(authUser.email ? { email: authUser.email.toLowerCase() } : {}),
    }, { merge: true });
    return true;
  }

  public async authorizeEmail(email: string, role: 'admin' | 'user' = 'user'): Promise<void> {
    const cleanEmail = email.toLowerCase().trim();
    let existingUid: string | null = null;

    // Quem já tem perfil muda de papel na hora
    const existingUser = await this.userRepository.findByEmail(cleanEmail);
    if (existingUser) {
      existingUid = existingUser.id;
      existingUser.role = role;
      await this.userRepository.updateUser(existingUser);
    }

    // Quem só tem conta no Firebase Auth ganha o papel no Firestore e no token
    try {
      const authUser = await firebaseAuth.getUserByEmail(cleanEmail);
      if (authUser) {
        existingUid = authUser.uid;
        await db.collection('users').doc(authUser.uid).set({
          email: cleanEmail,
          role: role,
        }, { merge: true });

        await firebaseAuth.setCustomUserClaims(authUser.uid, { role });
      }
    } catch {
      // Ainda sem conta: o papel fica reservado para quando ela for criada
    }

    await db.collection('authorized_emails').doc(cleanEmail).set({
      authorizedAt: new Date(),
      status: existingUid ? 'registered' : 'pending',
      role: role,
      ...(existingUid ? { uid: existingUid } : {})
    }, { merge: true });
  }

  public async listAuthorizedEmails(): Promise<Array<{ email: string }>> {
    const snapshot = await db.collection('authorized_emails').get();
    return snapshot.docs.map(doc => ({ email: doc.id, ...doc.data() }));
  }
}

export default UserService;
