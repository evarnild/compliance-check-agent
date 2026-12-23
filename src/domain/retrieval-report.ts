// Turns a measurement into the lines a command prints and into the Markdown
// report (§3 spec, B13-B15 and B18).
import { listPrice, usageLines, type Choice, type Usage } from './model-catalog.ts';
import { averageScore, meetsTarget, recallAt5, reciprocalRank, TARGET_RECALL, TOP, winner, type Score } from './retrieval-metrics.ts';

export const STAGES = ['keyword', 'vector', 'merged', 'reranked'] as const;
export type Stage = (typeof STAGES)[number];

export interface CaseResult {
  reference: string;
  /** Sections as "document: heading", which names a current section. */
  expected: string[];
  /** Each stage's whole list, best first. */
  stages: Record<Stage, string[]>;
}

export interface RouteResult {
  choice: Choice;
  cases: CaseResult[];
  seconds: number;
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

/** The winner of a comparison, by recall@5, then MRR, then price (§3 spec, B14). */
export function winningRoute(routes: readonly RouteResult[]): RouteResult {
  return winner(routes.map((route) => ({ route, score: stageScores(route).reranked, price: listPrice(route.choice) }))).route;
}

/** Whether the configured route meets the target (§3 spec, B15). */
export function targetResult({ routes, configured }: Measurement) {
  const route = routes.find((r) => routeName(r.choice) === routeName(configured));
  if (!route) throw new Error(`The configured route ${routeName(configured)} was not measured`);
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
      ...STAGES.map((s) => `  ${stageLabel(s, route.choice)}: recall@5 ${fixed(scores[s].recall)}, MRR ${fixed(scores[s].mrr)}`),
    ];
  });
  return [...lines, ...(compare ? [winnerLine(routes)] : []), targetResult(measurement).line, ...usageLines(usage)];
}

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');

function routeSection(route: RouteResult): string {
  const scores = stageScores(route);
  const stages = table(
    ['Stage', 'recall@5', 'MRR'],
    STAGES.map((s) => [stageLabel(s, route.choice), fixed(scores[s].recall), fixed(scores[s].mrr)]),
  );
  const cases = table(
    ['Requirement', ...STAGES, 'Missed by the route'],
    route.cases.map((c) => {
      const top = c.stages.reranked.slice(0, TOP);
      return [
        c.reference,
        ...STAGES.map((s) => `${fixed(recallAt5(c.stages[s], c.expected))} / ${fixed(reciprocalRank(c.stages[s], c.expected))}`),
        c.expected.filter((section) => !top.includes(section)).join('; ') || '-',
      ];
    }),
  );
  return `## ${routeName(route.choice)}\n\nTime: ${route.seconds.toFixed(1)} s.\n\n${stages}\n\nPer case, recall@5 / reciprocal rank:\n\n${cases}`;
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
      return [routeName(r.choice), fixed(score.recall), fixed(score.mrr), listPrice(r.choice).toFixed(2)];
    });
    head.push(
      winnerLine(routes),
      'The winner has the highest recall@5, then MRR, then the lowest price: the list prices per million tokens of its models, added up.',
      table(['Route', 'recall@5', 'MRR', 'List price, $'], rows),
    );
  }
  const tokens = `## Tokens and cost\n\n${usageLines(usage).map((line) => `- ${line}`).join('\n')}`;
  return `${[...head, ...routes.map(routeSection), tokens].join('\n\n')}\n`;
}
