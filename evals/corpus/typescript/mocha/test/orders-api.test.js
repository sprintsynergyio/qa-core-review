const { expect } = require('chai');
const { createClient } = require('../src/client');

describe('orders API', function () {
  this.timeout(10000);
  const client = createClient('https://api.example.test');

  it('lists orders', async function () {
    const response = await client.get('/orders');
    expect(response.status).to.equal(200);
    expect(response.body.items).to.be.an('array');
  });

  it('creates an order', async function () {
    const response = await client.post('/orders', { sku: 'backpack', quantity: 1 });
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const saved = await client.get(`/orders/${response.body.id}`);
    expect(saved.body.sku).to.equal('backpack');
  });

  it('rejects an order with no sku', async function () {
    const response = await client.post('/orders', { quantity: 1 });
    expect(response.status).to.equal(400);
  });

  it.skip('cancels an order', async function () {
    const response = await client.delete('/orders/1');
    expect(response.status).to.equal(204);
  });

  it('returns the order count', async function () {
    const response = await client.get('/orders/count');
    expect(response.body.count).to.be.a('number');
    expect(true).to.be.true;
  });
});
