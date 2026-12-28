import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

export async function discoverOperations(root) {
 const files = [];
 async function walk(directory) {
  for (const entry of (await readdir(path.join(root,directory),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
   if (entry.name.startsWith('.') || ['node_modules','dist','build','coverage','documentation'].includes(entry.name)) continue;
   const file = `${directory}/${entry.name}`;
   if (entry.isDirectory()) await walk(file);
   else if (/\.(?:tsx?|jsx?)$/.test(file) && !/\.(?:test|spec)\./.test(file)) files.push(file);
  }
 }
 for (const directory of ['apps/mobile/src','apps/mobile/app','apps/admin/components','apps/admin/lib','apps/admin/app/api']) await walk(directory);
 const units = [], constants = new Map();
 for (const file of files) {
  const text = await readFile(path.join(root,file),'utf8');
  const ast = ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
  const declarations = new Map();
  function declare(node) {
   if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
    const name = node.name.text;
    if (!declarations.has(name)) declarations.set(name,[]);
    declarations.get(name).push(node);
    if (ts.isStringLiteral(node.initializer)) {
     if (!constants.has(name)) constants.set(name,new Set());
     constants.get(name).add(node.initializer.text);
    }
   }
   ts.forEachChild(node,declare);
  }
  declare(ast); units.push({file,text,ast,declarations});
 }
 const tables = new Map(), auth = new Map(), storage = new Map();
 function add(map,key,evidence) {
  if (!map.has(key)) map.set(key,[]);
  map.get(key).push(evidence);
 }
 const authMethods = new Set(['getUser','signOut','resetPasswordForEmail','updateUser','signUp','signInWithPassword','verifyOtp']);
 const storageMethods = new Set(['upload','download','createSignedUrl','info','remove']);
 for (const unit of units) {
  const {file,ast,declarations} = unit;
  function initializer(node) {
   const candidates = declarations.get(node.text) ?? [];
   return candidates.filter(d=>d.pos<node.pos).at(-1)?.initializer;
  }
  function literal(node,seen=new Set()) {
   if (!node) return null;
   if (ts.isStringLiteral(node)) return node.text;
   if (!ts.isIdentifier(node) || seen.has(node.text)) return null;
   seen.add(node.text);
   const local = initializer(node);
   if (local) return literal(local,seen);
   const values = constants.get(node.text);
   return values?.size===1 ? [...values][0] : null;
  }
  function storageOrigin(node,seen=new Set()) {
   if (ts.isIdentifier(node)) {
    if (seen.has(node.text)) return null;
    seen.add(node.text);
    const value=initializer(node);
    return value ? storageOrigin(value,seen) : null;
   }
   if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return null;
   const prop=node.expression;
   if (prop.name.text==='from' && ts.isPropertyAccessExpression(prop.expression) && prop.expression.name.text==='storage') return literal(node.arguments[0]);
   return null;
  }
  function evidence(node) {
   return {file,line:ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1,expression:node.getText(ast)};
  }
  function visit(node) {
   if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const prop=node.expression, method=prop.name.text;
    if (method==='from' && ts.isStringLiteral(node.arguments[0] ?? {})) {
     if (!(ts.isPropertyAccessExpression(prop.expression) && prop.expression.name.text==='storage')) {
      let current=node;const chain=[];
      while (current.parent && ts.isPropertyAccessExpression(current.parent) && current.parent.expression===current && ts.isCallExpression(current.parent.parent)) {
       current=current.parent.parent;chain.push(current.expression.name.text);
      }
      const action=chain.find(x=>['insert','upsert','update','delete'].includes(x)) || chain.find(x=>x==='select');
      if (action) add(tables,`${node.arguments[0].text}:${action}`,{...evidence(current),chain});
     }
    }
    if (ts.isPropertyAccessExpression(prop.expression) && prop.expression.name.text==='auth' && authMethods.has(method)) add(auth,method,evidence(node));
    if (storageMethods.has(method)) {
     const bucket=storageOrigin(prop.expression);
     if (bucket) add(storage,`${bucket}:${method}`,evidence(node));
    }
   }
   ts.forEachChild(node,visit);
  }
  visit(ast);
 }
 for (const map of [tables,auth,storage]) for (const [key,value] of map) map.set(key,value.sort((a,b)=>a.file.localeCompare(b.file)||a.line-b.line));
 return {tables,auth,storage,scannedFiles:files.length};
}
