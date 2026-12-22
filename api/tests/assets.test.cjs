const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('../src/lib/http');
const context = {log(){}, error(){}};
function load({mime='image/png',title='Demo',cosmosFail=false,uploadFail=false,cleanupFail=false}={}) {
  const calls=[]; const routes={};
  const blob={url:'https://example.invalid/demo',async uploadFile(){calls.push('upload');if(uploadFail)throw Error('private service detail');},async deleteIfExists(){calls.push('compensate');if(cleanupFail)throw Error('cleanup failed');}};
  const mocks={
    '@azure/functions':{app:{http(name,config){routes[name]=config.handler;}}},
    'uuid':{v4:()=> 'test-id'},
    'node:fs/promises':{async unlink(){calls.push('unlink');}},
    '../lib/azureClients':{getUserId:()=> 'demo-user',getBlobContainerClient:()=>({async createIfNotExists(){},getBlockBlobClient:()=>blob}),getCosmosContainer:()=>({items:{async create(){calls.push('metadata');if(cosmosFail)throw Error('private database detail');}}})},
    '../lib/http':http,
    '../lib/parseMultipart':{firstValue:v=>Array.isArray(v)?v[0]:v,parseMultipartRequest:async()=>({fields:{title},file:{mimetype:mime,filepath:'mock-temp',originalFilename:'misleading.html'}})}
  };
  const source=fs.readFileSync(path.join(__dirname,'../src/functions/assets.js'),'utf8');
  vm.runInNewContext(source,{require(name){if(!(name in mocks))throw Error('Unexpected dependency: '+name);return mocks[name];}});
  return {handler:routes.assets,calls};
}
test('upload creates metadata and always removes temporary file',async()=>{
  const {handler,calls}=load(); const r=await handler({method:'POST'},context);
  assert.equal(r.status,201); assert.equal(r.jsonBody.blobName,'demo-user/test-id.png');
  assert.deepEqual(calls,['upload','metadata','unlink']);
});
test('invalid title cleans temp without cloud writes',async()=>{
  const {handler,calls}=load({title:''}); assert.equal((await handler({method:'POST'},context)).status,400); assert.deepEqual(calls,['unlink']);
});
test('active SVG uploads rejected and cleaned',async()=>{
  const {handler,calls}=load({mime:'image/svg+xml'}); assert.equal((await handler({method:'POST'},context)).status,400); assert.deepEqual(calls,['unlink']);
});
test('metadata failure attempts compensation and hides service details',async()=>{
  const {handler,calls}=load({cosmosFail:true}); const r=await handler({method:'POST'},context);
  assert.equal(r.status,500); assert.equal(r.jsonBody.error,'Unexpected API error.'); assert.deepEqual(calls,['upload','metadata','compensate','unlink']);
});
test('failed compensation still removes temp',async()=>{
  const {handler,calls}=load({cosmosFail:true,cleanupFail:true}); assert.equal((await handler({method:'POST'},context)).status,500); assert.equal(calls.at(-1),'unlink');
});
test('failed blob upload does not create metadata',async()=>{
  const {handler,calls}=load({uploadFail:true}); assert.equal((await handler({method:'POST'},context)).status,500); assert.deepEqual(calls,['upload','unlink']);
});
test('JSON rejects malformed and non-object input',async()=>{
  for(const value of [null,[],42,'text']) await assert.rejects(http.readJson({json:async()=>value}),{statusCode:400});
  await assert.rejects(http.readJson({json:async()=>{throw Error();}}),{statusCode:400});
  assert.deepEqual(await http.readJson({json:async()=>({title:'Demo'})}),{title:'Demo'});
});
