/**
 * LLM gateway configuration for the TTA reporter's AI agents.
 *
 * The reporter degrades gracefully: when no API key is present, `hasApiKey()`
 * returns false and the RCA agent is skipped entirely (the flaky analyzer
 * still runs its pure build-vs-build diff).
 *
 * Talks to the Anthropic Messages API over global `fetch` so the framework
 * picks up no extra npm dependency. Requires Node 18+ (Playwright already
 * requires newer).
 */

/** Anthropic Messages API endpoint. */
const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

/** Wire version header required on every Messages API request. */
const ANTHROPIC_VERSION = '2023-06-01';

/** Default model. Override with LLM_MODEL in .env. */
const DEFAULT_MODEL = 'claude-opus-5';

/** Per-call ceiling. Thinking is on by default on Opus 5, so leave headroom. */
const DEFAULT_MAX_TOKENS = 4096;

/** How long a single LLM call may take before we give up on it. */
const REQUEST_TIMEOUT_MS = 45_000;

export interface LlmOptions {
    /** System prompt — sets the agent's role. */
    system?: string;
    /** JSON Schema. When set, the reply is constrained to match it. */
    schema?: Record<string, unknown>;
    /** Reasoning depth: low | medium | high | xhigh | max. */
    effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
    maxTokens?: number;
}

/** The API key, if one is configured. */
export function getApiKey(): string | undefined {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    return key ? key : undefined;
}

/**
 * True when an LLM API key is available.
 * The reporter calls this before attempting any AI work.
 */
export function hasApiKey(): boolean {
    return getApiKey() !== undefined;
}

export function getModel(): string {
    return process.env.LLM_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Single-turn completion. Returns the assistant's text reply.
 * Throws on transport errors, non-2xx responses, or a missing key —
 * callers are expected to catch and fall back.
 */
export async function callLlm(prompt: string, options: LlmOptions = {}): Promise<string> {
    const apiKey = getApiKey();
    if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY is not set.');
    }

    const body: Record<string, unknown> = {
        model: getModel(),
        max_tokens: options.maxTokens ?? DEFAULT_MAX_TOKENS,
        messages: [{ role: 'user', content: prompt }],
    };
    if (options.system) body.system = options.system;

    const outputConfig: Record<string, unknown> = {};
    if (options.effort) outputConfig.effort = options.effort;
    if (options.schema) {
        outputConfig.format = { type: 'json_schema', schema: options.schema };
    }
    if (Object.keys(outputConfig).length > 0) body.output_config = outputConfig;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const res = await fetch(ANTHROPIC_API_URL, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': ANTHROPIC_VERSION,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
        });

        if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw new Error(`LLM request failed (${res.status}): ${detail.slice(0, 300)}`);
        }

        const json = (await res.json()) as {
            stop_reason?: string;
            content?: { type: string; text?: string }[];
        };

        // Safety classifiers can decline a request; content is then empty.
        if (json.stop_reason === 'refusal') {
            throw new Error('LLM declined the request (stop_reason: refusal).');
        }

        return (json.content ?? [])
            .filter((b) => b.type === 'text' && typeof b.text === 'string')
            .map((b) => b.text as string)
            .join('')
            .trim();
    } finally {
        clearTimeout(timer);
    }
}

/** Pull the first JSON object out of a reply that may be fenced or prefixed. */
export function extractJson<T>(raw: string): T | undefined {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    const candidate = (fenced ? fenced[1] : raw).trim();
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start === -1 || end <= start) return undefined;
    try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
    } catch {
        return undefined;
    }
}
