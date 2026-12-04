import { decrypt } from "./crypto";
import { apiKeyLast4, decodeCredentials, type IyzicoCredentials } from "./iyzico";
import { keyLast4 } from "./stripe";

/**
 * The last four characters of a creator's saved Stripe key, for display. The key is decrypted on the server only;
 * the full key never leaves it. Null when no key is saved or it can't be read.
 */
export function storedStripeKeyLast4(encrypted: string | null): string | null {
  if (!encrypted) return null;
  try {
    return keyLast4(decrypt(encrypted));
  } catch {
    return null;
  }
}

/** A creator's saved iyzico keys, decrypted on the server only. Null when none are saved or they can't be read. */
export function readIyzicoCredentials(encrypted: string | null): IyzicoCredentials | null {
  if (!encrypted) return null;
  try {
    return decodeCredentials(decrypt(encrypted));
  } catch {
    return null;
  }
}

/** The last four characters of the saved iyzico API key, for display. */
export function storedIyzicoKeyLast4(encrypted: string | null): string | null {
  const creds = readIyzicoCredentials(encrypted);
  return creds ? apiKeyLast4(creds.apiKey) : null;
}
