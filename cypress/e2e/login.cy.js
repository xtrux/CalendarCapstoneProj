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

  // Login case 2 (F1.8): after a wrong password, the user can reset it.
  it('offers a password reset link after a failed login', () => {
    cy.registerNewUser().then((user) => {
      cy.loginAs(user.email, 'WrongPassword1');
      cy.contains('.text-danger', /invalid email or pass/i).should('be.visible');

      cy.contains('a', 'Forgot password?').should('be.visible').click();
      cy.location('pathname').should('eq', '/forgot-password');
    });
  });

  // "Login / Registration case 1": blank fields.
  it('blocks blank fields and says which ones are missing', () => {
    cy.visit('/login');
    cy.get('form[action="/login"]').contains('button', 'Log in').click();

    // The browser refuses to submit because both fields are required.
    cy.location('pathname').should('eq', '/login');
    cy.get('#email').then(($input) => expect($input[0].validity.valueMissing).to.be.true);
    cy.get('#password').then(($input) => expect($input[0].validity.valueMissing).to.be.true);

    // Skip the browser's check: the server rejects it too and names each field.
    cy.get('form[action="/login"]').submit();
    cy.contains('.text-danger', /email field is required/i).should('be.visible');
    cy.contains('.text-danger', /password field is required/i).should('be.visible');
  });

  // NF1: an SQL injection attempt is just a failed login.
  it('treats an SQL injection attempt as a normal failed login', () => {
    cy.visit('/login');
    // type="email" would stop the browser sending this, so allow any text.
    cy.get('#email').invoke('attr', 'type', 'text').type("' OR '1'='1");
    cy.get('#password').type('anything');
    cy.get('form[action="/login"]').submit();

    cy.get('.text-danger').should('be.visible');
    cy.location('pathname').should('eq', '/login');

    // Still logged out: /settings redirects to the login page.
    cy.request({ url: '/settings', followRedirect: false }).its('status').should('eq', 302);
  });
});
