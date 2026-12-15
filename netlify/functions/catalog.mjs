import { getStore } from "@netlify/blobs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate"
};

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const store = getStore("iland-catalog-store");

    if (req.method === "GET") {
      const data = await store.get("latest", { type: "json" });
      if (!data) {
        return new Response(JSON.stringify({ empty: true }), {
          status: 404,
          headers: CORS_HEADERS
        });
      }
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: CORS_HEADERS
      });
    }

    if (req.method === "PUT" || req.method === "POST") {
      const body = await req.json();
      if (!body || !Array.isArray(body.pages)) {
        return new Response(JSON.stringify({ error: "Invalid catalog payload" }), {
          status: 400,
          headers: CORS_HEADERS
        });
      }
      body._updatedAt = new Date().toISOString();
      await store.setJSON("latest", body);
      return new Response(JSON.stringify({ ok: true, updatedAt: body._updatedAt }), {
        status: 200,
        headers: CORS_HEADERS
      });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: CORS_HEADERS
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || "Server error" }), {
      status: 500,
      headers: CORS_HEADERS
    });
  }
};
