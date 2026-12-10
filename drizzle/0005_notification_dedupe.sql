ALTER TABLE `notification_log` ADD `dedupe_key` varchar(191);--> statement-breakpoint
ALTER TABLE `notification_log` ADD CONSTRAINT `notification_log_dedupe_uq` UNIQUE(`dedupe_key`);