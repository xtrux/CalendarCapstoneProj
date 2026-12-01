// Weeks 10–11: the Create Event popup, viewing events and deleting them (F5).
//
// Rule being tested: any member can create an event on any day from today
// on, even if some members are busy (the popup shows who is). Only the
// event's creator or the group admin can delete it.

// A date N days from today, as YYYY-MM-DD (UTC, like the server's today()).
const daysFromToday = (days) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const calendarFor = (groupId, date) => cy.visit(`/group/${groupId}/calendar?date=${date}`);

// Opens the popup, picks a date and waits until the who's-free check is done.
const openCreateEvent = (date) => {
  cy.contains('button', '+ Create Event').click();
  cy.get('#createEventModal').should('be.visible');
  cy.get('#eventDate').clear().type(date);
  cy.get('#eventBlockedReason').should('contain', 'that day');
  cy.get('#eventSubmit').should('be.enabled');
};

const createEvent = (date, name, description = '') => {
  openCreateEvent(date);
  cy.get('#eventName').type(name);
  if (description) cy.get('#eventDescription').type(description);
  cy.get('#eventSubmit').click();
  // The label only exists after the page reloads with the saved event.
  cy.eventChip(date, name).should('exist');
};

describe('Create Event popup', () => {
  beforeEach(() => {
    cy.registerAndLogin();
    cy.createGroup(`Events ${Date.now()}`).as('groupId');
  });

  it('opens from the toolbar and only enables Create once a valid date is picked', () => {
    cy.get('@groupId').then((id) => cy.visit(`/group/${id}/calendar`));

    cy.contains('button', '+ Create Event').click();
    cy.get('#createEventModal').should('be.visible');

    // No date yet.
    cy.get('#eventBlockedReason').should('contain', 'Pick a date');
    cy.get('#eventSubmit').should('be.disabled');

    // The day before the earliest allowed date (min = the server's today).
    cy.get('#eventDate').invoke('attr', 'min').then((min) => {
      const yesterday = new Date(`${min}T00:00:00Z`);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);

      cy.get('#eventDate').clear().type(yesterday.toISOString().slice(0, 10));
      cy.get('#eventBlockedReason').should('contain', "can't create an event in the past");
      cy.get('#eventSubmit').should('be.disabled');
    });

    // A future date: everyone (just us) is free.
    cy.get('#eventDate').clear().type(daysFromToday(14));
    cy.get('#eventBlockedReason').should('contain', 'Everyone is free that day');
    cy.get('#eventMembers li').should('have.length', 1).and('contain', 'Free');
    cy.get('#eventSubmit').should('be.enabled');

    // Cancel closes it without creating anything.
    cy.get('#createEventModal').contains('button', 'Cancel').click();
    cy.get('#createEventModal').should('not.be.visible');
    cy.get('.cal-event-chip').should('not.exist');
  });

  it('pre-fills the date of a searched day', () => {
    const date = daysFromToday(10);
    cy.get('@groupId').then((id) => calendarFor(id, date));

    cy.contains('button', '+ Create Event').click();
    cy.get('#eventDate').should('have.value', date);
    cy.get('#eventBlockedReason').should('contain', 'Everyone is free that day');
  });

  it('creates an event and shows it on its day', () => {
    const date = daysFromToday(14);
    cy.get('@groupId').then((id) => calendarFor(id, date));

    createEvent(date, 'Team Lunch', 'Pizza at noon');

    cy.eventChip(date, 'Team Lunch').should('be.visible');
  });

  it('shows user-typed HTML as plain text, not markup', () => {
    const date = daysFromToday(14);
    cy.get('@groupId').then((id) => calendarFor(id, date));

    createEvent(date, '<b>Bold party</b>');

    cy.eventChip(date, '<b>Bold party</b>').find('b').should('not.exist');
  });
});

describe('Viewing and deleting events', () => {
  beforeEach(() => {
    cy.registerAndLogin().as('creator');
    cy.createGroup(`Events ${Date.now()}`).as('groupId');
  });

  it('opens an event to see its details', () => {
    const date = daysFromToday(14);
    cy.get('@groupId').then((id) => calendarFor(id, date));
    createEvent(date, 'Team Lunch', 'Pizza at noon');

    cy.eventChip(date, 'Team Lunch').click();

    cy.get('#viewEventModal').should('be.visible');
    cy.get('#viewEventName').should('have.text', 'Team Lunch');
    cy.get('#viewEventDescription').should('have.text', 'Pizza at noon');
    cy.get('@creator').then((creator) => {
      cy.get('#viewEventMeta').should('contain', `Created by ${creator.username}`);
    });

    cy.get('#viewEventModal').contains('button', 'Close').click();
    cy.get('#viewEventModal').should('not.be.visible');
  });

  it('says so when an event has no description', () => {
    const date = daysFromToday(14);
    cy.get('@groupId').then((id) => calendarFor(id, date));
    createEvent(date, 'Quiet day');

    cy.eventChip(date, 'Quiet day').click();
    cy.get('#viewEventDescription').should('have.text', 'No description.');
  });

  it('lets the creator delete their event after confirming', () => {
    const date = daysFromToday(14);
    cy.get('@groupId').then((id) => calendarFor(id, date));
    createEvent(date, 'Team Lunch');

    cy.eventChip(date, 'Team Lunch').click();
    cy.get('#viewEventDelete').should('be.visible').click();

    // Step 2 appears; "Keep it" backs out.
    cy.get('#viewEventDeleteForm').should('be.visible');
    cy.contains('button', 'Keep it').click();
    cy.get('#viewEventDeleteForm').should('not.be.visible');
    cy.get('#viewEventDelete').should('be.visible');

    // Now actually delete it.
    cy.get('#viewEventDelete').click();
    cy.contains('button', 'Yes, delete').click();

    cy.get('.cal-event-chip').should('not.exist');
  });
});

describe('Events with two members', () => {
  // Ends logged in as the admin. Yields { admin, member, groupId, groupName }.
  beforeEach(() => {
    cy.setupGroupWithMember().as('ctx');
  });

  it('shows who is busy but still lets you create the event', () => {
    const date = daysFromToday(14);

    cy.get('@ctx').then(({ admin, member, groupId }) => {
      // The member marks the day busy.
      cy.switchUser(member);
      calendarFor(groupId, date);
      cy.dayCell(date).click();
      cy.dayCell(date).should('contain', "You're busy");

      // The admin sees that in the popup and creates the event anyway.
      cy.switchUser(admin);
      calendarFor(groupId, date);
      openCreateEvent(date);

      cy.get('#eventBlockedReason')
        .should('contain', '1 of 2 members are busy that day')
        .and('contain', 'You can still create the event');
      cy.contains('#eventMembers li', member.username).should('contain', 'Busy');
      cy.contains('#eventMembers li', admin.username).should('contain', 'Free');

      cy.get('#eventName').type('Planning meeting');
      cy.get('#eventSubmit').click();

      cy.eventChip(date, 'Planning meeting').should('be.visible');
      cy.dayCell(date).should('have.class', 'status-half');
    });
  });

  it('a member sees the event but cannot delete the admin\'s event', () => {
    const date = daysFromToday(14);

    cy.get('@ctx').then(({ member, groupId }) => {
      calendarFor(groupId, date);
      createEvent(date, 'Admin event');

      cy.switchUser(member);
      calendarFor(groupId, date);

      cy.eventChip(date, 'Admin event').click();
      cy.get('#viewEventName').should('have.text', 'Admin event');
      cy.get('#viewEventDelete').should('not.be.visible');
    });
  });

  it('the admin can delete an event a member created', () => {
    const date = daysFromToday(14);

    cy.get('@ctx').then(({ admin, member, groupId }) => {
      cy.switchUser(member);
      calendarFor(groupId, date);
      createEvent(date, 'Member event');

      cy.switchUser(admin);
      calendarFor(groupId, date);

      cy.eventChip(date, 'Member event').click();
      cy.get('#viewEventDelete').should('be.visible').click();
      cy.contains('button', 'Yes, delete').click();

      cy.get('.cal-event-chip').should('not.exist');
    });
  });
});