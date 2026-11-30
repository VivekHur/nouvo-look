// Interactive API documentation (Scalar), reading /api/openapi.json.
const html = `<!doctype html>
<html>
  <head>
    <title>Nouvo Look API</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script id="api-reference" data-url="/api/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.85.0"></script>
  </body>
</html>`;

export const GET = () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
