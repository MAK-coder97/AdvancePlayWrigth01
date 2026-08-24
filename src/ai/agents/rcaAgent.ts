/**
 * RCA agent — turns a failed Playwright test into a root-cause verdict.
 *
 * Called once per failure by CustomReporter (capped at 10 per run) and only
 * when `hasApiKey()` is true. If the LLM call fails or returns something
 * unparseable, we fall back to a heuristic verdict derived from the error
 * text so the AI Verdict tab is never blank for an analyzed failure.
 */
import { callLlm, extractJson } from '../config/providers';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type Priority = 'P0' | 'P1' | 'P2' | 'P3';

export interface RcaVerdict {
    /** Rendered as a CSS class (`sev-critical`, `sev-high`, ...). */
    severity: Severity;
    priority: Priority;
    rootCause: string;
    /** Concrete, actionable fixes. Rendered as an <ul>. */
    fixes: string[];
}

export interface FailureInput {
    title: string;
    file: string;
    error: string;
    stack?: string;
}

const SYSTEM_PROMPT = [
    'You are a senior test automation engineer triaging Playwright failures.',
    'Classify the failure, name the most likely root cause, and give concrete fixes.',
    'Judge from the evidence given; say so plainly when the error is inconclusive.',
].join(' ');

const VERDICT_SCHEMA = {
    type: 'object',
    properties: {
        severity: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
        priority: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3'] },
        rootCause: { type: 'string' },
        fixes: { type: 'array', items: { type: 'string' } },
    },
    required: ['severity', 'priority', 'rootCause', 'fixes'],
    additionalProperties: false,
};

/** Trim a stack trace so we don't ship the whole thing to the model. */
function truncate(text: string, max: number): string {
    return text.length > max ? `${text.slice(0, max)}\n...[truncated]` : text;
}

function buildPrompt(input: FailureInput): string {
    return [
        `Test: ${input.title}`,
        `Location: ${input.file}`,
        '',
        'Error:',
        truncate(input.error, 2000),
        input.stack ? `\nStack trace:\n${truncate(input.stack, 3000)}` : '',
        '',
        'Return the severity, priority, one-paragraph root cause, and 2-4 fixes.',
    ].join('\n');
}

/**
 * Offline classifier used when the LLM is unavailable or returns garbage.
 * Pattern-matches the common Playwright failure shapes.
 */
export function heuristicVerdict(input: FailureInput): RcaVerdict {
    const err = `${input.error} ${input.stack ?? ''}`.toLowerCase();

    if (err.includes('timeout') && err.includes('waiting for locator')) {
        return {
            severity: 'High',
            priority: 'P1',
            rootCause:
                'A locator never reached the expected state before the timeout — the element is missing, hidden, or rendered later than the test assumes.',
            fixes: [
                'Verify the selector still matches the current DOM.',
                'Wait on an explicit state (toBeVisible / toBeEnabled) instead of a fixed delay.',
                'Check whether a prior step (login, navigation) silently failed.',
            ],
        };
    }
    if (err.includes('expect(') || err.includes('toequal') || err.includes('tohave')) {
        return {
            severity: 'Medium',
            priority: 'P2',
            rootCause: 'An assertion compared actual against expected and they differed.',
            fixes: [
                'Compare the actual vs expected values in the error output.',
                'Confirm the test data and environment match what the assertion expects.',
            ],
        };
    }
    if (err.includes('net::') || err.includes('econnrefused') || err.includes('navigation')) {
        return {
            severity: 'Critical',
            priority: 'P0',
            rootCause: 'The browser could not reach the application under test.',
            fixes: [
                'Confirm baseURL / TTA_ENV points at a reachable environment.',
                'Check the app is deployed and responding before the suite runs.',
            ],
        };
    }
    return {
        severity: 'Medium',
        priority: 'P2',
        rootCause: input.error.split('\n')[0] || 'Unclassified failure.',
        fixes: ['Reproduce locally with --headed --debug to observe the failing step.'],
    };
}

/** Coerce whatever the model returned into a well-formed verdict. */
function normalize(raw: Partial<RcaVerdict> | undefined, input: FailureInput): RcaVerdict {
    if (!raw || typeof raw.rootCause !== 'string' || raw.rootCause.trim() === '') {
        return heuristicVerdict(input);
    }
    const severities: Severity[] = ['Critical', 'High', 'Medium', 'Low'];
    const priorities: Priority[] = ['P0', 'P1', 'P2', 'P3'];
    return {
        severity: severities.includes(raw.severity as Severity)
            ? (raw.severity as Severity)
            : 'Medium',
        priority: priorities.includes(raw.priority as Priority)
            ? (raw.priority as Priority)
            : 'P2',
        rootCause: raw.rootCause.trim(),
        fixes: Array.isArray(raw.fixes)
            ? raw.fixes.filter((f): f is string => typeof f === 'string' && f.trim() !== '')
            : [],
    };
}

export async function analyzeFailure(input: FailureInput): Promise<RcaVerdict> {
    try {
        const reply = await callLlm(buildPrompt(input), {
            system: SYSTEM_PROMPT,
            schema: VERDICT_SCHEMA,
            effort: 'low',
            maxTokens: 2048,
        });
        return normalize(extractJson<RcaVerdict>(reply), input);
    } catch {
        return heuristicVerdict(input);
    }
}

export default analyzeFailure;
