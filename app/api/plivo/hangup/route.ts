export const dynamic = "force-dynamic";

function hangup(): Response {
  return new Response(null, { status: 204 });
}

export const GET = hangup;
export const POST = hangup;
