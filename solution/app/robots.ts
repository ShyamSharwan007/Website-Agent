import type { MetadataRoute } from "next";

// Step 1: robots.txt says which paths automated clients are welcome on.
// It is a polite request, not a security control: step 4 enforces the rules.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/llms.txt", "/agents", "/agents.md", "/openapi.json"],
        disallow: ["/login", "/signup", "/notes", "/settings", "/api/auth/"],
      },
    ],
  };
}
