// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { enabledTools, authorizedRoute, projectResponse } from '../build/secure-policy.js';
import { makeClient } from '../build/secure-client.js';
const both = enabledTools();
const cfg = {url:'https://example.invalid',token:'fixture-only',allowed:both};
const json = x => new Response(JSON.stringify(x), {headers:{'content-type':'application/json'}});
test('exact allowlist, empty/unknown/wildcard fail closed', () => {
  assert.deepEqual(both,['docker-getContainers','settings-getDokployVersion']);
  for (const x of ['', '*', 'docker-restartContainer', 'constructor', 'docker-getContainers,']) assert.throws(()=>enabledTools(x));
  assert.deepEqual(enabledTools('docker-getContainers,docker-getContainers'),['docker-getContainers']);
});
test('unauthorized calls and arguments are blocked', () => {
  for (const x of ['docker-restartContainer','docker-readContainerFile','constructor','__proto__']) assert.throws(()=>authorizedRoute(x,both,{}));
  assert.throws(()=>authorizedRoute('settings-getDokployVersion',['docker-getContainers'],{}));
  assert.throws(()=>authorizedRoute('docker-getContainers',both,{serverId:'other-host'}));
});
test('only approved inventory fields, no raw config or secrets', () => {
  const rows = projectResponse('docker-getContainers',[{name:'sample',image:'sample:1.2.3',state:'running',env:'secret-marker',labels:{password:'secret-marker'},ports:'secret-marker',status:'secret-marker',serverId:'secret-marker',command:'secret-marker'}]);
  assert.deepEqual(rows,[{name:'sample',image:'sample:1.2.3',imageTag:'1.2.3',version:'1.2.3',versionSource:'image_tag_unverified',referenceDigest:null,state:'running'}]);
  assert.ok(!JSON.stringify(rows).includes('secret-marker'));
});
test('mutable tags, digest reference, malformed values', () => {
  const d='sha256:'+'a'.repeat(64);
  const rows=projectResponse('docker-getContainers',[{name:'app',image:'registry.example:5000/app:latest',state:'running'},{name:'app2',image:'app@'+d},{name:'bad\nname',image:'https://user:password@host/app',state:'bad'}]);
  assert.equal(rows[0].version,null); assert.equal(rows[0].imageTag,'latest');
  assert.equal(rows[1].referenceDigest,d); assert.equal(rows[1].version,null);
  assert.equal(rows[2].name,null); assert.equal(rows[2].image,null);
  assert.throws(()=>projectResponse('settings-getDokployVersion',{version:'1.2.3',password:'secret'}));
  assert.throws(()=>projectResponse('docker-getContainers',{error:'secret'}));
  assert.deepEqual(projectResponse('settings-getDokployVersion','0.30.7'),{version:'0.30.7'});
});
test('fixed GET route, fixed host, no redirects and no requests for blocked calls', async () => {
  let requests=[];
  const call=makeClient({...cfg,serverId:'host-1'},async (url,opts)=>{requests.push([String(url),opts]);return json([])});
  await assert.rejects(call('docker-restartContainer',{}));
  await assert.rejects(call('docker-getContainers',{serverId:'host-2'}));
  assert.equal(requests.length,0);
  await call('docker-getContainers',{});
  assert.equal(requests[0][0],'https://example.invalid/api/docker.getContainers?serverId=host-1');
  assert.equal(requests[0][1].method,'GET'); assert.equal(requests[0][1].redirect,'error');
  assert.throws(()=>makeClient({...cfg,url:'http://example.invalid'}));
  assert.throws(()=>makeClient({...cfg,url:'https://user:password@example.invalid'}));
});
test('rejects HTTP errors, wrong content type, oversized or malformed JSON',async()=>{
  for(const response of [new Response('secret',{status:500}),new Response('secret'),new Response('not json',{headers:{'content-type':'application/json'}}),new Response('a'.repeat(5*1024*1024+1),{headers:{'content-type':'application/json'}})]) {
    const call=makeClient(cfg,async()=>response);
    await assert.rejects(call('docker-getContainers',{}));
  }
});
