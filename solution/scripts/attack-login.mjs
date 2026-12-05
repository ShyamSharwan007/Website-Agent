// Step 4: simulate a password-guessing bot that pretends to be a browser.
// It loads the login page (to get the timing token), waits, then fires many
// wrong passwords with browser-like headers. Watch the rate limit kick in.
//
//   node scripts/attack-login.mjs http://localhost:3000 demo@example.com 20
const [base = "http://localhost:3000", email = "demo@example.com", count = "20"] = process.argv.slice(2);

const browserHeaders = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  "Sec-Fetch-Site": "same-origin",
  Origin: base,
};

const page = await (await fetch(`${base}/login`, { headers: browserHeaders })).text();
const ft = page.match(/name="ft" value="([^"]+)"/)?.[1];
if (!ft) throw new Error("No timing token found. Is step 4 done?");
await new Promise((r) => setTimeout(r, 2100)); // wait out the "too fast" check

for (let i = 1; i <= Number(count); i++) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    redirect: "manual",
    headers: { ...browserHeaders, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email, password: `guess-${i}`, ft, website: "" }),
  });
  const note = res.status === 429 ? `rate limited, Retry-After ${res.headers.get("retry-after")}s` : res.headers.get("location");
  console.log(`attempt ${String(i).padStart(2)}: ${res.status} ${note ?? ""}`);
}
