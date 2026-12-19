// Seed tickets for the simulated helpdesk API. This file is provided.
// T-099 was imported from the previous helpdesk and has no status, so a
// client that trusts the server's data will show it as a broken ticket.
export const TICKETS = [
  { id: 'T-101', subject: 'Cannot reset my password', customer: 'Ada Park', priority: 'high', createdAt: '2026-12-15T09:12:00Z', status: 'open' },
  { id: 'T-102', subject: 'Invoice shows the wrong address', customer: 'Bo Chen', priority: 'normal', createdAt: '2026-12-15T10:40:00Z', status: 'assigned', assignee: 'Sam Ortiz' },
  { id: 'T-103', subject: 'Refund for a duplicate order', customer: 'Cy Diaz', priority: 'normal', createdAt: '2026-12-14T16:05:00Z', status: 'resolved', assignee: 'Priya Nair', resolution: 'Refunded the duplicate charge' },
  { id: 'T-104', subject: 'App crashes when I upload a photo', customer: 'Dee Moss', priority: 'urgent', createdAt: '2026-12-16T08:30:00Z', status: 'open' },
  { id: 'T-099', subject: 'Imported from the old helpdesk', customer: 'Eli Ford', priority: 'low', createdAt: '2026-11-02T12:00:00Z' },
  { id: 'T-105', subject: 'Change the email on my account', customer: 'Fay Kim', priority: 'low', createdAt: '2026-12-16T11:15:00Z', status: 'assigned', assignee: 'Priya Nair' },
];
