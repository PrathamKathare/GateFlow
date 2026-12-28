-- CreateTable
CREATE TABLE "request_stats" (
    "api_id" UUID NOT NULL,
    "minute" TIMESTAMPTZ(3) NOT NULL,
    "route" TEXT NOT NULL,
    "ok" INTEGER NOT NULL,
    "limited" INTEGER NOT NULL,
    "client_error" INTEGER NOT NULL,
    "server_error" INTEGER NOT NULL,
    "latency_count" INTEGER NOT NULL,
    "latency_sum" DOUBLE PRECISION NOT NULL,
    "histogram" INTEGER[],

    CONSTRAINT "request_stats_pkey" PRIMARY KEY ("api_id","minute","route")
);

-- AddForeignKey
ALTER TABLE "request_stats" ADD CONSTRAINT "request_stats_api_id_fkey" FOREIGN KEY ("api_id") REFERENCES "apis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
