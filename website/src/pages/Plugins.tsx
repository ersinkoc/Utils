import { Sidebar } from '@/components/layout/Sidebar';
import { CodeBlock } from '@/components/code/CodeBlock';

const deepPluginCode = `import { cloneDeep, mergeDeep, isEqual, diff } from '@oxog/utils/deep';

// Deep clone with circular reference support
const original: { name: string; self?: unknown } = { name: 'Alice' };
original.self = original; // circular reference
const cloned = cloneDeep(original);
cloned.self === cloned; // => true

// Deep merge (skips __proto__, constructor and prototype keys)
const config = mergeDeep({ a: { b: { c: 1 } } }, { a: { b: { d: 2 } } });
// => { a: { b: { c: 1, d: 2 } } }

// Deep equality comparison
isEqual({ a: [1, 2] }, { a: [1, 2] }); // => true
isEqual(new Map([['k', 1]]), new Map([['k', 1]])); // => true

// Differences between two objects (nested value changes are reported as nested maps)
const changes = diff({ user: { name: 'Ann', age: 30 } }, { user: { name: 'Ann', age: 31 }, role: 'admin' });
// => { changed: { user: { age: { from: 30, to: 31 } } }, added: { role: 'admin' }, removed: {} }

// Each changed entry is a { from, to } change or a nested map: narrow before reading it
const user = changes.changed.user;
if (!('from' in user && 'to' in user)) {
  user.age; // => { from: 30, to: 31 }
}`;

const asyncPluginCode = `import { debounce, throttle, retry, sleep, timeout } from '@oxog/utils/async';

const fetchStatus = async () => {
  const response = await fetch('https://api.example.com/status');
  return response.json();
};

// Debounce with leading/trailing/maxWait options
const search = debounce((query: string) => console.log('search', query), 300, { leading: true });
search('a'); // runs immediately (leading edge)
search.cancel(); // drop any pending trailing call

// Throttle API calls
const update = throttle(() => fetchStatus(), 1000);

// Retry with backoff
const result = await retry({
  fn: fetchStatus,
  attempts: 3,
  delay: 1000,
  backoff: 'exponential',
});

// Add a timeout to any promise (rejects with TimeoutError)
const data = await timeout(fetchStatus(), 5000);

// Sleep utility
await sleep(1000);`;

const guardPluginCode = `import { isEmpty, isNil, isPlainObject, isString, isNumber, isDate } from '@oxog/utils/guard';

// Check if a collection (array, object, Map, Set) is empty
isEmpty([]); // => true
isEmpty({}); // => true
isEmpty(new Map()); // => true
isEmpty([1]); // => false
// Strings are not collections
isEmpty(''); // => false

// Check for null/undefined
isNil(null); // => true
isNil(undefined); // => true
isNil(0); // => false

isPlainObject({ a: 1 }); // => true
isPlainObject(new Date()); // => false
isNumber(NaN); // => false
isDate(new Date('invalid')); // => false

// Type guards narrow the type
function describe(value: unknown): string {
  if (isString(value)) {
    return value.toUpperCase(); // value: string
  }
  if (isNumber(value)) {
    return value.toFixed(2); // value: number (never NaN)
  }
  return 'other';
}

describe('ok'); // => 'OK'
describe(3); // => '3.00'`;

const transformPluginCode = `import { mapKeys, mapValues, invert, compose, pipe, flip } from '@oxog/utils/transform';
import { snakeCase } from '@oxog/utils';

// Transform object keys
const obj = { firstName: 'John', lastName: 'Doe' };
const snaked = mapKeys(obj, (key) => snakeCase(String(key)));
// => { first_name: 'John', last_name: 'Doe' }

// Transform object values
const prices = { apple: 10, banana: 20 };
const doubled = mapValues(prices, (v) => v * 2); // => { apple: 20, banana: 40 }

// Invert keys and values
invert({ a: 1, b: 2 }); // => { 1: 'a', 2: 'b' }

// Function composition (right-to-left)
const trim = (s: string) => s.trim();
const upper = (s: string) => s.toUpperCase();
const exclaim = (s: string) => \`\${s}!\`;

const shout = compose<string>(exclaim, upper, trim);
shout('  hello '); // => 'HELLO!'

// Pipeline (left-to-right)
const shout2 = pipe<string>(trim, upper, exclaim);
shout2('  hello '); // => 'HELLO!'

// Flip the first two arguments
const divide = (a: number, b: number) => a / b;
flip(divide)(2, 10); // => 5`;

const kernelPluginCode = `import { Kernel, type Plugin, type PluginState } from '@oxog/utils';

// Define your application context
interface AppContext {
  db: { connect(): Promise<void>; close(): Promise<void> };
  log: string[];
}

const db = {
  connect: async () => {},
  close: async () => {},
};

// Create kernel with initial context
const kernel = new Kernel<AppContext>({ context: { db, log: [] } });

// Define a plugin
const databasePlugin: Plugin<AppContext> = {
  name: 'database',
  version: '1.0.0',
  install(k) {
    // Called immediately when registered
  },
  async onInit(ctx) {
    // Called during kernel.init() - can be async
    await ctx.db.connect();
    ctx.log.push('database ready');
  },
  async onDestroy() {
    // Called on unregister/destroy - clean up resources
    await db.close();
  },
  onError(error) {
    // Called when this plugin's onInit fails
    console.error(error);
  },
};

const auditPlugin: Plugin<AppContext> = {
  name: 'audit',
  version: '1.0.0',
  dependencies: ['database'], // initialized after "database"
  install() {},
  onInit(ctx) {
    ctx.log.push('audit ready');
  },
};

// Register dependencies first, then initialize (onInit runs in dependency order)
kernel.register(databasePlugin);
kernel.register(auditPlugin);
await kernel.init();
kernel.getContext().log; // => ['database ready', 'audit ready']

// Check plugin state
const state: PluginState | undefined = kernel.getPluginState('database'); // => 'active'

// Kernel events
kernel.on('user:login', (name: string) => console.log(\`\${name} logged in\`));
kernel.emit('user:login', 'ersin');

// Scoped event bus for a plugin (listeners are removed when it is unregistered)
const bus = kernel.getScopedEventBus('audit');
bus?.on('user:login', (name: string) => console.log(\`audit: \${name}\`));

// Cleanup
await kernel.unregister('audit'); // async, calls onDestroy
await kernel.destroy(); // destroys all remaining plugins
kernel.getState(); // => 'destroyed'`;

const plugins = [
  {
    id: 'deep',
    name: 'Deep Operations',
    import: '@oxog/utils/deep',
    description: 'Deep clone, merge, equality comparison and diff, with circular reference support.',
    code: deepPluginCode,
  },
  {
    id: 'async',
    name: 'Async Utilities',
    import: '@oxog/utils/async',
    description: 'Debounce, throttle, retry with backoff, timeout and sleep.',
    code: asyncPluginCode,
  },
  {
    id: 'guard',
    name: 'Type Guards',
    import: '@oxog/utils/guard',
    description: 'Runtime type checks that narrow types in TypeScript.',
    code: guardPluginCode,
  },
  {
    id: 'transform',
    name: 'Transform Utilities',
    import: '@oxog/utils/transform',
    description: 'Object and function transformation utilities including composition and pipeline.',
    code: transformPluginCode,
  },
  {
    id: 'kernel',
    name: 'Kernel (Plugin System)',
    import: '@oxog/utils',
    description: 'Micro-kernel for building extensible applications with plugin lifecycle management, dependency resolution, scoped events, and automatic cleanup.',
    code: kernelPluginCode,
  },
];

export default function Plugins() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex gap-8">
        <Sidebar />

        <div className="flex-1 min-w-0">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2">Plugins</h1>
            <p className="text-xl text-muted-foreground">
              Optional plugins for extended functionality. Import only what you need.
            </p>
          </div>

          <div className="mb-8 p-4 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-sm">
              <strong>Tree-shaking:</strong> Each plugin is a separate entry point.
              Only the functions you import will be included in your bundle.
            </p>
          </div>

          {plugins.map((plugin) => (
            <section key={plugin.id} id={plugin.id} className="mb-12">
              <h2 className="text-2xl font-semibold mb-2">{plugin.name}</h2>
              <p className="text-muted-foreground mb-4">{plugin.description}</p>
              <div className="mb-4">
                <code className="text-sm bg-muted px-3 py-1.5 rounded font-mono">
                  import {'{ ... }'} from '{plugin.import}'
                </code>
              </div>
              <CodeBlock
                code={plugin.code}
                language="typescript"
                filename={`${plugin.id}-plugin.ts`}
              />
            </section>
          ))}

          <section className="mb-12">
            <h2 className="text-2xl font-semibold mb-4">Plugin Architecture</h2>
            <p className="text-muted-foreground mb-4">
              Plugins are organized to optimize bundle size:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-2">
              <li><strong>Core package:</strong> Essential utilities always available</li>
              <li><strong>Optional plugins:</strong> Import separately as needed</li>
              <li><strong>No side effects:</strong> Importing a module does not change global state</li>
              <li><strong>Shared errors:</strong> Error classes are shared between entry points, so <code>instanceof</code> works across them</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
