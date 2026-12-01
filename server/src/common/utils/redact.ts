/**
 * Removes credential material from free-form text before it reaches logs or
 * error payloads (PRD NFR-006: logs without secrets).
 *
 * Patterns handled:
 *  - URL credentials: scheme://user:password@host -> scheme://***:***@host
 *  - JSON-ish: "JWT_SECRET":"top-secret-value" -> "JWT_SECRET":"***"
 *  - Key/value pairs: password=..., secret: "...", token=...
 */
const REDACTION_PATTERNS: Array<[RegExp, string]> = [
  // URL credentials: scheme://user:password@host -> scheme://***:***@host
  [/([a-z][a-z0-9+.-]*:\/\/)[^\s/:@]+:[^\s@]+@/gi, '$1***:***@'],
  // JSON-ish: key contains a secret word, e.g. "JWT_SECRET":"top-secret-value"
  // -> "JWT_SECRET":"***"
  [
    /"(?=[^"]*(?:password|passwd|secret|token|api[_-]?key|authorization))([^"]*)"\s*:\s*"[^"]*"/gi,
    '"$1":"***',
  ],
  // Key/value: key=..., key: "...", key: '...', key: value
  [
    /((?:password|passwd|secret|token|api[_-]?key|authorization)\s*[=:]\s*)("|')?([^\s"',;&;}]+)\2/gi,
    '$1$2***$2',
  ],
];

export function redactSecrets(input: string): string {
  return REDACTION_PATTERNS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    input,
  );
}
