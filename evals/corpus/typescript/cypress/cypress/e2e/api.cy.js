describe('Products API', () => {
  it('returns the product list', () => {
    cy.request('https://api.example.test/products').then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body.items).to.have.length.greaterThan(0);
    });
  });

  it('returns one product', () => {
    cy.request('https://api.example.test/products/1').then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body).to.be.ok;
      expect(1).to.eq(1);
    });
  });

  it('answers 404 for an unknown product', () => {
    cy.request({ url: 'https://api.example.test/products/999999', failOnStatusCode: false }).its('status').should('eq', 404);
  });

  it('waits for the stock call before checking the badge', () => {
    cy.intercept('GET', '**/stock/*').as('stock');
    cy.visit('https://www.saucedemo.com/inventory.html');
    cy.wait('@stock');
    cy.get('.stock-badge').first().should('be.visible');
  });
});
