import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  console.log('🔑 verifyPassword called:', {
    passwordLength: password?.length,
    hashLength: hash?.length,
    hashPrefix: hash?.substring(0, 10),
  });

  try {
    const result = await bcrypt.compare(password, hash);
    console.log('🔑 bcrypt.compare result:', result);
    return result;
  } catch (error) {
    console.error('🔑 bcrypt.compare error:', error);
    return false;
  }
}

export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }
  return { valid: true };
}
