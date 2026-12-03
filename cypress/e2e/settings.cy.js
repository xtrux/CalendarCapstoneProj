describe('Settings', () => {
  it('changes the username successfully', () => {
    cy.registerAndLogin().then(() => {
      const newUsername = `changedname${Date.now()}`;
      cy.visit('/settings');
      cy.get('#username').clear().type(newUsername);
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changeUsername'))
        .submit();

      // cy.contains(newUsername);
      cy.contains('.alert-success', 'Username updated!'); // wait for the save to finish

      // The home page greets the user by name, so the new name should be there.
      cy.visit('/');
      cy.contains(`welcome ${newUsername}`);
    });
  });

  it('changes the email successfully', () => {
    cy.registerAndLogin().then((user) => {
      const newEmail = `changedemail${Date.now()}@example.com`;
      cy.visit('/settings');
      cy.get('#email').clear().type(newEmail);
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changeEmail'))
        .submit();
      cy.contains('.alert-success', 'email updated!'); // wait for the save to finish
      // Confirm it actually stuck by logging out and back in with the new
      // email (same password as before, since we only changed the email).
      cy.switchUser({ email: newEmail, password: user.password });
    });
  });

  it('changes the password successfully and can log in with the new one', () => {
    cy.registerAndLogin().then((user) => {
      const newPassword = 'NewPassword123';
      cy.visit('/settings');
      cy.get('#oldPass').type(user.password);
      cy.get('#newPass').type(newPassword);
      cy.get('#newPass_confirmation').type(newPassword);
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changePassword'))
        .submit();
      cy.contains('.alert-success', 'Password updated!'); // wait for the save to finish
      // Log out and confirm the new password actually works.
      cy.switchUser({ email: user.email, password: newPassword });
    });
  });

  it('rejects changing the password with an incorrect current password', () => {
    cy.registerAndLogin().then(() => {
      cy.visit('/settings');
      cy.get('#oldPass').type('TotallyWrongPassword1');
      cy.get('#newPass').type('NewPassword123');
      cy.get('#newPass_confirmation').type('NewPassword123');
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changePassword'))
        .submit();
      cy.contains('Old Password is Incorrect').should('be.visible');
      // cy.get('.text-danger, .invalid-feedback').should('exist');
    });
  });

  it('deletes the account and the user can no longer log in', () => {
    cy.registerAndLogin().then((user) => {
      cy.visit('/settings');
      cy.get('#password').type(user.password);

      cy.get('form')
        .filter((_, form) => form.action.endsWith('/deleteUser'))
        .submit();
      cy.confirmDialog();

      // Should land back on a public page (home/login), not settings.
      cy.url().should('not.include', '/settings');

      // Trying to log back in with the deleted account should fail.
      cy.loginAs(user.email, user.password);
      cy.contains('.text-danger', /invalid email or pass/i).should('be.visible');
      cy.url().should('include', '/login');
    });
  });

  // Change email case 2: the design doc's example "test2@test".
  it('rejects an invalid email address', () => {
    cy.registerAndLogin().then((user) => {
      cy.visit('/settings');
      cy.get('#email').clear().type('test2@test');
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changeEmail'))
        .submit();

      cy.contains('.text-danger', /valid email address/i).should('be.visible');

      // The old email still works.
      cy.switchUser(user);
    });
  });

  // Change username case 2: a name someone else already has.
  it('rejects a username that is already taken', () => {
    cy.registerNewUser().then((existing) => {
      cy.registerAndLogin().then(() => {
        cy.visit('/settings');
        cy.get('#username').clear().type(existing.username);
        cy.get('form')
          .filter((_, form) => form.action.endsWith('/changeUsername'))
          .submit();

        cy.contains('.text-danger', /has already been taken/i).should('be.visible');
      });
    });
  });

  // PFP case 1: upload a valid image.
  it('uploads a profile picture', () => {
    cy.registerAndLogin().then(() => {
      cy.visit('/settings');
      cy.get('img[alt="Profile picture"]').should('not.exist'); // initials shown instead

      cy.get('#profile_picture').selectFile('cypress/fixtures/avatar.png');
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changeProfilePicture'))
        .submit();

      cy.get('.alert-success').should('be.visible');
      cy.get('img[alt="Profile picture"]')
        .should('have.length.at.least', 1)
        .and('have.attr', 'src')
        .and('include', '/storage/profile_pictures/');
    });
  });

  // PFP case 2: a file that isn't an image is refused.
  it('rejects a file that is not an image', () => {
    cy.registerAndLogin().then(() => {
      cy.visit('/settings');
      cy.get('#profile_picture').selectFile('cypress/fixtures/not-an-image.txt');
      cy.get('form')
        .filter((_, form) => form.action.endsWith('/changeProfilePicture'))
        .submit();

      cy.contains('.text-danger', /must be an image|must be a file of type/i).should('be.visible');
      cy.get('img[alt="Profile picture"]').should('not.exist');
    });
  });
});
