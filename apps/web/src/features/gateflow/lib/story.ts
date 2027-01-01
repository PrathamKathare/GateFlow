export interface StoryNode {
  label: string;
  detail: string;
}

export const NODES: StoryNode[] = [
  {
    label: 'Clients',
    detail: 'Applications call one address and send their API key with each request.',
  },
  {
    label: 'Nginx',
    detail:
      'Hands requests to the gateways in turn. It never retries on a second one, which could count a request twice.',
  },
  {
    label: 'Gateway 1',
    detail: 'Checks the key, picks the policy, asks Redis, then streams the request upstream.',
  },
  { label: 'Gateway 2', detail: 'Identical to the others and keeps no counters of its own.' },
  { label: 'Gateway 3', detail: 'Add or remove instances and the limit stays the same.' },
  {
    label: 'Redis',
    detail: 'Holds every counter. A Lua script reads, decides and writes without interruption.',
  },
  { label: 'Upstream API', detail: 'Your service. It only sees requests that passed the gate.' },
];

export const EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [1, 3],
  [1, 4],
  [2, 6],
  [3, 6],
  [4, 6],
  [2, 5],
  [3, 5],
  [4, 5],
];

export const isRedisEdge = ([, to]: [number, number]) => to === 5;

type Points = [number, number][];

/** Node positions for each chapter on a wide screen (viewBox 880 × 440). */
export const WIDE: Points[] = [
  [
    [70, 190],
    [230, 190],
    [440, 70],
    [440, 190],
    [440, 310],
    [640, 390],
    [790, 190],
  ],
  [
    [70, 110],
    [190, 110],
    [310, 60],
    [440, 140],
    [570, 60],
    [440, 340],
    [790, 110],
  ],
  [
    [70, 140],
    [230, 140],
    [420, 50],
    [420, 140],
    [420, 230],
    [640, 370],
    [790, 140],
  ],
];

/** One upright layout for narrow screens (viewBox 360 × 440). */
export const NARROW: Points = [
  [180, 30],
  [180, 110],
  [60, 205],
  [180, 205],
  [300, 205],
  [80, 340],
  [280, 340],
];

export const CHAPTERS = [
  {
    title: 'Many gateways.',
    text: 'Nginx spreads requests across three instances, so no single process carries the traffic.',
  },
  {
    title: 'One shared limit.',
    text: 'Each gateway runs an atomic Lua script in Redis. Whichever one a request lands on, it counts against the same limit.',
  },
  {
    title: 'When Redis goes dark.',
    text: 'Each API chooses what happens next: refuse requests, or let them through uncounted.',
  },
];
