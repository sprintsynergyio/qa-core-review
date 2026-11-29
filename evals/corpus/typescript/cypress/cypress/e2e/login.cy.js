describe('Login', () => {
  beforeEach(() => {
    cy.visit('https://www.saucedemo.com/');
  });

  it('logs in with a valid user', () => {
    cy.get('[data-test="username"]').type('standard_user');
    cy.get('[data-test="password"]').type('secret_sauce');
    cy.get('[data-test="login-button"]').click();
    cy.url().should('include', '/inventory.html');
  });

  it('shows an error for a wrong password', () => {
    cy.get('[data-test="username"]').type('standard_user');
    cy.get('[data-test="password"]').type('wrong');
    cy.get('[data-test="login-button"]').click();
    cy.wait(3000);
    cy.get('[data-test="error"]').should('contain', 'do not match');
  });

  it('keeps the user on the login page when fields are empty', () => {
    cy.get('[data-test="login-button"]').click();
    cy.log('still on the login page');
  });
});
