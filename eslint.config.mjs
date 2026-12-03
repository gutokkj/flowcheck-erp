import ts from 'typescript-eslint';
export default ts.config({ignores:['node_modules/**','dist/**','out/**','**/dist/**','test-results/**','playwright-report/**']},...ts.configs.recommended);
