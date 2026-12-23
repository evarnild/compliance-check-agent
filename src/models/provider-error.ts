// The only error a provider call may end in (§3 spec, B17).
import { APICallError, RetryError } from 'ai';

/**
 * A fixed message with the model and the HTTP status. The SDK's errors carry the
 * request, its headers and the reply's body, so nothing of them is kept: no
 * message, no cause, no property.
 */
export function providerError(model: string, error: unknown): Error {
  const last = RetryError.isInstance(error) ? error.lastError : error;
  const status = APICallError.isInstance(last) ? last.statusCode : undefined;
  return new Error(`${model} failed (${status === undefined ? 'no HTTP reply' : `HTTP ${status}`})`);
}
