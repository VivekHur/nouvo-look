import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

// Import `z` from here in API schemas so `.openapi()` is available.
extendZodWithOpenApi(z);

export { z };
