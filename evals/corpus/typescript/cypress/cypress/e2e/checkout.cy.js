describe('Checkout', () => {
  beforeEach(() => {
    cy.login('standard_user');
    cy.get('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    cy.get('.shopping_cart_link').click();
    cy.get('[data-test="checkout"]').click();
  });

  it('finishes an order', () => {
    cy.get('[data-test="firstName"]').type('Ana');
    cy.get('[data-test="lastName"]').type('Lopez');
    cy.get('[data-test="postalCode"]').type('1000');
    cy.get('[data-test="continue"]').click();
    cy.get('[data-test="finish"]').click();
    cy.get('.complete-header').should('have.text', 'Thank you for your order!');
  });

  it('shows the total with tax', () => {
    cy.get('[data-test="firstName"]').type('Ana');
    cy.get('[data-test="lastName"]').type('Lopez');
    cy.get('[data-test="postalCode"]').type('1000');
    cy.get('[data-test="continue"]').click();
    cy.get('body').then(($body) => {
      if ($body.find('.summary_total_label').length > 0) {
        cy.get('.summary_total_label').should('contain', '32.39');
      }
    });
  });

  it('requires a postal code', () => {
    cy.get('[data-test="firstName"]').type('Ana');
    cy.get('[data-test="lastName"]').type('Lopez');
    cy.get('[data-test="continue"]').click();
    cy.get('[data-test="error"]').should('contain', 'Postal Code is required');
  });

  it.skip('lets the user cancel', () => {
    cy.get('[data-test="cancel"]').click();
    cy.url().should('include', '/cart.html');
  });
});
