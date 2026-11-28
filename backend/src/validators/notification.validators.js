import { optionalEnum, paginationQuery } from './common.js';

export const listNotificationsQuery = paginationQuery.extend({
  status: optionalEnum(['all', 'unread', 'read'], 'status'),
});
