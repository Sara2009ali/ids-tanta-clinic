import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/scheduler/persistence", () => ({
  // Simulates "a run is already in progress" so the handler returns
  // without touching the database or any job.
  claimSchedulerRun: vi.fn(async () => null),
  finishSchedulerRun: vi.fn(async () => undefined),
}));

const { GET, POST } = await import("./route");
const { claimSchedulerRun } = await import("@/lib/scheduler/persistence");

const CRON_SECRET = "cron-secret-value-123";
const SCHEDULER_SECRET = "scheduler-secret-value-456";

function request(method: "GET" | "POST", token?: string): Request {
  return new Request("https://example.test/api/scheduler/run", {
    method,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
  vi.stubEnv("DENTRA_SCHEDULER_SECRET", SCHEDULER_SECRET);
  vi.mocked(claimSchedulerRun).mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("scheduler route — GET (Vercel Cron)", () => {
  it("fails closed with 503 when CRON_SECRET isn't configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const response = await GET(request("GET", CRON_SECRET));
    expect(response.status).toBe(503);
    expect(claimSchedulerRun).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong token with 401", async () => {
    expect((await GET(request("GET"))).status).toBe(401);
    expect((await GET(request("GET", "nope"))).status).toBe(401);
    expect(claimSchedulerRun).not.toHaveBeenCalled();
  });

  it("doesn't accept the POST secret", async () => {
    expect((await GET(request("GET", SCHEDULER_SECRET))).status).toBe(401);
  });

  it("runs the scheduler with the right CRON_SECRET", async () => {
    const response = await GET(request("GET", CRON_SECRET));
    expect(response.status).toBe(200);
    expect(claimSchedulerRun).toHaveBeenCalledTimes(1);
  });
});

describe("scheduler route — POST (manual/external)", () => {
  it("doesn't accept the cron secret", async () => {
    expect((await POST(request("POST", CRON_SECRET))).status).toBe(401);
    expect(claimSchedulerRun).not.toHaveBeenCalled();
  });

  it("runs with DENTRA_SCHEDULER_SECRET", async () => {
    const response = await POST(request("POST", SCHEDULER_SECRET));
    expect(response.status).toBe(200);
    expect(claimSchedulerRun).toHaveBeenCalledTimes(1);
  });
});
