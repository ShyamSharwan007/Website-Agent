import { formToken, HONEYPOT_FIELD } from "@/lib/bot-defense";

// Step 4: hidden fields added to the login and signup forms.
// - the honeypot: off-screen, skipped by keyboard and screen readers, so only bots fill it
// - ft: a signed timestamp from when the page was rendered
export default function BotFields() {
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Leave this empty
          <input name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <input type="hidden" name="ft" value={formToken()} />
    </>
  );
}
