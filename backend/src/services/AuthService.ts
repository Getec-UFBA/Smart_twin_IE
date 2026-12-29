// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { auth } from '../config/firebase';
import UserRepository from '../repositories/UserRepository';
import { IUser } from '../models/IUser';

interface IVerifyRequest {
  idToken: string;
}

/** Confere tokens do Firebase Auth. */
class AuthService {
  private userRepository = new UserRepository();

  /**
   * Valida o token enviado pelo frontend, que faz o login, e devolve o perfil do Firestore.
   */
  public async verifyToken({ idToken }: IVerifyRequest): Promise<{ user: IUser }> {
    try {
      const decodedToken = await auth.verifyIdToken(idToken);
      const user = await this.userRepository.findById(decodedToken.uid);

      if (!user) {
        throw new Error('Perfil de usuário não encontrado.');
      }

      return { user };
    } catch {
      throw new Error('Token inválido ou expirado.');
    }
  }
}

export default AuthService;
