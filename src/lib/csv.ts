function escapeCsvValue(value: string | number | null | undefined) {
  if (value == null) {
    return "";
  }

  const stringValue = String(value);
  const shouldQuote =
    stringValue.includes(",") ||
    stringValue.includes(";") ||
    stringValue.includes('"') ||
    stringValue.includes("\n");

  if (!shouldQuote) {
    return stringValue;
  }

  return `"${stringValue.replaceAll('"', '""')}"`;
}

export function toCsv(rows: Array<Array<string | number | null | undefined>>) {
  return rows
    .map((row) => row.map((value) => escapeCsvValue(value)).join(","))
    .join("\n");
}
