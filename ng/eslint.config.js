// @ts-check
/* Code rules of the new app (CLAUDE.md): small files and functions, no any / ts-ignore / empty catch,
   no magic numbers, no hand-made DOM work. Checked in GitHub Actions. */
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

const SIZE = {
  'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
  'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
  'max-depth': ['error', 3],
};

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      ...SIZE,
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'tb', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'tb', style: 'kebab-case' }],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-signals': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      '@typescript-eslint/no-magic-numbers': ['error', {
        ignore: [-1, 0, 1, 2, 3, 100], ignoreEnums: true, ignoreReadonlyClassProperties: true,
        ignoreTypeIndexes: true, ignoreArrayIndexes: true, ignoreDefaultValues: true,
      }],
      'no-restricted-properties': ['error',
        { property: 'innerHTML', message: 'Draw with templates, not innerHTML.' },
        { property: 'outerHTML', message: 'Draw with templates, not outerHTML.' },
        { property: 'querySelector', message: 'Use template references / viewChild, not querySelector.' },
        { property: 'querySelectorAll', message: 'Use template references / viewChild, not querySelectorAll.' },
      ],
    },
  },
  {
    /* data tables (categories, vignettes, VAT rates) are numbers by nature; tests read the page they draw */
    files: ['src/app/lib/**/*.ts', '**/*.spec.ts', 'src/app/**/*.model.ts', 'src/app/core/demo*.ts'],
    rules: { '@typescript-eslint/no-magic-numbers': 'off' },
  },
  {
    files: ['**/*.spec.ts'],
    rules: { 'no-restricted-properties': 'off', 'max-lines-per-function': 'off' },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/no-any': 'error',
      '@angular-eslint/template/prefer-control-flow': 'error',
      /* tb-field wraps the control it is given (content), which this rule cannot see */
    },
  },
  {
    files: ['src/app/shared/field/field.html'],
    rules: { '@angular-eslint/template/label-has-associated-control': 'off' },
  },
]);
