# TraceBack API Documentation (v1)

- **Interactive Swagger UI:** `GET /api/v1/docs`
- **Raw OpenAPI 3.0 JSON:** `GET /api/v1/openapi.json`
- **Health Endpoint:** `GET /api/v1/health`

All protected routes require `Authorization: Bearer <accessToken>`, paired with `HttpOnly` refresh cookies scoped to `/api/v1/auth`.
