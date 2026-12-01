import { oxogConfig } from './eslint.base.mjs';

export default [
  ...oxogConfig(),
  {
    files: ['src/**/*.ts'],
    rules: {
      // Utility signatures intentionally accept and return `any` (get/set paths,
      // deep clone/merge/equality of arbitrary values, template data, variadic
      // event and function forwarding), as in the 1.x config.
      '@typescript-eslint/no-explicit-any': 'off',
      // Consequence of the above: these rules flag every use of those `any`
      // values, which is what the utilities exist to do. Typing them `unknown`
      // would change the public declarations.
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
];
