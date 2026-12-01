export const PACKAGE_NAME = '@oxog/utils';
export const PACKAGE_SHORT_NAME = 'utils';
export const GITHUB_REPO = 'ersinkoc/Utils';
export const NPM_PACKAGE = '@oxog/utils';
export const VERSION = '1.1.0';
export const DESCRIPTION = 'Zero-dependency, type-safe utility functions for Node.js backends';
export const DOMAIN = 'utils.oxog.dev';
export const AUTHOR = 'Ersin KOC';
export const AUTHOR_GITHUB = 'https://github.com/ersinkoc';

export const NAV_ITEMS = [
  { label: 'Docs', href: '/docs' },
  { label: 'API', href: '/api' },
  { label: 'Examples', href: '/examples' },
  { label: 'Plugins', href: '/plugins' },
];

export const DOCS_NAV = [
  {
    title: 'Getting Started',
    items: [
      { label: 'Introduction', href: '/docs/introduction' },
      { label: 'Installation', href: '/docs/installation' },
      { label: 'Quick Start', href: '/docs/quick-start' },
    ],
  },
  {
    title: 'Core Utilities',
    items: [
      { label: 'Object Utilities', href: '/api#object-utilities' },
      { label: 'Array Utilities', href: '/api#array-utilities' },
      { label: 'String Utilities', href: '/api#string-utilities' },
    ],
  },
  {
    title: 'Plugins',
    items: [
      { label: 'Deep Operations', href: '/plugins#deep' },
      { label: 'Async Utilities', href: '/plugins#async' },
      { label: 'Type Guards', href: '/plugins#guard' },
      { label: 'Transform', href: '/plugins#transform' },
      { label: 'Kernel', href: '/plugins#kernel' },
    ],
  },
];

export const FEATURES = [
  {
    icon: 'Package',
    title: 'Zero Dependencies',
    description: 'No runtime dependencies. Lightweight and secure.',
  },
  {
    icon: 'Shield',
    title: 'Type-Safe',
    description: 'Written in TypeScript with declarations for ESM and CommonJS, plus narrowing type guards.',
  },
  {
    icon: 'TreeDeciduous',
    title: 'Tree-Shakeable',
    description: 'Side-effect-free ESM with separate entry points for the optional plugins.',
  },
  {
    icon: 'Lock',
    title: 'Secure',
    description: 'Path and merge helpers reject or skip __proto__, constructor and prototype keys.',
  },
  {
    icon: 'Zap',
    title: 'Immutable by Default',
    description: 'set(), merge() and the deep helpers return new objects; setMut() is the explicit mutable variant.',
  },
  {
    icon: 'TestTube',
    title: 'Well-Tested',
    description: '336 tests with 100% line and 98.9% branch coverage (v1.1.0).',
  },
];

export const STATS = [
  { label: 'Zero', sublabel: 'Dependencies' },
  { label: '336', sublabel: 'Tests' },
  { label: '100%', sublabel: 'Line Coverage' },
  { label: '100%', sublabel: 'TypeScript' },
];
