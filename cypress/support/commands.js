// Custom Cypress commands shared across spec files.
//
// NOTE: These assume the following field `id`/`name` attributes on your Blade
// forms. Adjust the selectors below if your actual markup differs:
//
//   register.blade.php : #username, #email, #password, #password_confirmation
//   login.blade.php    : #email, #password
//   settings.blade.php : #username (changeUsername form)
//                         #email (changeEmail form)
//                         #oldPass, #newPass, #newPass_confirmation (changePassword form)
//                         #password (delete account form)

/**
 * Registers a brand-new user through the UI (not via API), since there's no
 * API endpoint for this app — everything goes through the web routes.
 * Returns the generated credentials so the caller can use them.
 */
Cypress.Commands.add('registerNewUser', () => {
  const unique = Date.now();
  const user = {
    username: `testuser${unique}`,
    email: `testuser${unique}@example.com`,
    password: 'Password123',
  };

  cy.visit('/register');
  cy.get('#username').type(user.username);
  cy.get('#email').type(user.email);
  cy.get('#password').type(user.password);
  cy.get('#password_confirmation').type(user.password);
  cy.get('form').contains('button', /sign up|register|create/i).click();

  // Should land back on /login with a success message.
  cy.url().should('include', '/login');

  return cy.wrap(user);
});

/**
 * Logs in through the UI with the given credentials.
 */
Cypress.Commands.add('loginAs', (email, password) => {
  cy.visit('/login');
  cy.get('#email').type(email);
  cy.get('#password').type(password);
  cy.get('form').contains('button', /sign in|log in|login/i).click();
});

/**
 * Convenience: registers a fresh user AND logs them in, for specs that need
 * an authenticated session (e.g. settings tests) but don't care about the
 * registration/login flow itself.
 */
Cypress.Commands.add('registerAndLogin', () => {
  return cy.registerNewUser().then((user) => {
    cy.loginAs(user.email, user.password);
    cy.url().should('eq', Cypress.config().baseUrl + '/');
    return cy.wrap(user);
  });
});

/**
 * /logout is a POST-only route (there's no GET page for it), so cy.visit()
 * won't work. This submits the actual "Log Out" form in the nav instead.
 * Only works on a page that renders the nav (i.e. not login/register, which
 * set hide-nav="true").
 */
Cypress.Commands.add('logout', () => {
  cy.get('form[action="/logout"]').submit();
});
// ---- Group and calendar helpers (groups.cy.js, calendar.cy.js, theme.cy.js) ----

/**
 * Creates a group through the sidebar's "+ Create Group" modal.
 * The app redirects to the new group's settings page (/group/{id}).
 * Yields the new group's id.
 */
Cypress.Commands.add('createGroup', (name) => {
  cy.contains('button', '+ Create Group').click();
  cy.get('#groupName').should('be.visible').type(name);
  cy.get('#createGroupModal').contains('button', 'Create').click();
  cy.location('pathname').should('match', /^\/group\/\d+$/);
  return cy.location('pathname').then((path) => path.split('/')[2]);
});

/**
 * Joins a group through the sidebar's "Join Group" modal.
 */
Cypress.Commands.add('joinGroup', (code) => {
  cy.contains('button', 'Join Group').click();
  cy.get('#inviteCode').should('be.visible').type(code);
  cy.get('#joinGroupModal').contains('button', 'Join').click();
});

/**
 * Reads the invite code from a group settings page (/group/{id}).
 * Yields the code.
 */
Cypress.Commands.add('readInviteCode', (groupId) => {
  cy.visit(`/group/${groupId}`);
  return cy
    .contains('Invite code:')
    .invoke('text')
    .then((text) => text.replace('Invite code:', '').trim());
});

/**
 * The calendar cell button for a date (YYYY-MM-DD) on the current page.
 */
Cypress.Commands.add('dayCell', (date) => {
  return cy.get(`form.availability-toggle input[name="date"][value="${date}"]`)
    .parent('form')
    .find('button.calendar-cell');
});

/**
 * Admin creates a group, a second user registers and joins it.
 * Ends logged in as the admin. Yields { admin, member, groupId, groupName }.
 */
Cypress.Commands.add('setupGroupWithMember', () => {
  const ctx = { groupName: `Group ${Date.now()}` };

  return cy.registerAndLogin().then((admin) => {
    ctx.admin = admin;
    cy.createGroup(ctx.groupName).then((id) => { ctx.groupId = id; });
    cy.wrap(null).then(() => cy.readInviteCode(ctx.groupId)).then((code) => { ctx.code = code; });
    cy.logout();
    cy.url().should('eq', Cypress.config().baseUrl + '/');

    cy.registerAndLogin().then((member) => {
      ctx.member = member;
      cy.joinGroup(ctx.code);
      cy.location('pathname').should('eq', `/group/${ctx.groupId}`);
      cy.contains('li', member.username);
      cy.switchUser(ctx.admin);
    });

    return cy.wrap(null).then(() => ctx);
  });
});

/**
 * Logs out, then logs in as another user, waiting for each step to finish.
 */
Cypress.Commands.add('switchUser', (user) => {
  cy.logout();
  cy.url().should('eq', Cypress.config().baseUrl + '/');
  cy.loginAs(user.email, user.password);
  cy.url().should('eq', Cypress.config().baseUrl + '/');
});


Cypress.Commands.add('eventChip', (date, name) => {
  return cy.dayCell(date).parents('.cal-cell-wrap').contains('.cal-event-chip', name);
});


Cypress.Commands.add('confirmDialog', () => {
  cy.get('#confirmModal').should('be.visible');
  cy.get('#confirmModalOk').click();
});