const RETIRED_MESSAGE =
  "Manual Meta token updates are no longer supported. Reconnect Meta from Connections.";

export async function GET() {
  return Response.json({ error: RETIRED_MESSAGE }, { status: 410 });
}

export async function POST() {
  return Response.json({ error: RETIRED_MESSAGE }, { status: 410 });
}

export async function PUT() {
  return Response.json({ error: RETIRED_MESSAGE }, { status: 410 });
}
