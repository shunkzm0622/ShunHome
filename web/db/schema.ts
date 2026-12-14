import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const homes=sqliteTable('homes',{
 owner:text('owner').primaryKey(),
 rev:integer('rev').notNull(),
 data:text('data').notNull()
})
