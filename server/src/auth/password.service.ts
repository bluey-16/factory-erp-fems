import { Injectable } from '@nestjs/common';
import { Algorithm, hash, verify } from '@node-rs/argon2';

/**
 * Argon2id password hashing (BACKEND_PLAN_REVIEW.md §7.1 B1 row; plan §2.1).
 * Parameters follow the OWASP Argon2id recommendation (19 MiB, t=2, p=1).
 * B0 ships the strategy only — no login endpoint exists yet (B1).
 */
@Injectable()
export class PasswordService {
  private readonly hashOptions = {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  } as const;

  async hashPassword(plainPassword: string): Promise<string> {
    return hash(plainPassword, this.hashOptions);
  }

  /**
   * Returns false (never throws) for wrong passwords and for malformed or
   * foreign-format hashes, so callers cannot accidentally treat a verification
   * crash as a success.
   */
  async verifyPassword(plainPassword: string, storedHash: string): Promise<boolean> {
    try {
      return await verify(storedHash, plainPassword);
    } catch {
      return false;
    }
  }
}
