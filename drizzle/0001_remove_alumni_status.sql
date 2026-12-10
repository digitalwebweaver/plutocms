-- Q6 (2026-12-08): no alumni status. A member who leaves is deactivated (page hidden, data kept).
UPDATE `members` SET `status` = 'deactivated' WHERE `status` = 'alumni';--> statement-breakpoint
UPDATE `members` SET `membership_status` = NULL WHERE `membership_status` = 'alumni';--> statement-breakpoint
ALTER TABLE `members` MODIFY COLUMN `status` enum('active','on_hold','suspended','deactivated') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `members` MODIFY COLUMN `membership_status` enum('active','expiring_soon','expired','on_hold');--> statement-breakpoint
-- No third-party CAPTCHA (FR-AUTH-013): the setting is replaced by publicFormLimitPerHour.
DELETE FROM `settings` WHERE `group` = 'security' AND `key` = 'captchaOnPublicForms';
