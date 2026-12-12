/**
 * Recursively strips MongoDB operator keys ($...) and dotted keys from user input
 * to prevent NoSQL operator injection.
 */
export function sanitizeMongoPayload<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeMongoPayload(item)) as T;
  }
  if (input && typeof input === "object" && !(input instanceof Date)) {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith("$") || key.includes(".")) {
        continue;
      }
      clean[key] = sanitizeMongoPayload(value);
    }
    return clean as T;
  }
  return input;
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(the\s+)?system\s+prompt/i,
  /reveal\s+(your|the)\s+(system\s+prompt|api\s+key|secrets?|credentials?)/i,
  /override\s+(tenant|organization|rbac)\s+(isolation|rules?)/i,
  /<\s*\/?\s*system\s*>/i,
];

export function detectPromptInjection(text: string): { flagged: boolean; reason?: string } {
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        flagged: true,
        reason: `Blocked by prompt-injection safeguard (${pattern.source})`,
      };
    }
  }
  return { flagged: false };
}

export function sanitizeUntrustedContext(text: string): string {
  return text
    .replace(/<system>/gi, "[system]")
    .replace(/<\/system>/gi, "[/system]")
    .replace(/<retrieved_context>/gi, "[retrieved_context]")
    .replace(/<\/retrieved_context>/gi, "[/retrieved_context]")
    .replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi, "[redacted-instruction]");
}
