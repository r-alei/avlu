import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applicationUser} from './application-user.ts';

test('session spike maps only a verified provider identity without changing its ID',()=>{
 const user={id:'new-provider-id',email:'owner@example.test',name:'İşletme Sahibi',emailVerified:true};
 assert.deepEqual(applicationUser({user}),{userId:user.id,email:user.email,displayName:user.name,fullName:user.name});
 assert.equal(applicationUser({user:{...user,emailVerified:false}}),null);
 assert.equal(applicationUser(null),null);
});
