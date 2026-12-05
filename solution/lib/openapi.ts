// Step 2: OpenAPI 3.1 description of the notes API.
// Agents (and tools like Swagger UI or MCP generators) read this to learn the API.

const problem = { $ref: "#/components/responses/Problem" };

export function openApiSpec(origin: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Notes API",
      version: "1.0.0",
      description:
        "Read and manage a user's private notes. Authenticate with an API key the user creates at /settings/keys. Getting started: /agents.md",
    },
    servers: [{ url: origin }],
    security: [{ apiKey: [] }],
    paths: {
      "/api/notes": {
        get: {
          operationId: "listNotes",
          summary: "List the user's notes, newest first",
          description: "Needs the notes:read scope.",
          responses: {
            "200": {
              description: "The notes",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { notes: { type: "array", items: { $ref: "#/components/schemas/Note" } } },
                  },
                },
              },
            },
            "401": problem,
            "403": problem,
            "429": problem,
          },
        },
        post: {
          operationId: "createNote",
          summary: "Create a note",
          description: "Needs the notes:write scope.",
          requestBody: {
            required: true,
            content: { "application/json": { schema: { $ref: "#/components/schemas/NoteInput" } } },
          },
          responses: {
            "201": {
              description: "The new note",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { note: { $ref: "#/components/schemas/Note" } } },
                },
              },
            },
            "400": problem,
            "401": problem,
            "403": problem,
            "429": problem,
          },
        },
      },
      "/api/notes/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        patch: {
          operationId: "updateNote",
          summary: "Change a note's title and/or body",
          description: "Needs the notes:write scope. Fields you leave out are unchanged.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { title: { type: "string", minLength: 1 }, body: { type: "string" } },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "The updated note",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { note: { $ref: "#/components/schemas/Note" } } },
                },
              },
            },
            "400": problem,
            "401": problem,
            "403": problem,
            "404": problem,
          },
        },
        delete: {
          operationId: "deleteNote",
          summary: "Delete a note",
          description: "Needs the notes:write scope.",
          responses: { "204": { description: "Deleted" }, "401": problem, "403": problem, "404": problem },
        },
      },
    },
    components: {
      securitySchemes: {
        apiKey: {
          type: "http",
          scheme: "bearer",
          description: "An API key starting with nk_, created by the user at /settings/keys.",
        },
      },
      schemas: {
        Note: {
          type: "object",
          required: ["id", "title", "body", "created_at", "updated_at"],
          properties: {
            id: { type: "integer" },
            title: { type: "string" },
            body: { type: "string" },
            created_at: { type: "string", description: "UTC, YYYY-MM-DD HH:MM:SS" },
            updated_at: { type: "string", description: "UTC, YYYY-MM-DD HH:MM:SS" },
          },
        },
        NoteInput: {
          type: "object",
          required: ["title"],
          properties: { title: { type: "string", minLength: 1 }, body: { type: "string", default: "" } },
        },
        Problem: {
          type: "object",
          description: "RFC 9457 problem details",
          properties: {
            type: { type: "string" },
            title: { type: "string" },
            status: { type: "integer" },
            detail: { type: "string" },
            docs: { type: "string", description: "Where to read how to fix this" },
          },
        },
      },
      responses: {
        Problem: {
          description: "An error, explained",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } },
        },
      },
    },
  };
}
