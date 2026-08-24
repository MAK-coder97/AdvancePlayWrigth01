/**
 * Flaky test analyzer — diffs this build's per-test statuses against the
 * previous build's snapshot.
 *
 * The diff itself is pure and always runs. The optional one-paragraph summary
 * is the only part that needs an LLM; when no key is set the result simply
 * carries no summary.
 */
import { callLlm } from '../config/providers';

export type TestStatus = 'passed' | 'failed' | 'skipped' | 'timedOut';

/** One run's statuses, keyed by full test title. Persisted to reports/runs/. */
export interface BuildSummary {
    runId: string;
    tests: Record<string, TestStatus>;
}

export interface FlakyResult {
    /** Tests whose status flipped between the two builds. */
    flaky: string[];
    /** Tests failing in the latest build (regardless of the previous one). */
    failing: string[];
    counts: {
        flaky: number;
        failing: number;
        /** Tests present in the latest build. */
        total: number;
    };
    /** LLM-written summary. Absent when no API key is configured. */
    summary?: string;
}

const SYSTEM_PROMPT =
    'You are a test automation analyst. Summarise build-over-build test instability in one short paragraph.';

function isFailure(status: TestStatus): boolean {
    return status === 'failed' || status === 'timedOut';
}

/**
 * A test is flaky when it exists in both builds and its pass/fail verdict
 * changed. Skips are ignored — they carry no signal about stability.
 */
function diffBuilds(prev: BuildSummary, curr: BuildSummary): { flaky: string[]; failing: string[] } {
    const flaky: string[] = [];
    const failing: string[] = [];

    for (const [title, currStatus] of Object.entries(curr.tests)) {
        if (isFailure(currStatus)) failing.push(title);

        const prevStatus = prev.tests[title];
        if (prevStatus === undefined) continue;
        if (prevStatus === 'skipped' || currStatus === 'skipped') continue;
        if (isFailure(prevStatus) !== isFailure(currStatus)) flaky.push(title);
    }

    return { flaky: flaky.sort(), failing: failing.sort() };
}

async function summarize(
    prev: BuildSummary,
    curr: BuildSummary,
    flaky: string[],
    failing: string[],
): Promise<string | undefined> {
    const prompt = [
        `Previous build: ${prev.runId}`,
        `Current build: ${curr.runId}`,
        `Total tests in current build: ${Object.keys(curr.tests).length}`,
        `Tests that flipped status: ${flaky.length ? flaky.join(', ') : 'none'}`,
        `Tests failing now: ${failing.length ? failing.join(', ') : 'none'}`,
        '',
        'In one short paragraph, say whether this suite looks stable and what to look at first.',
    ].join('\n');

    try {
        const reply = await callLlm(prompt, {
            system: SYSTEM_PROMPT,
            effort: 'low',
            maxTokens: 1024,
        });
        return reply || undefined;
    } catch {
        return undefined;
    }
}

export async function analyzeFlaky(
    prev: BuildSummary,
    curr: BuildSummary,
    useLlm: boolean,
): Promise<FlakyResult> {
    const { flaky, failing } = diffBuilds(prev, curr);

    const result: FlakyResult = {
        flaky,
        failing,
        counts: {
            flaky: flaky.length,
            failing: failing.length,
            total: Object.keys(curr.tests).length,
        },
    };

    if (useLlm) {
        result.summary = await summarize(prev, curr, flaky, failing);
    }

    return result;
}

export default analyzeFlaky;
