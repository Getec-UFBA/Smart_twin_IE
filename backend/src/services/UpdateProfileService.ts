// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import UserRepository from '../repositories/UserRepository';
import { IUser } from '../models/IUser';

interface IRequest {
  userId: string;
  name: string;
  company: string;
  bio: string;
}

/** Atualiza os dados do perfil. */
class UpdateProfileService {
  private userRepository = new UserRepository();

  public async execute({ userId, name, company, bio }: IRequest): Promise<Omit<IUser, 'password' | 'securityAnswer'>> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new Error('Usuário não encontrado.');
    }

    user.name = name;
    user.company = company;
    user.bio = bio;

    await this.userRepository.updateUser({
      ...user,
      id: userId,
      name,
      company,
      bio
    });

    const updatedUser = await this.userRepository.findById(userId);
    if (!updatedUser) throw new Error('Falha ao recuperar usuário atualizado.');

    const { password, securityAnswer, ...userWithoutSensitiveData } = updatedUser;
    return { ...userWithoutSensitiveData, id: userId };
  }
}

export default UpdateProfileService;
