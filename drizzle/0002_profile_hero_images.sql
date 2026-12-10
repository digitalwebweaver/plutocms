ALTER TABLE `profiles` ADD `avatar_media_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `profiles` ADD `logo_media_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `profiles` ADD `cover_media_id` bigint unsigned;--> statement-breakpoint
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_avatar_media_id_media_id_fk` FOREIGN KEY (`avatar_media_id`) REFERENCES `media`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_logo_media_id_media_id_fk` FOREIGN KEY (`logo_media_id`) REFERENCES `media`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `profiles` ADD CONSTRAINT `profiles_cover_media_id_media_id_fk` FOREIGN KEY (`cover_media_id`) REFERENCES `media`(`id`) ON DELETE set null ON UPDATE no action;