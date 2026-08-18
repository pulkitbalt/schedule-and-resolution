CREATE TABLE "agents" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "schedules" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "schedules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "schedule_assignments" (
    "id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "schedule_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tickets" (
    "id" UUID NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "agents_email_key" ON "agents"("email");

CREATE UNIQUE INDEX "schedules_identity_key"
    ON "schedules"("name", "start_at", "end_at");

CREATE INDEX "schedules_start_end_idx"
    ON "schedules"("start_at", "end_at");

CREATE UNIQUE INDEX "schedule_assignments_unique_pair"
    ON "schedule_assignments"("schedule_id", "agent_id");

CREATE INDEX "schedule_assignments_agent_idx"
    ON "schedule_assignments"("agent_id", "schedule_id");

CREATE INDEX "tickets_created_at_idx" ON "tickets"("created_at" DESC);

ALTER TABLE "schedule_assignments"
    ADD CONSTRAINT "schedule_assignments_schedule_id_fkey"
    FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "schedule_assignments"
    ADD CONSTRAINT "schedule_assignments_agent_id_fkey"
    FOREIGN KEY ("agent_id") REFERENCES "agents"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
