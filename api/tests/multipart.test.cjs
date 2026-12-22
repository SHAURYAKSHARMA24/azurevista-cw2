const test=require('node:test');
const assert=require('node:assert/strict');
const {access,unlink}=require('node:fs/promises');
const {parseMultipartRequest}=require('../src/lib/parseMultipart');
test('real multipart parser accepts a file without supplied content length',async()=>{
 const form=new FormData();form.set('title','Synthetic');form.set('file',new Blob(['synthetic fixture'],{type:'image/png'}),'demo.png');
 const request=new Request('http://localhost/assets',{method:'POST',body:form});
 const result=await parseMultipartRequest(request);
 try {assert.equal(result.file.mimetype,'image/png');assert.equal(result.fields.title[0],'Synthetic');await access(result.file.filepath);}
 finally{await unlink(result.file.filepath);}
});
test('rejects unexpected upload field',async()=>{
 const form=new FormData();form.set('other',new Blob(['fixture']),'demo.png');
 await assert.rejects(parseMultipartRequest(new Request('http://localhost/assets',{method:'POST',body:form})),{statusCode:400});
});
test('rejects oversized declared request before reading body',async()=>{
 let read=false;
 await assert.rejects(parseMultipartRequest({headers:new Headers({'content-type':'multipart/form-data; boundary=x','content-length':String(12*1024*1024)}),arrayBuffer:async()=>{read=true;return new ArrayBuffer(0);}}),{statusCode:413});
 assert.equal(read,false);
});
test('rejects nonmultipart bodies',async()=>{
 await assert.rejects(parseMultipartRequest(new Request('http://localhost/assets',{method:'POST',body:'text'})),{statusCode:400});
});
