import path from 'node:path';

// Build-time replacement, scoped to the one neutral facade. The production
// source and default build are untouched; no provider IDs are rewritten.
export function authReplacement(source,importer,root,replacement){
 if(!importer||importer.startsWith('\0')||!source.startsWith('.'))return undefined;
 const resolved=path.resolve(path.dirname(importer.split('?')[0]),source).replace(/\.ts$/,'');
 return resolved===path.join(root,'app/lib/auth')?replacement:undefined;
}
