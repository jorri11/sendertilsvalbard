import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const companies = sqliteTable('companies', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	website: text('website'),
	ships_to_svalbard: integer('ships_to_svalbard').notNull().default(0),
	vat_refund: integer('vat_refund').notNull().default(0),
	shipping_methods: text('shipping_methods'),
	categories: text('categories'),
	notes: text('notes'),
	source_url: text('source_url'),
	status: text('status').notNull().default('published'),
	updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const submissions = sqliteTable('submissions', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	company_id: integer('company_id').references(() => companies.id, { onDelete: 'set null' }),
	submission_type: text('submission_type').notNull().default('new_company'),
	company_name: text('company_name').notNull(),
	website: text('website'),
	ships_to_svalbard: integer('ships_to_svalbard').notNull().default(0),
	vat_refund: integer('vat_refund').notNull().default(0),
	shipping_methods: text('shipping_methods'),
	categories: text('categories'),
	notes: text('notes'),
	source_url: text('source_url'),
	status: text('status').notNull().default('pending'),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const users = sqliteTable('users', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	email: text('email').notNull().unique(),
	password_hash: text('password_hash').notNull(),
	is_superuser: integer('is_superuser').notNull().default(0),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const sessions = sqliteTable('sessions', {
	id: text('id').primaryKey(),
	user_id: integer('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	expires_at: text('expires_at').notNull(),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const adminRequests = sqliteTable('admin_requests', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	email: text('email').notNull(),
	message: text('message'),
	status: text('status').notNull().default('pending'),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const adminInvites = sqliteTable('admin_invites', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	email: text('email').notNull(),
	code_hash: text('code_hash').notNull().unique(),
	admin_request_id: integer('admin_request_id').references(() => adminRequests.id, { onDelete: 'set null' }),
	created_by: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
	expires_at: text('expires_at').notNull(),
	used_at: text('used_at'),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
});

export const pageviews = sqliteTable('pageviews', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	date: text('date').notNull(),
	path: text('path').notNull(),
	referrer_source: text('referrer_source').notNull().default('direct'),
	device_type: text('device_type').notNull().default('unknown'),
	views: integer('views').notNull().default(0),
	updated_at: text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
	created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)
}, (table) => [
	uniqueIndex('pageviews_daily_dimension_unique').on(
		table.date,
		table.path,
		table.referrer_source,
		table.device_type
	)
]);
