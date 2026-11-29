describe('Cart', () => {
  beforeEach(() => {
    cy.login('standard_user');
  });

  it('adds two products', () => {
    cy.get('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    cy.get('[data-test="add-to-cart-sauce-labs-bike-light"]').click();
    cy.get('.shopping_cart_badge').should('have.text', '2');
  });

  it('removes a product', () => {
    cy.get('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    cy.get('[data-test="remove-sauce-labs-backpack"]').click();
    cy.get('.shopping_cart_badge').should('not.exist');
  });

  it('shows the cart page', () => {
    cy.get('.shopping_cart_link').click();
    cy.wait(1000);
    cy.log('cart page opened');
  });

  it('continues shopping from the cart', () => {
    cy.get('.shopping_cart_link').click();
    cy.contains('button', 'Continue Shopping').click();
    cy.location('pathname').should('eq', '/inventory.html');
  });
});
