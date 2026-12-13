CREATE TABLE "model_settings" (
	"deployment_id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"base_url" text NOT NULL,
	"model" text NOT NULL,
	"reasoning" text,
	"encrypted_key" text,
	"use_deployment_key" boolean NOT NULL,
	"revision" uuid NOT NULL
);
