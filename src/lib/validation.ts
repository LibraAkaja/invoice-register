import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .pipe(z.email("Enter a valid email")),
  password: z.string().min(1, "Password is required"),
});

export function fieldErrors(err: z.ZodError): Record<string, string> {
    const out: Record<string, string> = {};
    for(const issue of err.issues) {
        const key = String(issue.path[0] ?? "form");
        if(!out[key]) out[key] = issue.message;
    }
    return out;
}