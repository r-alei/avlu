import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {authReplacement} from './auth-replacement.mjs';

test('session spike replaces only the application auth facade',()=>{
 const root=path.resolve('.'), replacement=path.join(root,'spikes/002-session-auth/provider-auth.ts');
 assert.equal(authReplacement('../lib/auth',path.join(root,'app/isletme/page.tsx'),root,replacement),replacement);
 assert.equal(authReplacement('./auth.ts',path.join(root,'app/lib/tenancy.ts'),root,replacement),replacement);
 assert.equal(authReplacement('./auth-user',path.join(root,'app/lib/tenancy.ts'),root,replacement),undefined);
 assert.equal(authReplacement('./auth',path.join(root,'spikes/002-session-auth/worker.ts'),root,replacement),undefined);
 assert.equal(authReplacement('better-auth',path.join(root,'spikes/002-session-auth/auth.ts'),root,replacement),undefined);
 assert.equal(authReplacement('./auth',undefined,root,replacement),undefined);
});
