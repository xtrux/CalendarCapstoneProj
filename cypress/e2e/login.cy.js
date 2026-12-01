describe('Login', () => {
  it('logs in successfully with correct credentials', () => {
    cy.registerNewUser().then((user) => {
      cy.loginAs(user.email, user.password);
      cy.url().should('eq', Cypress.config().baseUrl + '/');
      cy.contains(user.username);
    });
  });

  it('rejects an incorrect password', () => {
    cy.registerNewUser().then((user) => {
      cy.loginAs(user.email, 'WrongPassword1');
      cy.contains('.text-danger', /invalid email or pass/i).should('be.visible');
      cy.url().should('include', '/login');
    });
  });

  it('rejects a non-existent email', () => {
    cy.loginAs(`doesnotexist${Date.now()}@example.com`, 'Password123');
    cy.contains('.text-danger', /invalid email or pass/i).should('be.visible');
    cy.url().should('include', '/login');
  });

  it('locks the account after 5 failed login attempts', () => {
    cy.registerNewUser().then((user) => {
      // 5 failed attempts in a row. The 5th is the one that actually sets
      // locked_until server-side (failed_login_attempts reaches 5 inside
      // that request), so the lock takes effect starting with attempt #6.
      for (let i = 0; i < 5; i++) {
        cy.loginAs(user.email, 'WrongPassword1');
        cy.get('.text-danger').should('be.visible'); // wait for this attempt to finish
      }

      // A 6th attempt, even with the CORRECT password, is refused.
      cy.loginAs(user.email, user.password);
      cy.contains('Account is locked').should('be.visible');
      cy.url().should('include', '/login');
    });
  });
});
