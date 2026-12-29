// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import { Request, Response, NextFunction } from 'express';
import { auth, db } from '../config/firebase';
import { isValidCallbackToken } from '../config/serviceAuth';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
  emailVerified?: boolean;
  userRole?: 'admin' | 'user';
  /** Corpo já lido pelo Firebase Functions; localmente não existe. */
  rawBody?: Buffer;
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    const decodedToken = await auth.verifyIdToken(token);
    req.userId = decodedToken.uid;
    req.userEmail = decodedToken.email;
    req.emailVerified = decodedToken.email_verified === true;
    
    // O Firestore é a fonte da verdade: promoções e rebaixamentos valem na hora
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();
    let role: 'admin' | 'user' | undefined = userDoc.exists ? userDoc.data()?.role : undefined;

    // Sem papel no Firestore, usa o do token, que pode estar até 1 hora desatualizado
    if (!role) {
      role = decodedToken.role;
    }

    // Por último, o papel reservado em authorized_emails, só se a posse do e-mail foi comprovada
    if (!role && decodedToken.email && req.emailVerified) {
      const authEmailDoc = await db.collection('authorized_emails').doc(decodedToken.email.toLowerCase().trim()).get();
      if (authEmailDoc.exists) {
        role = authEmailDoc.data()?.role;
        // Grava no perfil para não depender mais da reserva
        await db.collection('users').doc(decodedToken.uid).set({
          email: decodedToken.email.toLowerCase().trim(),
          role: role || 'user',
        }, { merge: true });
      }
    }
    
    req.userRole = role || 'user';
    
    next();
  } catch (error) {
    console.error('Erro na validação do Token Firebase:', error);
    return res.status(403).json({ message: 'Invalid or expired token' });
  }
};

export const authorizeRole = (roles: Array<'admin' | 'user'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      const error = 'Você não tem permissão para realizar esta ação.';
      return res.status(403).json({ error, message: error });
    }
    return next();
  };
};

/** Aceita apenas callbacks da IA assinados para o projeto e a inspeção informados. */
export const authenticateAiCallback = (req: Request, res: Response, next: NextFunction) => {
  const { projectId, inspectionId } = req.body || {};
  if (!isValidCallbackToken(req.headers['x-callback-token'], projectId, inspectionId)) {
    return res.status(401).json({ error: 'Callback não autorizado.' });
  }
  return next();
};
