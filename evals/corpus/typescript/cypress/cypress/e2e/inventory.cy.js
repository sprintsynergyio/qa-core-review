describe('Inventory', () => {
  beforeEach(() => {
    cy.login('standard_user');
  });

  it('shows six products', () => {
    cy.get('.inventory_item').should('have.length', 6);
  });

  it('adds a product to the cart', () => {
    cy.get(':nth-child(1) > .inventory_item_description > .pricebar > .btn').click();
    cy.get('.shopping_cart_badge').should('have.text', '1');
  });

  it.only('sorts by price', () => {
    cy.get('[data-test="product-sort-container"]').select('lohi');
    cy.get('.inventory_item_price').first().should('have.text', '$7.99');
  });

  it('opens the menu', () => {
    cy.get('#react-burger-menu-btn').click();
    cy.get('.bm-menu').should('be.visible');
    cy.get('.bm-item-list a').should('have.length', 4);
  });
});
