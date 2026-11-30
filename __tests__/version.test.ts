import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

describe('version', () => {
  it('website VERSION constant matches package.json', () => {
    const constants = readFileSync(join(root, 'website/src/lib/constants.ts'), 'utf8');
    expect(constants).toContain(`export const VERSION = '${pkg.version}';`);
  });

  it('package-lock.json root version matches package.json', () => {
    const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
  });

  it('CHANGELOG.md has an entry for the current version', () => {
    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
    expect(changelog).toContain(`## [${pkg.version}]`);
  });
});
