// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'deliverables/*', 'scripts/*', 'supabase/*'],
  },
  {
    rules: {
      // Reanimated shared values are mutated via `.value` by design; this React Compiler
      // rule flags every such write. The app does not enable the React Compiler.
      'react-hooks/immutability': 'off',
      // Random confetti seeds / Date.now in memoised values are intentional.
      'react-hooks/purity': 'off',
      // Loading flags set at the start of data-fetch effects are intentional.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]);
