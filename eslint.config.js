// Lint rules = the team conventions (CLAUDE.md, from Buster). Deliberately not the generic "recommended" presets.
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

const SIGNAL_FACTORIES =
  'signal|computed|input|model|linkedSignal|viewChild|viewChildren|contentChild|contentChildren|toSignal';
const NOT_DOLLAR = '/^_?\\$/';

module.exports = tseslint.config(
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    processor: angular.processInlineTemplates,
    rules: {
      // Always brace `if` (and every other block)
      curly: ['error', 'all'],
      // Every class member has public / private / protected
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        { accessibility: 'explicit', overrides: { constructors: 'no-public' } },
      ],
      // `type`, never `interface`
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      // Direct imports only — no index.ts barrels
      'no-restricted-imports': ['error', { patterns: ['**/index', './index', '../index'] }],
      'no-restricted-syntax': [
        'error',
        // No let / for / while
        { selector: "VariableDeclaration[kind='let']", message: 'No `let` — use const and array methods.' },
        { selector: 'ForStatement', message: 'No `for` — use forEach / map / filter / reduce.' },
        { selector: 'ForInStatement', message: 'No `for…in` — use Object.keys/entries + array methods.' },
        { selector: 'ForOfStatement', message: 'No `for…of` — use forEach / map / filter / reduce.' },
        { selector: 'WhileStatement', message: 'No `while` — use recursion or array methods.' },
        { selector: 'DoWhileStatement', message: 'No `do…while` — use recursion or array methods.' },
        // Signals have a `$` prefix (private: `_$`)
        {
          selector: `PropertyDefinition[value.callee.name=/^(${SIGNAL_FACTORIES})$/][key.name!=${NOT_DOLLAR}]`,
          message: 'Signals need a `$` prefix (private: `_$`).',
        },
        {
          selector: `PropertyDefinition[value.callee.object.name=/^(${SIGNAL_FACTORIES})$/][key.name!=${NOT_DOLLAR}]`,
          message: 'Signals need a `$` prefix (private: `_$`).',
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        // Private members: `_` prefix
        { selector: 'memberLike', modifiers: ['private'], format: null, leadingUnderscore: 'require' },
        // Booleans: `is` prefix
        {
          selector: ['classProperty', 'variable'],
          types: ['boolean'],
          format: null,
          leadingUnderscore: 'allow',
          custom: { regex: '^_?is[A-Z]', match: true },
        },
      ],
    },
  },
  {
    // Legacy prototype engines (// @ts-nocheck, ported verbatim): loops/let decision pending with the user
    files: ['src/app/core/services/engines/*.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['src/**/*.html'],
    plugins: { '@angular-eslint/template': angular.templatePlugin },
    languageOptions: { parser: angular.templateParser },
    rules: {
      // Clickable elements must be <button> / <a> (flags (click) on div/span)
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'error',
    },
  },
);
