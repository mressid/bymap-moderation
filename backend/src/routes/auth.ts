import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config';
import { User } from '../models/User';
import { asyncHandler, HttpError } from '../middleware/errors';
import { logAction } from '../services/audit';
import { isRegularUser } from '../utils/predicates';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const authRouter = Router();

// POST /api/auth/login  -> { token, user }
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const user = await User.findOne({ email: email.toLowerCase() });
    // Same message whether the email or the password is wrong: do not reveal which accounts exist.
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) throw new HttpError(401, 'Invalid credentials');

    // The console is for staff only; plain users have no access.
    if (isRegularUser(user)) throw new HttpError(403, 'This account cannot use the console');

    const token = jwt.sign({ role: user.role }, config.jwtSecret, {
      subject: String(user._id),
      expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });

    await logAction({ actor: user._id, action: 'auth.login', targetType: 'user', targetId: user._id });
    res.json({ token, user: { id: user._id, email: user.email, role: user.role } });
  }),
);
