import { PasswordService } from './password.service';

describe('PasswordService (Argon2id strategy)', () => {
  const service = new PasswordService();
  const password = 'correct horse battery staple';

  it('produces an Argon2id PHC-format hash that does not contain the password', async () => {
    const hash = await service.hashPassword(password);
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain(password);
  });

  it('verifies the correct password against its hash', async () => {
    const hash = await service.hashPassword(password);
    await expect(service.verifyPassword(password, hash)).resolves.toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await service.hashPassword(password);
    await expect(service.verifyPassword('wrong password', hash)).resolves.toBe(false);
  });

  it('returns false for malformed stored hashes instead of throwing', async () => {
    await expect(service.verifyPassword(password, 'not-a-hash')).resolves.toBe(false);
    await expect(service.verifyPassword(password, '')).resolves.toBe(false);
  });

  it('uses a random salt: the same password hashes differently each time', async () => {
    const first = await service.hashPassword(password);
    const second = await service.hashPassword(password);
    expect(first).not.toBe(second);
  });
});
