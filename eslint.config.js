// ============================================================================
// LINT RULES: recommended TypeScript and React hooks checks
// ============================================================================
import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'ios', 'android', 'test-results', 'playwright-report', 'src/sw.template.js'] },
  ...ts.configs.recommended,
  hooks.configs.flat.recommended,
);
