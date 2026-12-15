// The main worker verifies the bearer JWT before dispatching this request.
Deno.serve(() => Response.json({ message: "Hello from Supabase" }))
