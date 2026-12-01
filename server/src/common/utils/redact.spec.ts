import { redactSecrets } from './redact';

describe('redactSecrets', () => {
  it('masks credentials embedded in connection URLs', () => {
    const input =
      'connect failed: postgresql://postgres:hunter2@127.0.0.1:5433/factory_erp_dev';
    const output = redactSecrets(input);
    expect(output).not.toContain('hunter2');
    expect(output).toContain('postgresql://***:***@127.0.0.1:5433');
  });

  it('masks password/secret/token key-value pairs', () => {
    const output = redactSecrets('password=hunter2 secret: s3cr3t token=abc123');
    expect(output).not.toContain('hunter2');
    expect(output).not.toContain('s3cr3t');
    expect(output).not.toContain('abc123');
    expect(output).toContain('password=***');
    expect(output).toContain('secret: ***');
    expect(output).toContain('token=***');
  });

  it('masks values inside quoted JSON-ish strings', () => {
    const output = redactSecrets('{"JWT_SECRET":"top-secret-value"}');
    expect(output).not.toContain('top-secret-value');
  });

  it('leaves ordinary text untouched', () => {
    expect(redactSecrets('validation failed for name')).toBe(
      'validation failed for name',
    );
  });
});
