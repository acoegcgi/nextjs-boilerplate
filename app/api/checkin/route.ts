import { NextRequest, NextResponse } from "next/server";

const HS = "https://api.hubapi.com";
const key = process.env.HUBSPOT_API_KEY!;
const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };

export async function POST(req: NextRequest) {
  const { email, photoDataUrl, timestamp } = await req.json();
  const date = new Date(timestamp);
  const dateStr = date.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const timeStr = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  try {
    // Find or create contact
    const search = await fetch(`${HS}/crm/v3/objects/contacts/search`, {
      method: "POST", headers,
      body: JSON.stringify({ filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: email }] }] })
    });
    const searchData = await search.json();
    let contactId = searchData.results?.[0]?.id;

    if (!contactId) {
      const create = await fetch(`${HS}/crm/v3/objects/contacts`, {
        method: "POST", headers,
        body: JSON.stringify({ properties: { email } })
      });
      const createData = await create.json();
      contactId = createData.id;
    }

    if (!contactId) throw new Error("Could not create or find contact");

    // Log check-in as a contact property update
    const noteBody = `GCGI Attendance Check-In | Date: ${dateStr} | Time: ${timeStr} | Photo: ${photoDataUrl ? "Yes" : "No"}`;
    await fetch(`${HS}/crm/v3/objects/contacts/${contactId}`, {
      method: "PATCH", headers,
      body: JSON.stringify({ properties: { hs_lead_status: "IN_PROGRESS", description: noteBody } })
    });

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
