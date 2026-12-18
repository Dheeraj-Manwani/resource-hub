CREATE TABLE "prompt_folders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prompts" DROP CONSTRAINT "prompts_project_id_projects_id_fk";
--> statement-breakpoint
ALTER TABLE "prompts" ALTER COLUMN "project_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "nav_layout" jsonb;--> statement-breakpoint
ALTER TABLE "prompts" ADD COLUMN "folder_id" uuid;--> statement-breakpoint
ALTER TABLE "prompt_folders" ADD CONSTRAINT "prompt_folders_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_folders" ADD CONSTRAINT "prompt_folders_parent_id_prompt_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."prompt_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prompt_folders_user_idx" ON "prompt_folders" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_folder_id_prompt_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."prompt_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompts" ADD CONSTRAINT "prompts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prompts_user_folder_idx" ON "prompts" USING btree ("user_id","folder_id");