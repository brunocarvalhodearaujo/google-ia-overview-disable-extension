/**
 * ESLint flat config — gate de estilo do repo (skill: standard-style).
 *
 * Regras: ruleset oficial `eslint-config-standard` reaproveitado literalmente;
 * como este repo não tem arquivos TypeScript, a camada typescript-eslint do
 * gate canônico fica fora (voltará quando houver .ts/.tsx — ver SKILL.md §2).
 */

import standard from 'eslint-config-standard'
import importPlugin from 'eslint-plugin-import'
import nPlugin from 'eslint-plugin-n'
import promisePlugin from 'eslint-plugin-promise'
import globals from 'globals'

// Plugins declarados pelo eslint-config-standard (regras import/*, n/*, promise/*).
const standardPlugins = {
  import: importPlugin,
  n: nPlugin,
  promise: promisePlugin
}

// Content script da extensão roda em contexto de página (browser); o próprio
// eslint.config.mjs roda em Node. Globals combinados cobrem os dois casos.
const lintGlobals = {
  ...globals.browser,
  ...globals.node
}

export default [
  // Artefatos gerados — nunca editados à mão (skill: standard-style, Pitfall 5).
  {
    ignores: ['dist/**', 'build/**']
  },

  // JavaScript (.js/.jsx/.mjs/.cjs): ruleset oficial do Standard, reaproveitado literal.
  {
    files: ['**/*.js', '**/*.jsx', '**/*.mjs', '**/*.cjs'],
    languageOptions: {
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true }
      },
      globals: lintGlobals
    },
    plugins: standardPlugins,
    rules: standard.rules
  }
]
