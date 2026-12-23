import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { decodeVinFromNhtsa, lookupNhtsaRecalls, validateVinCheckDigit } from "./vin.js";

export const SERVER_NAME = "vinspecs-mcp";
export const SERVER_VERSION = "1.0.0";

export function createVinSpecsServer(): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  server.registerTool(
    "validate_vin_check_digit",
    {
      title: "Validate 17-Char VIN Check Digit",
      description:
        "Deterministically validate a 17-character North American VIN using the ISO 3779 check-digit algorithm without external network calls.",
      inputSchema: {
        vin: z.string().min(1).describe("17-character Vehicle Identification Number"),
      },
    },
    async ({ vin }) => ({
      content: [{ type: "text", text: JSON.stringify(validateVinCheckDigit(vin), null, 2) }],
    })
  );

  server.registerTool(
    "decode_vin_specs",
    {
      title: "Decode US VIN Specs via NHTSA vPIC",
      description:
        "Validate the VIN and decode official US manufacturer specifications (make, model, year, trim, engine, drivetrain, plant) from NHTSA vPIC.",
      inputSchema: {
        vin: z.string().min(17).max(25).describe("17-character US VIN"),
      },
    },
    async ({ vin }) => {
      const result = await decodeVinFromNhtsa(vin);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.registerTool(
    "lookup_nhtsa_recalls",
    {
      title: "Lookup Official NHTSA Safety Recalls",
      description:
        "Query official US NHTSA safety recalls, Do-Not-Drive alerts, and remedies for a specific make, model, and model year.",
      inputSchema: {
        make: z.string().min(1).describe("Vehicle make (e.g. 'Toyota', 'Honda', 'Ford')"),
        model: z.string().min(1).describe("Vehicle model (e.g. 'Camry', 'Civic', 'F-150')"),
        modelYear: z.number().int().min(1980).max(2028).describe("4-digit model year (e.g. 2021)"),
      },
    },
    async (args) => {
      const result = await lookupNhtsaRecalls(args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  return server;
}
