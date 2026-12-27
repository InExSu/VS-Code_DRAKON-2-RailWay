'use strict';
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{readFileSync}=require('node:fs');
const shaPattern=/^[0-9a-f]{40}$/;
function requestPath(version){assert.match(version,/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/);return '.github/release-requests/v'+version+'.json'}
function validate(v){
 assert.equal(v.event,'push');assert.equal(v.ref,'refs/heads/main');assert.equal(v.repository,'InExSu/VS-Code_DRAKON-2-RailWay');assert.equal(v.actor,'InExSu');assert.equal(v.triggeringActor,'InExSu');
 assert.match(v.before,shaPattern);assert.match(v.sha,shaPattern);assert.notEqual(v.before,'0'.repeat(40));assert.equal(v.head,v.sha);
 assert.equal(v.diff,'A\t'+requestPath(v.version)+'\0');assert.deepEqual(JSON.parse(v.request),{version:v.version});return v.version;
}
if(require.main===module){
 try{const git=args=>execFileSync('git',args,{encoding:'utf8'}),env=process.env,version=JSON.parse(readFileSync('package.json','utf8')).version;
 assert.match(env.BEFORE,shaPattern);assert.match(env.GITHUB_SHA,shaPattern);
 execFileSync('git',['merge-base','--is-ancestor',env.BEFORE,env.GITHUB_SHA]);
 const result=validate({event:env.GITHUB_EVENT_NAME,ref:env.GITHUB_REF,repository:env.GITHUB_REPOSITORY,actor:env.GITHUB_ACTOR,triggeringActor:env.GITHUB_TRIGGERING_ACTOR,before:env.BEFORE,sha:env.GITHUB_SHA,head:git(['rev-parse','HEAD']).trim(),version,diff:git(['diff','--no-renames','--name-status','-z',env.BEFORE,env.GITHUB_SHA]).replace(/^A\0/,'A\t'),request:readFileSync(requestPath(version),'utf8')});console.log('version='+result);
 }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={validate,requestPath};
