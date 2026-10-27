import { fileURLToPath } from 'node:url';
import { configureToolEnvironment } from '../../scripts/tool-environment.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
process.chdir(root);
configureToolEnvironment(root);
process.env.NODE_ENV='production';
const {createBuilder}=await import('vite');
const builder=await createBuilder({configFile:fileURLToPath(new URL('./vite.config.ts',import.meta.url)),mode:'production'});
await builder.buildApp();
await import('./verify-build.mjs');
console.log('Independent spike build completed; this is not a deployment.');
