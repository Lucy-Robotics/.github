import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createClient } from './github.mjs';

function clientReturning(response) {
  const calls = [];
  const client = createClient('token', async (url, options) => {
    calls.push({ url, ...options });
    return response;
  });
  return { client, calls };
}

describe('createClient', () => {
  it('sends an authorised JSON request and returns the parsed body', async () => {
    const { client, calls } = clientReturning(new Response('{"id":1}', { status: 201 }));
    assert.deepEqual(await client.rest('POST', '/x', { body: 'hi' }), { id: 1 });
    assert.equal(calls[0].url, 'https://api.github.com/x');
    assert.equal(calls[0].headers.authorization, 'Bearer token');
    assert.equal(calls[0].body, '{"body":"hi"}');
  });

  it('returns nothing for an empty response', async () => {
    const { client } = clientReturning(new Response(null, { status: 204 }));
    assert.equal(await client.rest('DELETE', '/x'), undefined);
  });

  it('throws with the status when the request fails', async () => {
    const { client } = clientReturning(new Response('denied', { status: 403 }));
    await assert.rejects(client.rest('GET', '/x'), /403 denied/);
  });
});
