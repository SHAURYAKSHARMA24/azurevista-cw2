const { Readable } = require('stream');
const { unlink } = require('node:fs/promises');
const { formidable } = require('formidable');
const MAX_BODY_BYTES = 11 * 1024 * 1024;

function firstValue(value) { return Array.isArray(value) ? value[0] : value; }
function invalid(message, statusCode=400) { return Object.assign(new Error(message), {statusCode}); }

async function parseMultipartRequest(request) {
  const contentType=request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) throw invalid('Content-Type must be multipart/form-data.');
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) throw invalid('Request is too large.',413);
  const body=Buffer.from(await request.arrayBuffer());
  if (body.length > MAX_BODY_BYTES) throw invalid('Request is too large.',413);
  const stream=Readable.from(body);
  stream.headers=Object.fromEntries(request.headers.entries());
  // The consumed buffer is the authoritative length (including chunked requests).
  stream.headers['content-length']=String(body.length);
  delete stream.headers['transfer-encoding'];
  stream.method=request.method; stream.url=request.url;
  const form=formidable({keepExtensions:true,maxFiles:1,maxFileSize:10*1024*1024,maxFieldsSize:1024*1024});
  const temporary=new Set();
  form.on('fileBegin',(_name,file)=>temporary.add(file.filepath));
  return new Promise((resolve,reject)=>{
    form.parse(stream, async(err,fields,files)=>{
      const file=firstValue(files?.file);
      if (!err && (!file || Object.keys(files).some(name=>name!=='file'))) err=invalid('Exactly one image in the file field is required.');
      if (err) {
        // These paths are assigned by formidable, never taken from uploaded filenames.
        await Promise.all([...temporary].map(async p=>{try {await unlink(p);} catch(e) {if(e.code!=='ENOENT') err=invalid('Temporary upload cleanup failed.',500);}}));
        reject(err); return;
      }
      resolve({fields,file});
    });
  });
}
module.exports={firstValue,parseMultipartRequest};
