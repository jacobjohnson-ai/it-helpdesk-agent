// Demo realism: a scheduled job that files a new, realistic ticket every few hours
// and resolves the oldest open ones so the queue stays around QUEUE_TARGET.
import { cleanTicket } from "./worker.js";

export const QUEUE_TARGET = 15;

export const PROBLEMS = [
  ["Outlook keeps asking for my password", "Outlook pops up a password prompt every few minutes since this morning.", "Restarted Outlook and my laptop", "medium"],
  ["Locked out of my account", "Account locked after too many sign-in attempts; can't get into email or Teams.", "", "high"],
  ["Not getting MFA codes on new phone", "Switched phones and the authenticator app no longer gives me codes.", "Reinstalled the authenticator app", "high"],
  ["Can't open the shared Finance folder", "Getting access denied on the shared Finance folder that worked last week.", "Signed out and back in", "medium"],
  ["Shared mailbox missing in Outlook", "The team shared mailbox disappeared from Outlook.", "Restarted Outlook", "low"],
  ["Teams screen share not working", "Screen share button does nothing during Teams meetings.", "Updated Teams and restarted", "medium"],
  ["Laptop battery dies after an hour", "Laptop battery drains from full to empty in about an hour.", "Lowered brightness, closed apps", "low"],
  ["Second monitor not detected", "Second monitor shows no signal when plugged into the dock.", "Unplugged and replugged the dock", "medium"],
  ["Laptop mic not picking up my voice in Teams", "Coworkers can't hear me in Teams calls on my laptop mic.", "Checked mute and Teams audio settings", "medium"],
  ["VPN connects but can't reach shared drive", "VPN says connected but the S: drive won't load from home.", "Reconnected VPN, restarted", "medium"],
  ["Wi-Fi drops in 3rd floor conference room", "Wi-Fi keeps disconnecting in the 3rd floor conference room.", "Forgot and rejoined the network", "low"],
  ["Printer shows offline", "Floor 2 printer shows offline but it's powered on.", "Turned printer off and on", "low"],
  ["Scan to email stopped working", "Scans from the copier never arrive in my inbox.", "Checked spam folder", "low"],
  ["Need Adobe Acrobat Pro installed", "Need Acrobat Pro to edit and sign PDFs for client contracts.", "", "low"],
  ["Suspicious password-expiry email", "Got an email saying my password expires today with a link; not sure if it's real.", "Did not click the link", "high"],
  ["Laptop very slow after update", "Laptop takes minutes to open apps since last night's update.", "Restarted twice", "medium"],
  ["Spilled water on work laptop", "Spilled water on my work laptop last night; it won't turn on.", "Shut it off right away and unplugged it", "high"],
  ["Laptop won't charge", "Charging light doesn't come on when plugged in.", "Tried a different outlet", "medium"],
  ["Keyboard keys not responding", "Several keys on my laptop keyboard stopped working.", "Restarted, checked Num Lock", "medium"],
  ["New hire needs account and laptop", "New team member starts Monday and needs an account and laptop set up.", "", "medium"],
];

// Non-IT requests that reach the same inbox; the triage step sorts these into their own categories.
export const OTHER = {
  general: [
    ["Where do I find the holiday schedule?", "Looking for this year's office holiday schedule and can't find it on the intranet.", "", "low"],
    ["How do I book the large conference room?", "Need to book the 4th floor conference room for a client visit next week.", "", "low"],
    ["Request to update my job title", "My title changed last month but my email signature and directory still show the old one.", "", "low"],
    ["Question about the new expense tool", "Not sure which category to use for client lunches in the new expense tool.", "", "low"],
    ["Parking badge stopped working", "My garage badge isn't opening the gate since Monday.", "Tried both entrances", "medium"],
  ],
  sales: [
    ["Interested in upgrading our plan", "We're a 40-person team and want to know what the next plan up includes.", "", "medium"],
    ["Request for a product demo", "Our operations lead would like a live demo before we sign.", "", "medium"],
    ["Pricing for adding 10 seats", "We're hiring and need a quote for 10 more seats this quarter.", "", "medium"],
    ["Asking about an annual contract discount", "Is there a discount if we switch from monthly to annual billing?", "", "low"],
  ],
  billing: [
    ["Charged twice this month", "Our card was charged twice for the same invoice on the 1st.", "Checked the bank statement", "high"],
    ["Need a copy of last month's invoice", "Accounting needs a PDF of the November invoice for our records.", "", "low"],
    ["Update the card on file", "Our company card expires this month; how do we update it?", "", "medium"],
    ["Invoice shows the wrong company name", "The invoice is addressed to our old company name.", "", "low"],
  ],
  spam: [
    ["Boost your SEO rankings today", "We can get your site to page one of Google in 30 days. Reply for pricing.", "", "low"],
    ["Exclusive offer: cheap office supplies", "Limited-time bulk discount on printer paper and toner, click to order.", "", "low"],
    ["You have won a gift card", "Congratulations, claim your $500 gift card by confirming your details.", "", "low"],
  ],
};

// Weighted so technical stays the biggest share but not everything.
const MIX = [["technical_issue", 50], ["general", 18], ["sales", 14], ["billing", 12], ["spam", 6]];
export function pickCategory(rand = Math.random()) {
  let r = rand * 100;
  for (const [c, w] of MIX) { if ((r -= w) < 0) return c; }
  return "technical_issue";
}

const PEOPLE = [
  ["Meagan Moore", "Sales"], ["Meagan Moore", "Sales"], ["Meagan Moore", "Sales"],
  ["Alicia Gomez", "Finance"], ["Priya Shah", "Finance"], ["Kevin Ortiz", "IT"], ["Tom Becker", "Operations"],
  ["Marcus Lee", "Marketing"], ["Rachel Kim", "HR"], ["Dana Whitfield", "Operations"], ["Chris Nguyen", "Sales"],
  ["Laura Chen", "Operations"], ["Sam Patel", "Marketing"], ["Mike Russo", "Finance"], ["Hannah Brooks", "HR"],
  ["Kayla Bennett", "HR"], ["Tyler Brooks", "IT"], ["Lauren King", "Finance"], ["Jason Reed", "Operations"],
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function makeIncoming(avoid = []) {
  const category = pickCategory();
  const pool = category === "technical_issue" ? PROBLEMS : OTHER[category];
  const fresh = pool.filter((p) => !avoid.some((a) => String(a || "").startsWith(p[0])));
  const [summary, details, tried, urgency] = pick(fresh.length ? fresh : pool);
  const [name, department] = pick(PEOPLE);
  const score = urgency === "high" ? 7 + Math.floor(Math.random() * 3) : urgency === "low" ? 2 + Math.floor(Math.random() * 2) : 4 + Math.floor(Math.random() * 3);
  const row = cleanTicket({ summary, details, steps_tried: tried, urgency, priority_score: score, requester_name: name, department,
    employee_id: "NW-" + (10000 + Math.floor(Math.random() * 90000)) }, "");
  row.category = category;
  return row;
}

function headers(env) {
  const key = String(env.SUPABASE_SERVICE_KEY || "").trim();
  return { "Content-Type": "application/json", apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) };
}

// Real help desks are busy on weekday mornings, quiet at night and on weekends.
// The job runs every hour and only files a ticket some of the time, so daily counts vary.
export function shouldFile(now = new Date(), rand = Math.random()) {
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const h = et.getHours(), weekend = et.getDay() === 0 || et.getDay() === 6;
  let p = h >= 9 && h < 12 ? 0.7 : h >= 12 && h < 17 ? 0.5 : h >= 17 && h < 21 ? 0.15 : 0.04;
  if (weekend) p *= 0.3;
  return rand < p;
}

export async function runIncoming(env) {
  if (!shouldFile()) return;
  const base = String(env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const h = headers(env);
  const r = await fetch(`${base}/rest/v1/tickets?order=created_at.desc&limit=6&select=summary`, { headers: h });
  const recent = r.ok ? (await r.json()).map((t) => t.summary) : [];
  const row = makeIncoming(recent);
  const p = await fetch(`${base}/rest/v1/profiles?full_name=ilike.${encodeURIComponent(row.name)}&role=eq.employee&select=id&limit=1`, { headers: h });
  const hit = p.ok ? (await p.json())[0] : null;
  if (hit) row.requester_id = hit.id;
  await fetch(`${base}/rest/v1/tickets`, { method: "POST", headers: h, body: JSON.stringify(row) });
  // keep the queue a readable size: resolve the oldest open tickets past the target
  const q = await fetch(`${base}/rest/v1/tickets?status=neq.resolved&order=created_at.asc&select=id`, { headers: h });
  const open = q.ok ? await q.json() : [];
  const extra = open.slice(0, Math.max(0, open.length - QUEUE_TARGET)).map((t) => t.id);
  if (extra.length) await fetch(`${base}/rest/v1/tickets?id=in.(${extra.join(",")})`, { method: "PATCH", headers: h, body: JSON.stringify({ status: "resolved" }) });
}
