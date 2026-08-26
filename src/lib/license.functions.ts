import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const verifySchema = z.object({ key: z.string().min(1).max(64) });

const issueSchema = z.object({
  password: z.string().min(1).max(200),
  plan: z.enum(["trial", "pro", "studio"]),
  days: z.number().int().min(0).max(3650),
  count: z.number().int().min(1).max(50),
});

export const verifyLicense = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => verifySchema.parse(data))
  .handler(async ({ data }) => {
    const { verifyKey } = await import("./license/keys.server");
    return verifyKey(data.key);
  });

export const issueLicenses = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => issueSchema.parse(data))
  .handler(async ({ data }) => {
    const { issueKey, checkAdminPassword } = await import("./license/keys.server");
    if (!checkAdminPassword(data.password)) {
      return { ok: false as const, error: "unauthorized" as const };
    }
    const keys = [];
    for (let i = 0; i < data.count; i += 1) {
      keys.push(await issueKey({ plan: data.plan, days: data.days }));
    }
    return { ok: true as const, keys };
  });
