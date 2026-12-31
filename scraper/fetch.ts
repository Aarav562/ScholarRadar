import robotsParser from 'robots-parser';
import { htmlToText } from './text.ts';

export const USER_AGENT = 'ScholarshipIndexBot/0.1';
const MAX_BYTES = 5_000_000;
const TIMEOUT_MS = 20_000;
const MIN_GAP_MS = 2_000;

/** The site does not want this page read by bots. It must be checked by hand. */
export class BlockedError extends Error {}

type Robots = { isAllowed(url: string, agent?: string): boolean | undefined; getCrawlDelay(agent?: string): number | undefined };
const robotsByOrigin = new Map<string, Promise<Robots>>();
const queueByOrigin = new Map<string, Promise<unknown>>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const request = (url: string) =>
  fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: 'follow',
  });

async function loadRobots(origin: string): Promise<Robots> {
  const url = `${origin}/robots.txt`;
  const response = await request(url);
  if (response.status === 401 || response.status === 403) throw new BlockedError('robots.txt refused access');
  if (response.status >= 500) throw new Error(`robots.txt returned ${response.status}`);
  const isText = !(response.headers.get('content-type') ?? '').includes('html');
  const body = response.ok && isText ? await response.text() : '';
  return (robotsParser as unknown as (url: string, body: string) => Robots)(url, body);
}

async function assertAllowed(url: string): Promise<number> {
  const { origin } = new URL(url);
  let robots = robotsByOrigin.get(origin);
  if (!robots) robotsByOrigin.set(origin, (robots = loadRobots(origin)));
  const rules = await robots;
  if (rules.isAllowed(url, USER_AGENT) === false) throw new BlockedError('robots.txt disallows this page');
  return Math.max(MIN_GAP_MS, (rules.getCrawlDelay(USER_AGENT) ?? 0) * 1000);
}

async function readLimited(response: Response): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('page is too large');
    chunks.push(chunk);
  }
  const charset = /charset=["']?([\w-]+)/i.exec(response.headers.get('content-type') ?? '')?.[1] ?? 'utf-8';
  return new TextDecoder(charset).decode(Buffer.concat(chunks));
}

async function load(url: string): Promise<string> {
  const gap = await assertAllowed(url);
  try {
    const response = await request(url);
    if ([401, 403, 429].includes(response.status)) throw new BlockedError(`site returned ${response.status}`);
    if (!response.ok) throw new Error(`site returned ${response.status}`);
    if (response.url !== url) await assertAllowed(response.url);
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('html')) throw new Error(`not an HTML page (${type || 'no content type'})`);
    return htmlToText(await readLimited(response));
  } finally {
    await sleep(gap);
  }
}

/** Page text. Requests to the same site run one after another, with a pause between them. */
export function fetchPage(url: string): Promise<string> {
  const { origin } = new URL(url);
  const turn = (queueByOrigin.get(origin) ?? Promise.resolve()).then(() => load(url));
  queueByOrigin.set(origin, turn.catch(() => undefined));
  return turn;
}
