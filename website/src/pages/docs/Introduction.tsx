import { DocsLayout } from './DocsLayout';
import { CodeBlock } from '@/components/code/CodeBlock';

const importExample = `import { get, set, merge, pick, omit } from '@oxog/utils';

// Namespace import
import * as utils from '@oxog/utils';

const config = { server: { port: 3000 } };
utils.get(config, 'server.port'); // => 3000

// Grouped namespaces are exported too
import { object, array, string } from '@oxog/utils';
string.kebabCase('helloWorld'); // => 'hello-world'`;

const pluginExample = `// Deep operations (clone, merge, diff, equality)
import { cloneDeep, isEqual, mergeDeep, diff } from '@oxog/utils/deep';

// Async utilities (debounce, throttle, retry, timeout, sleep)
import { debounce, throttle, retry, timeout, sleep } from '@oxog/utils/async';

// Type guards (isEmpty, isNil, isPlainObject, ...)
import { isEmpty, isNil, isPlainObject } from '@oxog/utils/guard';

// Object and function transforms (mapKeys, mapValues, invert, compose, pipe, flip)
import { mapKeys, mapValues, compose, pipe, flip } from '@oxog/utils/transform';`;

export default function Introduction() {
  return (
    <DocsLayout
      title="Introduction"
      description="Modern, tree-shakeable utility library for Node.js backend development."
    >
      <h2 className="text-2xl font-semibold mt-8 mb-4">What is @oxog/utils?</h2>
      <p className="text-muted-foreground mb-4">
        @oxog/utils is a zero-dependency, type-safe utility library designed specifically for
        Node.js backend development: object, array and string helpers in the main entry point,
        plus optional deep, async, type-guard and transform helpers and a small plugin kernel.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Key Features</h2>
      <ul className="list-disc list-inside text-muted-foreground space-y-2 mb-6">
        <li><strong>Zero dependencies</strong> - No runtime dependencies, keeping your bundle lean</li>
        <li><strong>Type-safe</strong> - Written in TypeScript; declarations ship for ESM and CommonJS</li>
        <li><strong>Tree-shakeable</strong> - Side-effect-free modules with separate entry points for optional helpers</li>
        <li><strong>Secure</strong> - Path and merge helpers reject or skip <code>__proto__</code>, <code>constructor</code> and <code>prototype</code> keys</li>
        <li><strong>Immutable by default</strong> - <code>set()</code>, <code>merge()</code> and the deep helpers return new objects</li>
        <li><strong>Well-tested</strong> - 340 tests with 100% line and 98.9% branch coverage (v1.1.1)</li>
      </ul>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Import Patterns</h2>

      <h3 className="text-xl font-semibold mt-6 mb-3">Main Package</h3>
      <CodeBlock code={importExample} language="typescript" />

      <h3 className="text-xl font-semibold mt-6 mb-3">Optional Plugins</h3>
      <p className="text-muted-foreground mb-4">
        Additional utilities are available as separate imports for better tree-shaking:
      </p>
      <CodeBlock code={pluginExample} language="typescript" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Philosophy</h2>
      <p className="text-muted-foreground mb-4">
        Unlike general-purpose libraries like Lodash, @oxog/utils is designed specifically for
        backend Node.js development. This focus allows for:
      </p>
      <ul className="list-disc list-inside text-muted-foreground space-y-2">
        <li>A small API focused on configuration, data and request handling code</li>
        <li>Requires Node.js 18 or higher; no polyfills for old runtimes</li>
        <li>Immutable operations by default, with explicit mutable variants such as <code>setMut()</code></li>
        <li>Guards against prototype pollution in path and merge helpers</li>
      </ul>
    </DocsLayout>
  );
}
