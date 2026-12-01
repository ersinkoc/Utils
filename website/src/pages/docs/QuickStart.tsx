import { DocsLayout } from './DocsLayout';
import { CodeBlock } from '@/components/code/CodeBlock';

const objectExample = `import { get, set, has, pick, omit, merge } from '@oxog/utils';

const user = {
  name: 'Ersin',
  address: {
    city: 'Istanbul',
    country: 'Turkey',
  },
};

// Safe nested property access
const city = get(user, 'address.city'); // => 'Istanbul'
const zip = get(user, 'address.zip', 'N/A'); // => 'N/A'
has(user, 'address.country'); // => true

// Immutable updates: set() returns a new object
const updated = set(user, 'address.city', 'Ankara');
user.address.city; // => 'Istanbul'
updated.address.city; // => 'Ankara'

// Pick specific keys
const picked = pick(user, ['name']); // => { name: 'Ersin' }

// Omit specific keys
const omitted = omit(user, ['address']); // => { name: 'Ersin' }

// Shallow merge that skips __proto__, constructor and prototype keys.
// Sources may have different shapes; the result type has all of their keys.
const merged = merge({}, user, { email: 'ersin@example.com' });
// => { name: 'Ersin', address: { city: 'Istanbul', country: 'Turkey' }, email: 'ersin@example.com' }
merged.email; // => 'ersin@example.com'`;

const arrayExample = `import { groupBy, chunk, uniq, flatten, compact, first, last } from '@oxog/utils';

const users = [
  { id: 1, name: 'Alice', role: 'admin' },
  { id: 2, name: 'Bob', role: 'user' },
  { id: 3, name: 'Charlie', role: 'admin' },
];

// Group by property
const byRole = groupBy(users, 'role');
Object.keys(byRole); // => ['admin', 'user']
byRole.admin.map((u) => u.name); // => ['Alice', 'Charlie']

// Chunk array
const chunks = chunk([1, 2, 3, 4, 5], 2); // => [[1, 2], [3, 4], [5]]

// Remove duplicates
const unique = uniq([1, 2, 2, 3, 3, 3]); // => [1, 2, 3]

// Flatten one level (pass a depth for more)
const flat = flatten([[1, 2], [3, [4, 5]]]); // => [1, 2, 3, [4, 5]]
const flatAll = flatten([[1, 2], [3, [4, 5]]], Infinity); // => [1, 2, 3, 4, 5]

// Remove falsy values
const compacted = compact([0, 1, false, 2, '', 3, null]); // => [1, 2, 3]

// First and last elements
first([1, 2, 3]); // => 1
last([1, 2, 3], 2); // => [2, 3]`;

const stringExample = `import { camelCase, kebabCase, snakeCase, pascalCase, truncate, slugify, template } from '@oxog/utils';

// Case conversions
camelCase('hello-world'); // => 'helloWorld'
kebabCase('helloWorld'); // => 'hello-world'
snakeCase('helloWorld'); // => 'hello_world'
pascalCase('hello world'); // => 'HelloWorld'

// URL-safe slugs (transliterates Turkish, Cyrillic and Greek letters)
slugify('Merhaba Dünya!'); // => 'merhaba-dunya'
slugify('Hello World 123'); // => 'hello-world-123'

// Truncate with a suffix
truncate('Hello World', 5); // => 'Hello...'
truncate('Hello World', 5, ' [more]'); // => 'Hello [more]'

// String interpolation
const greeting = template('Hello, {{name}}!', { name: 'Ersin' }); // => 'Hello, Ersin!'`;

const asyncExample = `import { debounce, throttle, retry, sleep } from '@oxog/utils/async';

// Debounce: runs once, 300ms after the last call
const saveDraft = debounce((text: string) => console.log('saving', text), 300);
saveDraft('a');
saveDraft('ab'); // only 'ab' is saved

// Throttle: at most once per second
const reportProgress = throttle((percent: number) => console.log(\`\${percent}%\`), 1000);
reportProgress(10);

// Retry with exponential backoff (waits 1s, then 2s between attempts)
const data = await retry({
  fn: async () => {
    const response = await fetch('https://api.example.com/data');
    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
    return response.json();
  },
  attempts: 3,
  delay: 1000,
  backoff: 'exponential',
});

// Sleep
await sleep(1000); // Wait 1 second`;

export default function QuickStart() {
  return (
    <DocsLayout
      title="Quick Start"
      description="Get up and running with @oxog/utils in minutes."
    >
      <h2 className="text-2xl font-semibold mt-8 mb-4">Object Utilities</h2>
      <p className="text-muted-foreground mb-4">
        Work with objects safely and immutably:
      </p>
      <CodeBlock code={objectExample} language="typescript" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Array Utilities</h2>
      <p className="text-muted-foreground mb-4">
        Powerful array manipulation functions:
      </p>
      <CodeBlock code={arrayExample} language="typescript" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">String Utilities</h2>
      <p className="text-muted-foreground mb-4">
        String transformations and formatting:
      </p>
      <CodeBlock code={stringExample} language="typescript" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Async Utilities</h2>
      <p className="text-muted-foreground mb-4">
        Handle async operations with ease (from @oxog/utils/async plugin):
      </p>
      <CodeBlock code={asyncExample} language="typescript" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Next Steps</h2>
      <ul className="list-disc list-inside text-muted-foreground space-y-2">
        <li>Explore the <a href="/api" className="text-primary hover:underline">API Reference</a> for all available functions</li>
        <li>Check out <a href="/examples" className="text-primary hover:underline">Examples</a> for real-world use cases</li>
        <li>Learn about <a href="/plugins" className="text-primary hover:underline">Plugins</a> for extended functionality</li>
      </ul>
    </DocsLayout>
  );
}
