'use strict';
// Validate an explicit request to publish existing, verified GitHub assets.
// Pure assertions below; no credentials, HTTP, OIDC or publishing in unit tests.
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{readFileSync}=require('node:fs'),{createHash}=require('node:crypto');
const REPO='InExSu/VS-Code_DRAKON-2-RailWay',OWNER='InExSu',NAME='drakon-2-railway';
const SHA=/^[0-9a-f]{40}$/,DIGEST=/^[0-9a-f]{64}$/,VERSION=/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const filename=version=>NAME+'-'+version+'.vsix';
function requestPath(version){assert.match(version,VERSION);return '.github/marketplace-requests/v'+version+'.json';}
function validateRequest({event,repository,ref,actor,triggeringActor,before,sha,head,manifest,diff,request,ancestor}){
 assert.equal(event,'push');assert.equal(repository,REPO);assert.equal(ref,'refs/heads/main');assert.equal(actor,OWNER);assert.equal(triggeringActor,OWNER);
 assert.match(before,SHA);assert.match(sha,SHA);assert.notEqual(before,'0'.repeat(40));assert.equal(head,sha);assert.equal(ancestor,true,'Tag source must be an ancestor of request commit');
 const version=manifest.version;assert.match(version,VERSION);assert.equal(manifest.name,NAME);assert.equal(manifest.publisher,OWNER);
 assert.equal(diff,'A\t'+requestPath(version)+'\0','Push must add only the new request file');
 assert.deepEqual(Object.keys(request).sort(),['digest','size','tagSha','version']);assert.equal(request.version,version);assert.match(request.tagSha,SHA);assert.match(request.digest,DIGEST);
 assert.ok(Number.isSafeInteger(request.size)&&request.size>0&&request.size<=20_000_000);
 return {version,tagSha:request.tagSha,digest:request.digest,size:request.size,file:filename(version)};
}
function validateRelease(request,tag,release){
 const {version,tagSha,digest,size,file}=request;
 assert.equal(tag.ref,'refs/tags/v'+version);assert.equal(tag.object?.type,'commit');assert.equal(tag.object?.sha,tagSha);
 assert.equal(release.tag_name,'v'+version);assert.equal(release.draft,false);assert.equal(release.prerelease,false);
 const base='https://github.com/'+REPO+'/releases/download/v'+version+'/';
 assert.equal(release.html_url,'https://github.com/'+REPO+'/releases/tag/v'+version);
 assert.ok(Array.isArray(release.assets));assert.deepEqual(release.assets.map(a=>a.name).sort(),[file,file+'.sha256'].sort());
 const check=Buffer.from(digest+'  '+file+'\n','utf8'),sum=createHash('sha256').update(check).digest('hex');
 for(const [name,n,d] of [[file,size,digest],[file+'.sha256',check.length,sum]]){
  const asset=release.assets.find(x=>x.name===name);assert.equal(asset.state,'uploaded');assert.equal(asset.size,n);assert.equal(asset.digest,'sha256:'+d);assert.equal(asset.browser_download_url,base+name);
 }
 return request;
}
function main(){
 const env=process.env;
 assert.match(env.BEFORE??'',SHA);assert.match(env.GITHUB_SHA??'',SHA);
 const git=args=>execFileSync('git',args,{encoding:'utf8'});
 execFileSync('git',['merge-base','--is-ancestor',env.BEFORE,env.GITHUB_SHA]);
 const manifest=JSON.parse(readFileSync('package.json','utf8')),request=JSON.parse(readFileSync(requestPath(manifest.version),'utf8'));
 assert.match(request.tagSha,SHA);execFileSync('git',['merge-base','--is-ancestor',request.tagSha,env.GITHUB_SHA]);
 const data=validateRequest({event:env.GITHUB_EVENT_NAME,repository:env.GITHUB_REPOSITORY,ref:env.GITHUB_REF,actor:env.GITHUB_ACTOR,triggeringActor:env.GITHUB_TRIGGERING_ACTOR,before:env.BEFORE,sha:env.GITHUB_SHA,head:git(['rev-parse','HEAD']).trim(),manifest,diff:git(['diff','--no-renames','--name-status','-z',env.BEFORE,env.GITHUB_SHA]).replace(/^A\0/,'A\t'),request,ancestor:true});
 if(process.argv[2]==='--request'){assert.equal(process.argv.length,3);console.log('version='+data.version+'\ntag_sha='+data.tagSha+'\ndigest='+data.digest+'\nsize='+data.size+'\nfile='+data.file);return;}
 assert.equal(process.argv.length,4);
 validateRelease(data,JSON.parse(readFileSync(process.argv[2],'utf8')),JSON.parse(readFileSync(process.argv[3],'utf8')));
 console.log(data.file);
}
if(require.main===module){try{main()}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={validateRequest,validateRelease,requestPath};
