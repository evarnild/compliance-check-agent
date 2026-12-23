// Turns a measurement into the lines a command prints and into the Markdown
// report (§3 spec, B13-B15 and B18).
import { CHARS_PER_TOKEN, costUsd, requests, usageLines, type Choice, type Spent, type Usage } from './model-catalog.ts';
import { averageScore, meetsTarget, recallAt5, reciprocalRank, TARGET_RECALL, TOP, winner, type Score } from './retrieval-metrics.ts';

export const STAGES = ['keyword', 'vector', 'merged', 'reranked'] as const;
export type Stage = (typeof STAGES)[number];

/** Where a passage stood in a stage, from 1, and its score there, if the stage gives one. */
export type Place = { place: number; score: number | null } | null;

export interface PassageResult {
  section: string;
  stages: Record<Stage, Place>;
}

export interface CaseResult {
  reference: string;
  /** Sections as "document: heading", which names a current section. */
  expected: string[];
  /** Each stage's whole list, best first. */
  stages: Record<Stage, string[]>;
  /** The route's first five; null when the route had failed. */
  passages: PassageResult[] | null;
}

export interface RouteResult {
  choice: Choice;
  cases: CaseResult[];
  seconds: number;
  /** An estimate: every text of the measured set, embedded once. */
  embeddingTokens: number;
  /** What this route's own reranking requests used. */
  reranking: Spent;
  /** Why the reranker gave up, and at which requirement; null when it did not. */
  failure: { reference: string; message: string } | null;
}

export interface Measurement {
  /** UTC, as ISO 8601. */
  at: string;
  promptVersion: string;
  /** The route the default and the environment give: the one the target holds. */
  configured: Choice;
  /** Whether every candidate was measured, and a winner is to be named. */
  compare: boolean;
  routes: RouteResult[];
  usage: Usage;
}

export const routeName = ({ embedding, reranker }: Choice) => `${embedding} + ${reranker}`;

export function stageScores(route: RouteResult): Record<Stage, Score> {
  const score = (stage: Stage) => averageScore(route.cases.map((c) => ({ ranked: c.stages[stage], expected: c.expected })));
  return { keyword: score('keyword'), vector: score('vector'), merged: score('merged'), reranked: score('reranked') };
}

/**
 * What "lowest price" means: what the route's models cost for the measured set
 * (§3 spec, B14). The embedding tokens are estimated, because a rerun embeds
 * nothing; the reranking tokens are the route's own, counted.
 */
export function routePrice({ choice, embeddingTokens, reranking }: RouteResult) {
  const embedding = costUsd(choice.embedding, { input: embeddingTokens, output: 0 });
  const own = costUsd(choice.reranker, reranking);
  return { embedding, reranking: own, total: embedding + own };
}

/**
 * The winner of a comparison, by recall@5, then MRR, then price (§3 spec, B14).
 * A failed route is no candidate; null when every route failed.
 */
export function winningRoute(routes: readonly RouteResult[]): RouteResult | null {
  const candidates = routes
    .filter((route) => !route.failure)
    .map((route) => ({ route, score: stageScores(route).reranked, price: routePrice(route).total }));
  return candidates.length ? winner(candidates).route : null;
}

const failedAt = ({ reference, message }: NonNullable<RouteResult['failure']>) => `failed at requirement ${reference}: ${message}`;

/** Whether the configured route meets the target (§3 spec, B15). */
export function targetResult({ routes, configured }: Measurement) {
  const route = routes.find((r) => routeName(r.choice) === routeName(configured));
  if (!route) throw new Error(`The configured route ${routeName(configured)} was not measured`);
  if (route.failure) {
    return { met: false, line: `Target not met: the configured route ${routeName(configured)} ${failedAt(route.failure)}` };
  }
  const scores = stageScores(route);
  const met = meetsTarget(scores.reranked.recall, scores.keyword.recall);
  const line =
    `Target ${met ? 'met' : 'missed'}: the configured route ${routeName(configured)} has recall@5 ${fixed(scores.reranked.recall)}` +
    ` (target ${TARGET_RECALL}, and not below keyword search alone, ${fixed(scores.keyword.recall)}).`;
  return { met, line };
}

const fixed = (value: number) => value.toFixed(3);

const stageLabel = (stage: Stage, { reranker }: Choice) =>
  stage === 'reranked' && reranker === 'none' ? 'reranked (off: the merged list)' : stage;

/** One moved section changes recall@5 by this much, at least and at most. */
function step(cases: readonly CaseResult[]): string {
  const sizes = cases.map((c) => c.expected.length);
  return `${fixed(1 / (Math.max(...sizes) * cases.length))} to ${fixed(1 / (Math.min(...sizes) * cases.length))}`;
}

function winnerLine(routes: readonly RouteResult[]): string {
  const best = winningRoute(routes);
  if (!best) return 'No winner: every route failed.';
  const score = stageScores(best).reranked;
  const reaches = meetsTarget(score.recall, stageScores(best).keyword.recall) ? 'reaches' : 'does not reach';
  return `Winner: ${routeName(best.choice)}, recall@5 ${fixed(score.recall)}, MRR ${fixed(score.mrr)}; it ${reaches} the target.`;
}

export function summaryLines(measurement: Measurement): string[] {
  const { routes, compare, usage } = measurement;
  const lines = routes.flatMap((route) => {
    const scores = stageScores(route);
    return [
      `${routeName(route.choice)} (${route.cases.length} cases, ${route.seconds.toFixed(1)} s)`,
      ...STAGES.map((s) =>
        s === 'reranked' && route.failure
          ? `  ${s}: ${failedAt(route.failure)}`
          : `  ${stageLabel(s, route.choice)}: recall@5 ${fixed(scores[s].recall)}, MRR ${fixed(scores[s].mrr)}`,
      ),
    ];
  });
  const failed = routes.filter((r) => r.failure).length;
  return [
    ...lines,
    ...(compare ? [winnerLine(routes)] : []),
    targetResult(measurement).line,
    ...(failed ? [`${failed} of ${routes.length} routes failed, so the command exits 1.`] : []),
    ...usageLines(usage),
  ];
}

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');

// Six places: a pass over this set costs fractions of a cent.
const dollars = (value: number) => `$${value.toFixed(6)}`;

function priceText(route: RouteResult): string {
  const price = routePrice(route);
  const { input, output, uncounted } = route.reranking;
  const text =
    `Price for the measured set: ${dollars(price.total)} = ${dollars(price.embedding)} to embed every text once ` +
    `(about ${route.embeddingTokens} tokens, estimated from their length at ${CHARS_PER_TOKEN} characters each) + ` +
    `${dollars(price.reranking)} for this route's own reranking (${input} input and ${output} output tokens).`;
  return uncounted ? `${text} ${requests(uncounted)} ${uncounted === 1 ? 'is' : 'are'} missing from this price.` : text;
}

function routeSection(route: RouteResult): string {
  const { failure } = route;
  const scores = stageScores(route);
  const stages = table(
    ['Stage', 'recall@5', 'MRR'],
    STAGES.map((s) =>
      s === 'reranked' && failure ? [s, 'failed', 'failed'] : [stageLabel(s, route.choice), fixed(scores[s].recall), fixed(scores[s].mrr)],
    ),
  );
  const note = failure ? `F${failedAt(failure).slice(1)}. Not scored, not priced, and not a candidate.` : priceText(route);
  const cases = table(
    ['Requirement', ...STAGES, 'Missed by the route'],
    route.cases.map((c) => {
      const top = c.stages.reranked.slice(0, TOP);
      const lost = failure ? 'failed' : c.expected.filter((section) => !top.includes(section)).join('; ') || '-';
      return [
        c.reference,
        ...STAGES.map((s) =>
          s === 'reranked' && failure
            ? 'failed'
            : `${fixed(recallAt5(c.stages[s], c.expected))} / ${fixed(reciprocalRank(c.stages[s], c.expected))}`,
        ),
        lost,
      ];
    }),
  );
  return `## ${routeName(route.choice)}\n\nTime: ${route.seconds.toFixed(1)} s. ${note}\n\n${stages}\n\nPer case, recall@5 / reciprocal rank:\n\n${cases}`;
}

const placed = (stage: Place) => (stage ? `${stage.place}${stage.score === null ? '' : ` (${stage.score.toFixed(4)})`}` : '-');

/**
 * The first five of each route, one table per case and embedding model: its
 * routes share keyword, vector and merged, which are written once (§3 spec, B13).
 */
function caseTable(routes: readonly RouteResult[], at: number): string {
  const found = routes.flatMap((r) => r.cases[at]!.passages ?? []);
  const sections = new Map(found.map((p) => [p.section, p.stages]));
  const rows = [...sections]
    .sort(([, a], [, b]) => a.merged!.place - b.merged!.place)
    .map(([section, stages]) => [
      section,
      placed(stages.keyword),
      placed(stages.vector),
      placed(stages.merged),
      ...routes.map((r) => {
        const passages = r.cases[at]!.passages;
        if (!passages) return 'failed';
        const own = passages.findIndex((p) => p.section === section);
        return own < 0 ? '-' : placed({ place: own + 1, score: passages[own]!.stages.reranked?.score ?? null });
      }),
    ]);
  return table(['Section', 'keyword', 'vector', 'merged', ...routes.map((r) => r.choice.reranker)], rows);
}

function firstFive(routes: readonly RouteResult[]): string {
  const embeddings = [...new Set(routes.map((r) => r.choice.embedding))];
  const tables = routes[0]!.cases.flatMap(({ reference }, at) =>
    embeddings.map((embedding) => {
      const own = routes.filter((r) => r.choice.embedding === embedding);
      return `### Requirement ${reference}, ${embedding}\n\n${caseTable(own, at)}`;
    }),
  );
  const how =
    'In the keyword, vector and merged columns: the place in that stage, with the score in brackets. A column named after a reranker ' +
    "holds the place among that route's first five, with the reranker's score where it gives one; - means not among them.";
  return ['## First five sections, per case', how, ...tables].join('\n\n');
}

export function renderReport(measurement: Measurement): string {
  const { at, promptVersion, configured, compare, routes, usage } = measurement;
  const cases = routes[0]!.cases;
  const head = [
    `# Retrieval measurement, ${at}`,
    `Configured route: ${routeName(configured)}. Reranking prompt: ${promptVersion}.`,
    `${cases.length} seed cases with expected sections. The set is small: one section found or missed moves recall@5 by ${step(cases)}, so a small difference between two routes means nothing.`,
    targetResult(measurement).line,
  ];
  if (compare) {
    const rows = routes.map((r) => {
      const score = stageScores(r).reranked;
      return r.failure
        ? [routeName(r.choice), 'failed', 'failed', '-']
        : [routeName(r.choice), fixed(score.recall), fixed(score.mrr), routePrice(r).total.toFixed(6)];
    });
    head.push(
      winnerLine(routes),
      'The winner has the highest recall@5, then MRR, then the lowest price: what its models cost for the measured set, that is, ' +
        "embedding every section text and measured paraphrase once, plus the route's own reranking requests. " +
        "Each route's section says how its price is made up.",
      table(['Route', 'recall@5', 'MRR', 'Price, $'], rows),
    );
  }
  const tokens = `## Tokens and cost\n\n${usageLines(usage).map((line) => `- ${line}`).join('\n')}`;
  return `${[...head, ...routes.map(routeSection), firstFive(routes), tokens].join('\n\n')}\n`;
}
