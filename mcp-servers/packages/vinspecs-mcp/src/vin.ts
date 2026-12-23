const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export interface VinValidationResult {
  vin: string;
  valid: boolean;
  reason: string;
  expectedCheckDigit?: string;
  actualCheckDigit?: string;
  wmi?: string;
  modelYearCode?: string;
  guideUrl: string;
}

export function validateVinCheckDigit(rawVin: string): VinValidationResult {
  const vin = rawVin.trim().toUpperCase().replace(/[\s-]+/g, "");
  const guideUrl = "https://vinspecscheck.com/vin-check-digit";
  if (vin.length !== 17) {
    return { vin, valid: false, reason: `VIN must be 17 characters (got ${vin.length}).`, guideUrl };
  }
  if (/[IOQ]/.test(vin)) {
    return { vin, valid: false, reason: "VIN cannot contain letters I, O, or Q.", guideUrl };
  }
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
    return { vin, valid: false, reason: "VIN contains invalid characters.", guideUrl };
  }

  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const val = TRANSLITERATION[vin[i]];
    if (val === undefined) {
      return { vin, valid: false, reason: `Invalid character '${vin[i]}' at position ${i + 1}.`, guideUrl };
    }
    sum += val * WEIGHTS[i];
  }
  const remainder = sum % 11;
  const expected = remainder === 10 ? "X" : String(remainder);
  const actual = vin[8];
  const valid = expected === actual;

  return {
    vin,
    valid,
    reason: valid
      ? "ISO 3779 North American check digit matches."
      : `Check digit mismatch: expected '${expected}' at position 9, got '${actual}'.`,
    expectedCheckDigit: expected,
    actualCheckDigit: actual,
    wmi: vin.slice(0, 3),
    modelYearCode: vin[9],
    guideUrl,
  };
}

function cleanVal(v: unknown): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  if (!t || t.toLowerCase() === "not applicable" || t === "0") return "";
  return t;
}

export async function decodeVinFromNhtsa(rawVin: string) {
  const validation = validateVinCheckDigit(rawVin);
  if (!validation.valid) {
    return { validation, decoded: null, reportUrl: `https://vinspecscheck.com/` };
  }
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(validation.vin)}?format=json`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "vinspecs-mcp/1.0.0 (+https://vinspecscheck.com)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`NHTSA vPIC returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as { Results?: Array<Record<string, unknown>> };
  const row = payload.Results?.[0] ?? {};
  const decoded = {
    make: cleanVal(row.Make),
    model: cleanVal(row.Model),
    modelYear: cleanVal(row.ModelYear),
    trim: cleanVal(row.Trim) || cleanVal(row.Trim2),
    bodyClass: cleanVal(row.BodyClass),
    vehicleType: cleanVal(row.VehicleType),
    driveType: cleanVal(row.DriveType),
    engineCylinders: cleanVal(row.EngineCylinders),
    displacementL: cleanVal(row.DisplacementL),
    fuelTypePrimary: cleanVal(row.FuelTypePrimary),
    transmissionStyle: cleanVal(row.TransmissionStyle),
    plantCountry: cleanVal(row.PlantCountry),
    manufacturer: cleanVal(row.Manufacturer),
    errorCode: cleanVal(row.ErrorCode),
    errorText: cleanVal(row.ErrorText),
  };
  return {
    validation,
    decoded,
    source: "NHTSA vPIC Official API",
    reportUrl: `https://vinspecscheck.com/?vin=${encodeURIComponent(validation.vin)}`,
  };
}

export async function lookupNhtsaRecalls(opts: { make: string; model: string; modelYear: number }) {
  const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(opts.make)}&model=${encodeURIComponent(opts.model)}&modelYear=${opts.modelYear}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "vinspecs-mcp/1.0.0 (+https://vinspecscheck.com)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`NHTSA Recalls API returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    Count?: number;
    results?: Array<{
      NHTSACampaignNumber?: string;
      ReportReceivedDate?: string;
      Component?: string;
      Summary?: string;
      Consequence?: string;
      Remedy?: string;
      parkIt?: boolean;
      parkOutSide?: boolean;
    }>;
  };
  const recalls = (payload.results ?? []).slice(0, 25).map((r) => ({
    campaignNumber: r.NHTSACampaignNumber ?? "",
    reportDate: r.ReportReceivedDate ?? "",
    component: r.Component ?? "",
    summary: r.Summary ?? "",
    consequence: r.Consequence ?? "",
    remedy: r.Remedy ?? "",
    doNotDrive: Boolean(r.parkIt),
    parkOutside: Boolean(r.parkOutSide),
  }));
  return {
    make: opts.make,
    model: opts.model,
    modelYear: opts.modelYear,
    totalRecalls: payload.Count ?? recalls.length,
    recalls,
    source: "NHTSA Official Recalls API",
    guideUrl: "https://vinspecscheck.com/recalls",
  };
}
