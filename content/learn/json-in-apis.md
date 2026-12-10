---
title: JSON in REST APIs
level: practical
order: 9
metaTitle: "How JSON is Used in REST APIs - Complete Guide"
metaDescription: "Learn how JSON powers REST APIs. Request and response examples, Content-Type headers, and parsing in JavaScript, Python, and more."
keyTerms: []
relatedTools: [json-formatter, json-validator]
relatedLearn: [common-patterns, validate-webhook-payloads, parse-stringify]
publishedAt: "2025-12-09"
updatedAt: "2026-10-27"
---

**Quick answer:** In a REST API, JSON carries both request and response bodies, and the `Content-Type: application/json` header is what tells each side to parse it as JSON. `GET` sends no body, `POST` and `PUT` send a complete one, `PATCH` sends only the changed fields, and error responses should return a JSON body with a stable machine-readable code rather than prose. Format and inspect any API response with the [JSON Formatter](/tools/json-formatter/).

## How JSON flows through a REST API

- `GET /users` - server responds with a JSON body (no request body sent)
- `POST /users` - client sends a JSON body; server responds with JSON
- `PUT /users/1` - client sends a full replacement JSON body
- `PATCH /users/1` - client sends a partial JSON body with only changed fields
- `DELETE /users/1` - usually no body; server may return a JSON confirmation

## The Content-Type header

Always set `Content-Type: application/json` when sending JSON in a request body. Without it, many servers will reject or mishandle the data.

```json
{
  "name": "Alice",
  "email": "alice@example.com",
  "role": "editor"
}
```

The corresponding HTTP request header looks like:

```
POST /api/users HTTP/1.1
Content-Type: application/json
Authorization: Bearer eyJhbGci...
```

## Typical API response structure

Most production APIs wrap their JSON in an envelope object:

```json
{
  "data": [
    {"id": 1, "title": "First Post", "author": "Alice"},
    {"id": 2, "title": "Second Post", "author": "Bob"}
  ],
  "meta": {
    "page": 1,
    "perPage": 20,
    "total": 42
  }
}
```

The envelope pattern lets you add metadata (pagination, version, request ID) without changing the shape of `data`. Publishing that shape as a [JSON Schema](/learn/json-schema-basics/) lets consumers check responses automatically - paste a sample and the schema into the [JSON Schema Validator](/tools/json-schema-validator/) to confirm they agree.

## Error responses

Good APIs return JSON for errors too, not just success:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "The email field is required.",
    "fields": {
      "email": ["This field is required."]
    }
  }
}
```

Common HTTP status codes to know:
- `200 OK` - success
- `201 Created` - resource created
- `204 No Content` - success, no body (common for DELETE)
- `400 Bad Request` - invalid JSON or missing fields
- `401 Unauthorized` - missing or invalid credentials
- `404 Not Found` - resource does not exist
- `422 Unprocessable Entity` - valid JSON, but data fails validation
- `500 Internal Server Error` - server-side problem

## Fetching JSON in JavaScript

```json
{
  "id": 1,
  "name": "Alice",
  "email": "alice@example.com"
}
```

```javascript
const response = await fetch("https://api.example.com/users/1", {
  headers: { "Accept": "application/json" }
});

if (!response.ok) {
  throw new Error(`HTTP error ${response.status}`);
}

const user = await response.json(); // parses JSON automatically
console.log(user.name); // "Alice"
```

## Sending JSON in a POST request

```javascript
const newUser = { name: "Carol", email: "carol@example.com" };

const response = await fetch("https://api.example.com/users", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(newUser)
});

const created = await response.json();
console.log(created.id); // e.g., 42
```

## JSON in GraphQL

GraphQL also uses JSON - both the query response and the error format are JSON. The shape differs from REST but the format is the same:

```json
{
  "data": {
    "user": {
      "id": "1",
      "name": "Alice"
    }
  }
}
```

## Frequently asked questions

**What Content-Type should a JSON API use?**
`application/json`. Send it on every request that has a JSON body and on every JSON response; without it, the receiving side may not parse the body as JSON at all.

**How do I send JSON in a POST request?**
Serialize the object to a string, put it in the request body, and set `Content-Type: application/json`. Forgetting the header is the most common reason a server reports an empty or unparseable body.

**Should a GET request have a JSON body?**
Conventionally no. Parameters belong in the query string or path; the server replies with the JSON body. Some clients and proxies will drop a body on a GET entirely.

**What should a JSON error response contain?**
A stable machine-readable code the client can branch on, plus a human-readable message for logs - and the same shape on every error, so clients only have to implement one path.

## Try it in JSON Prism

Paste an API response into the [JSON Formatter](/tools/json-formatter/) to explore its structure. Need to share a sample API payload with a colleague? Use [JSON Share Links](/tools/json-share-links/) to generate a permanent URL with the JSON pre-loaded in the viewer.

Inbound traffic deserves the same care as outbound: see [validating webhook payloads](/learn/validate-webhook-payloads/) for handling JSON that arrives from someone else's API.

## Continue learning

Explore related topics: [JSON in Go: Marshal, Unmarshal, and Struct Tags](/learn/json-in-go/), [Parsing JSON in JavaScript](/learn/parse-json-javascript/), [JSON in PostgreSQL: json vs jsonb](/learn/json-in-postgres/), [Parsing JSON in Bash with jq](/learn/parse-json-in-bash/), [Parsing JSON in Python](/learn/parse-json-python/), [JSON vs JSONL (NDJSON): When to Use Each](/learn/json-vs-jsonl/), [JSONPath - Query JSON Like SQL](/learn/jsonpath/), [Dates in JSON: The Right Way](/learn/json-dates/), [JSON vs Protocol Buffers (Protobuf)](/learn/json-vs-protobuf/), [Merging JSON Objects: Shallow vs Deep](/learn/merge-json-objects/).
