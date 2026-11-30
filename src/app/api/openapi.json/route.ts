import { NextResponse } from "next/server";
import { buildOpenApiDocument } from "@/server/openapi/registry";

export const GET = () => NextResponse.json(buildOpenApiDocument());
