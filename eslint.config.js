// ============================================================================
// LINT RULES: recommended TypeScript and React hooks checks
// ============================================================================
import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'ios', 'android', 'test-results', 'playwright-report', 'src/sw.template.js'] },
  ...ts.configs.recommended,
  hooks.configs.flat.recommended,
  // --- Security: ways for text to become HTML or code. The browser refuses them too (src/lib/guard.ts).
  {
    files: ['src/**'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-restricted-syntax': ['error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Draw it with React elements instead.' },
        { selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML|srcdoc)$/]', message: 'Text from outside could become part of the page.' },
        { selector: 'CallExpression[callee.property.name=/^(insertAdjacentHTML|write|writeln|createContextualFragment)$/][callee.object.name=/^(document|range)$/]', message: 'Text from outside could become part of the page.' }],
    },
  },
);
