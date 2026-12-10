ALTER TABLE `email_templates` ADD `preview` varchar(200) DEFAULT '' NOT NULL;--> statement-breakpoint
-- A row now means "edited by the Super Admin"; unedited seeded copies follow src/emails/template-defaults.ts.
DELETE FROM `email_templates` WHERE `updated_by` IS NULL;
