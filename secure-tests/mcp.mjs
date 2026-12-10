// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../build/server.js';

test('MCP discovery and direct calls enforce the same policy', async () => {
  process.env.DOKPLOY_URL='https://example.invalid';
  process.env.DOKPLOY_API_KEY='fixture-only';
  process.env.DOKPLOY_ENABLED_TOOLS='docker-getContainers';
  delete process.env.DOKPLOY_SERVER_ID;
  const original=globalThis.fetch;
  let requests=0;
  globalThis.fetch=async()=>{
    requests++;
    return new Response(JSON.stringify([{name:'sample',image:'sample:1.2.3',state:'running',env:'secret-marker'}]),{headers:{'content-type':'application/json'}});
  };
  const server=createServer();
  const client=new Client({name:'secure-test',version:'1.0.0'});
  const [ct,st]=InMemoryTransport.createLinkedPair();
  try {
    await server.connect(st); await client.connect(ct);
    assert.deepEqual((await client.listTools()).tools.map(x=>x.name),['docker-getContainers']);
    for (const [name,args] of [['docker-restartContainer',{}],['settings-getDokployVersion',{}],['docker-getContainers',{serverId:'other-host'}]]) {
      const result=await client.callTool({name,arguments:args}); assert.equal(result.isError,true);
    }
    assert.equal(requests,0);
    const result=await client.callTool({name:'docker-getContainers',arguments:{}});
    assert.equal(requests,1); assert.ok(!result.isError); assert.ok(!JSON.stringify(result).includes('secret-marker'));
  } finally { await client.close(); await server.close(); globalThis.fetch=original; }
});
