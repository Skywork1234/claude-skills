#!/usr/bin/env python3
"""Read test cases from an Excel (.xlsx/.xlsm) or CSV file and print them as JSON.

Usage:
    python3 read_testcases.py <file> [--sheet NAME]

Output: {"file": ..., "sheets": [{"name": ..., "columns": [...], "rows": [{col: value}, ...]}]}
Column names are kept exactly as written in the file; the skill maps them by meaning.
Blank rows are skipped. Merged/blank cells in a "test case ID" style first column are
not filled in automatically -- the skill decides how rows group into test cases.
"""
import csv
import json
import sys
from pathlib import Path


def _clean(value):
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def _table(name, raw_rows):
    rows = [[_clean(c) for c in r] for r in raw_rows]
    rows = [r for r in rows if any(r)]
    if not rows:
        return {"name": name, "columns": [], "rows": []}
    header = rows[0]
    columns = [h or f"column_{i + 1}" for i, h in enumerate(header)]
    out = []
    for r in rows[1:]:
        r = r + [""] * (len(columns) - len(r))
        out.append({columns[i]: r[i] for i in range(len(columns)) if r[i]})
    return {"name": name, "columns": columns, "rows": out}


def read_csv(path):
    data = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "cp874", "tis-620"):
        try:
            text = data.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise SystemExit("ERROR: could not decode CSV (tried UTF-8 and Thai encodings)")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t")
    except csv.Error:
        dialect = csv.excel
    return [_table(path.stem, csv.reader(text.splitlines(), dialect))]


def read_xlsx(path, only_sheet=None):
    try:
        import openpyxl  # type: ignore
    except ImportError:
        raise SystemExit(
            "ERROR: openpyxl is not installed. Install it with:\n"
            "    python3 -m pip install --user openpyxl\n"
            "or save the sheet as CSV and run this script on the CSV."
        )
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    sheets = []
    for ws in wb.worksheets:
        if only_sheet and ws.title != only_sheet:
            continue
        sheets.append(_table(ws.title, ws.iter_rows(values_only=True)))
    return sheets


def main(argv):
    if len(argv) < 2:
        raise SystemExit(__doc__)
    path = Path(argv[1])
    only_sheet = None
    if "--sheet" in argv:
        i = argv.index("--sheet")
        if i + 1 >= len(argv):
            raise SystemExit("ERROR: --sheet needs a sheet name")
        only_sheet = argv[i + 1]
    if not path.is_file():
        raise SystemExit(f"ERROR: file not found: {path}")
    suffix = path.suffix.lower()
    if suffix == ".csv":
        sheets = read_csv(path)
    elif suffix in (".xlsx", ".xlsm"):
        sheets = read_xlsx(path, only_sheet)
    elif suffix == ".xls":
        raise SystemExit("ERROR: old .xls format is not supported. Save it as .xlsx or .csv first.")
    else:
        raise SystemExit(f"ERROR: unsupported file type: {suffix} (use .xlsx or .csv)")
    print(json.dumps({"file": str(path), "sheets": sheets}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main(sys.argv)
