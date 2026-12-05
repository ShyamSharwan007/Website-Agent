import { problem } from "./problem";
import { checkForm, looksAutomated } from "./bot-defense";
import { verifyAgentSignature } from "./web-bot-auth";

// Steps 4 + 5: the checks shared by the login and signup forms.
// Returns a Response to send back if the request should be refused, otherwise
// the parsed form and the name of a verified agent (if the request was signed).
export async function guardForm(
  req: Request,
  page: "/login" | "/signup",
): Promise<{ refuse: Response } | { form: FormData; agent: string | null }> {
  // Step 5: a request signed by a trusted agent skips the browser-only checks.
  const agent = (await verifyAgentSignature(req))?.name ?? null;

  if (!agent) {
    const reason = looksAutomated(req);
    if (reason) {
      console.log(`[bot] blocked ${req.method} ${page}: ${reason}`);
      return {
        refuse: problem(
          403,
          "Automated logins are not allowed",
          "This form is for people. Agents should use an API key with the Notes API. See the docs link.",
          { llms_txt: "/llms.txt", reason },
        ),
      };
    }
  }

  const form = await req.formData();
  const result = checkForm(form);
  const back = (error: string) => Response.redirect(new URL(`${page}?error=${error}`, req.url), 303);

  // Don't tell a bot it hit the honeypot: answer exactly like a wrong password.
  if (result === "honeypot") return { refuse: back(page === "/login" ? "invalid" : "retry") };
  if (!agent && result !== "ok") return { refuse: back("retry") };

  return { form, agent };
}
