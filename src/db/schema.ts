// src/db/schema.ts
import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const albums = pgTable('albums', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  userUid: text('user_uid').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  eventDate: text('event_date').notNull(),
  coverImageUrl: text('cover_image_url').notNull(),
  musicTrack: text('music_track').notNull(),
  musicCustomDataUrl: text('music_custom_data_url'),
  themeStyle: text('theme_style').notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const albumPages = pgTable('album_pages', {
  id: serial('id').primaryKey(),
  albumId: integer('album_id')
    .references(() => albums.id, { onDelete: 'cascade' })
    .notNull(),
  pageIndex: integer('page_index').notNull(),
  imageUrl: text('image_url').notNull(),
  caption: text('caption').notNull(),
  dateNote: text('date_note'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').notNull(),
  userEmail: text('user_email').notNull(),
  planName: text('plan_name').notNull().default('pro_30_days'),
  status: text('status').notNull().default('created'),
  amountPaise: integer('amount_paise').notNull(),
  currency: text('currency').notNull().default('INR'),
  razorpayOrderId: text('razorpay_order_id').notNull().unique(),
  razorpayPaymentId: text('razorpay_payment_id'),
  razorpaySignature: text('razorpay_signature'),
  startsAt: timestamp('starts_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const albumsRelations = relations(albums, ({ many }) => ({
  pages: many(albumPages),
}));

export const albumPagesRelations = relations(albumPages, ({ one }) => ({
  album: one(albums, {
    fields: [albumPages.albumId],
    references: [albums.id],
  }),
}));
