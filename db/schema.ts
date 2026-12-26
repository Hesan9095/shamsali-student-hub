import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const records = sqliteTable('records', {
 id: text('id').primaryKey(),
 kind: text('kind').notNull(),
 payload: text('payload').notNull(),
 owner: text('owner').notNull(),
 created: integer('created').notNull(),
});
