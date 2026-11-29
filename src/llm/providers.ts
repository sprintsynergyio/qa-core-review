// The two providers of the LLM review (SPEC.md Section 16.1): what a request to each looks
// like and where the text of the reply is. Plain `fetch`, no SDK. The key is only ever put in
// a request header.

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ProviderCall {
  model: string;
  key: string;
  system: string;
  turns: readonly ChatTurn[];
}

export interface Provider {
  id: 'anthropic' | 'openai';
  /** The environment variable that holds the key. */
  keyEnv: string;
  /** The environment variable that points the requests at a proxy. */
  baseEnv: string;
  defaultBase: string;
  /** The path of the endpoint, after the base URL. */
  path: string;
  headers(call: ProviderCall): Record<string, string>;
  body(call: ProviderCall): unknown;
  /** The text of a reply, or null when the reply has none. */
  text(reply: unknown): string | null;
}

/** Room for 10 findings, 10 missing cases and the tests of a long file. */
const MAX_REPLY_TOKENS = 8192;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The Anthropic Messages API: `POST <base>/v1/messages`. */
export const anthropic: Provider = {
  id: 'anthropic', keyEnv: 'ANTHROPIC_API_KEY', baseEnv: 'ANTHROPIC_BASE_URL', defaultBase: 'https://api.anthropic.com', path: '/v1/messages',
  headers: ({ key }) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01' }),
  body: ({ model, system, turns }) => ({ model, max_tokens: MAX_REPLY_TOKENS, system, messages: turns }),
  text(reply) {
    const blocks = isObject(reply) && Array.isArray(reply.content) ? reply.content : [];
    const texts = blocks.flatMap((block: unknown) => (isObject(block) && block.type === 'text' && typeof block.text === 'string' ? [block.text] : []));
    return texts.length > 0 ? texts.join('') : null;
  },
};

/** The OpenAI Chat Completions API, with a JSON reply: `POST <base>/chat/completions`. The base ends in /v1. */
export const openai: Provider = {
  id: 'openai', keyEnv: 'OPENAI_API_KEY', baseEnv: 'OPENAI_BASE_URL', defaultBase: 'https://api.openai.com/v1', path: '/chat/completions',
  headers: ({ key }) => ({ authorization: `Bearer ${key}` }),
  body: ({ model, system, turns }) => ({ model, messages: [{ role: 'system', content: system }, ...turns], response_format: { type: 'json_object' } }),
  text(reply) {
    const choice: unknown = isObject(reply) && Array.isArray(reply.choices) ? reply.choices[0] : null;
    const message = isObject(choice) ? choice.message : null;
    return isObject(message) && typeof message.content === 'string' ? message.content : null;
  },
};

export const PROVIDERS: Readonly<Record<Provider['id'], Provider>> = { anthropic, openai };

/**
 * The endpoint of a provider: its default, or the base URL from the environment. A base URL
 * must be https. Plain http is taken for this machine only (a local proxy), since the request
 * carries the key and the code. Throws with a message for the user.
 */
export function endpointOf(provider: Provider, env: NodeJS.ProcessEnv): URL {
  const base = env[provider.baseEnv]?.trim() || provider.defaultBase;
  let url: URL;
  try {
    url = new URL(base.replace(/\/+$/, '') + provider.path);
  } catch {
    throw new Error(`${provider.baseEnv} is not a URL`);
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error(`${provider.baseEnv} must start with https:// (http:// is allowed for localhost only)`);
  if (url.username !== '' || url.password !== '') throw new Error(`${provider.baseEnv} must not hold a user name or a password`);
  return url;
}
