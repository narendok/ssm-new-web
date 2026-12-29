import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const assistantRequest = z.object({
  message: z.string().trim().min(1).max(3000),
});

export const askPortalAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(assistantRequest)
  .handler(async ({ data, context }): Promise<{ answer: string }> => {
    const { data: memberships, error: membershipError } =
      await context.supabase.rpc("resolve_test_membership");
    if (membershipError) throw new Error("Could not verify your portal membership.");
    if (!memberships?.length)
      throw new Error("An active portal membership is required to use voice assist.");

    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) {
      throw new Error(
        "AI voice assist is not configured yet. Add OPENAI_API_KEY to the server environment.",
      );
    }

    const model = process.env["OPENAI_MODEL"] || "gpt-4.1-mini";
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        store: false,
        max_output_tokens: 500,
        instructions:
          "You are SSM One's voice helper. Help users understand how to navigate and use a project-management and company-operations portal. Reply in the language the user used, keep answers concise, and ask a short clarification when needed. You do not have access to portal records, user permissions, or current screen contents. Never claim to have checked or changed anything. Do not ask for passwords, API keys, or confidential employee/customer information. You cannot execute actions or modify records.",
        input: data.message,
      }),
    });

    if (!response.ok) {
      // Avoid exposing provider response details or credentials to the browser.
      console.error(`[Portal AI] OpenAI request failed (${response.status}).`);
      throw new Error("The AI assistant could not respond just now. Please try again.");
    }

    const result = (await response.json()) as {
      output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
    };
    const answer = result.output
      ?.flatMap((item) => item.content ?? [])
      .filter((item) => item.type === "output_text")
      .map((item) => item.text ?? "")
      .join("\n")
      .trim();

    if (!answer) throw new Error("The AI assistant returned an empty response. Please try again.");
    return { answer };
  });
