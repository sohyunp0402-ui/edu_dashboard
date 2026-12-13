// 서버에서만 사용 (route handler·server action). 클라이언트 컴포넌트에서 import 하지 마세요.
import ExcelJS from "exceljs";
import { PHASES, type Phase } from "@/lib/training/phases";
import type { ProgramInput, SessionInput } from "@/lib/training/programs";

// ------------------------------------------------------------
// 양식 정의 — 한 줄 = 차수 하나. 같은 연도·유형·교육명은 하나의 교육으로 묶임
// ------------------------------------------------------------
type ColumnKey =
  | "name"
  | "type"
  | "category"
  | "year"
  | "session_no"
  | "start_date"
  | "end_date"
  | "owner"
  | "phase"
  | "location"
  | "budget"
  | "vendor"
  | "center"
  | "instructor"
  | "mandatory"
  | "purpose"
  | "target";

const COLUMNS: { key: ColumnKey; header: string; required?: boolean; width: number; note: string }[] = [
  { key: "name", header: "교육명", required: true, width: 28, note: "같은 연도·유형·교육명 줄은 한 교육의 여러 차수로 묶입니다" },
  { key: "type", header: "교육 유형", required: true, width: 16, note: "목록에서 선택 (설정에 등록된 유형 이름과 같아야 함)" },
  { key: "category", header: "대분류", width: 14, note: "예: 계층교육, 직무교육, 리더십교육 (자유 입력)" },
  { key: "year", header: "연도", width: 8, note: "비워두면 시작일의 연도로 등록" },
  { key: "session_no", header: "차수", width: 7, note: "숫자. 비워두면 시작일 순서대로 1차, 2차..." },
  { key: "start_date", header: "시작일", required: true, width: 13, note: "예: 2025-03-10 (2025.3.10, 2025/03/10 도 가능)" },
  { key: "end_date", header: "종료일", width: 13, note: "비워두면 시작일과 같은 날(하루 교육)" },
  { key: "owner", header: "담당자", width: 10, note: "앱에 등록된 담당자 이름. 없으면 미지정으로 등록" },
  { key: "phase", header: "진행 단계", width: 11, note: "기획/모집/운영/정산/완료. 비우면 지난 교육은 완료, 나머지는 기획" },
  { key: "location", header: "장소", width: 18, note: "" },
  { key: "budget", header: "예산(원)", width: 12, note: "숫자만 (쉼표 가능)" },
  { key: "vendor", header: "업체", width: 16, note: "없는 이름이면 새로 등록" },
  { key: "center", header: "연수원", width: 16, note: "없는 이름이면 새로 등록" },
  { key: "instructor", header: "강사", width: 12, note: "없는 이름이면 새로 등록" },
  { key: "mandatory", header: "필수 여부", width: 10, note: "Y 또는 N (비우면 N)" },
  { key: "purpose", header: "교육 목적", width: 24, note: "" },
  { key: "target", header: "대상 기준", width: 24, note: "" },
];

const DATA_SHEET = "교육목록";
const MAX_ROWS = 2000;
const headerLabel = (c: (typeof COLUMNS)[number]) => (c.required ? `${c.header}*` : c.header);
const normHeader = (s: string) => s.replace(/[\s*＊]/g, "").replace(/\(.*\)/, "").toLowerCase();
const normName = (s: string) => s.replace(/\s+/g, "").toLowerCase();

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
const REQUIRED_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };

function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.height = 22;
  COLUMNS.forEach((c, i) => {
    const cell = row.getCell(i + 1);
    cell.value = headerLabel(c);
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = c.required ? REQUIRED_FILL : HEADER_FILL;
    cell.alignment = { vertical: "middle", horizontal: "center" };
    if (c.note) cell.note = c.note;
    ws.getColumn(i + 1).width = c.width;
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

const colLetter = (key: ColumnKey) => String.fromCharCode(65 + COLUMNS.findIndex((c) => c.key === key));

/** 업로드 양식(.xlsx) 생성 */
export async function buildTemplate(typeNames: string[], ownerNames: string[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "인사지원팀 대시보드";

  // 입력 시트
  const ws = wb.addWorksheet(DATA_SHEET);
  styleHeader(ws);
  for (const key of ["start_date", "end_date"] as const) ws.getColumn(colLetter(key)).numFmt = "yyyy-mm-dd";
  ws.getColumn(colLetter("budget")).numFmt = "#,##0";

  // 선택 목록 (숨김 시트)
  const lists = wb.addWorksheet("목록", { state: "veryHidden" });
  const fill = (col: string, values: string[]) => values.forEach((v, i) => (lists.getCell(`${col}${i + 1}`).value = v));
  fill("A", typeNames.length ? typeNames : ["(유형 없음)"]);
  fill("B", [...PHASES]);
  fill("C", ["Y", "N"]);
  fill("D", ownerNames.length ? ownerNames : ["(담당자 없음)"]);

  const listRange = (col: string, n: number) => `목록!$${col}$1:$${col}$${Math.max(n, 1)}`;
  const validations: [ColumnKey, string, boolean][] = [
    ["type", listRange("A", typeNames.length), false],
    ["phase", listRange("B", PHASES.length), false],
    ["mandatory", listRange("C", 2), false],
    ["owner", listRange("D", ownerNames.length), true],
  ];
  for (const [key, formula, allowOther] of validations) {
    const col = colLetter(key);
    // exceljs 는 범위 단위 유효성 검사를 dataValidations.add 로 지정
    (ws as unknown as { dataValidations: { add: (range: string, v: ExcelJS.DataValidation) => void } }).dataValidations.add(
      `${col}2:${col}${MAX_ROWS + 1}`,
      {
        type: "list",
        allowBlank: true,
        formulae: [formula],
        showErrorMessage: !allowOther,
        errorStyle: allowOther ? "information" : "stop",
        errorTitle: "목록에 없는 값",
        error: "목록에서 선택해주세요.",
      }
    );
  }

  // 작성 예시 시트
  const ex = wb.addWorksheet("작성 예시");
  styleHeader(ex);
  const t = (i: number) => typeNames[i % Math.max(typeNames.length, 1)] ?? "직무";
  const examples: Partial<Record<ColumnKey, string | number | Date>>[] = [
    { name: "신입사원 입문교육", type: t(0), category: "계층교육", session_no: 1, start_date: new Date(Date.UTC(2025, 0, 13)), end_date: new Date(Date.UTC(2025, 0, 17)), owner: "홍길동", location: "인재개발원", budget: 12000000, center: "OO 연수원", mandatory: "Y" },
    { name: "신입사원 입문교육", type: t(0), category: "계층교육", session_no: 2, start_date: new Date(Date.UTC(2025, 6, 7)), end_date: new Date(Date.UTC(2025, 6, 11)), owner: "홍길동", location: "인재개발원", budget: 12000000, center: "OO 연수원", mandatory: "Y" },
    { name: "엑셀 데이터 분석", type: t(2), category: "직무교육", start_date: "2025.04.08", owner: "김담당", vendor: "OO교육컨설팅", instructor: "이강사", budget: "1,500,000" },
  ];
  examples.forEach((e, r) => {
    COLUMNS.forEach((c, i) => {
      const v = e[c.key];
      if (v !== undefined) ex.getRow(r + 2).getCell(i + 1).value = v;
    });
  });
  for (const key of ["start_date", "end_date"] as const) ex.getColumn(colLetter(key)).numFmt = "yyyy-mm-dd";

  // 작성 안내 시트
  const guide = wb.addWorksheet("작성 안내");
  guide.getColumn(1).width = 16;
  guide.getColumn(2).width = 70;
  const lines: [string, string][] = [
    ["작성 방법", "‘교육목록’ 시트에 한 줄에 차수 하나씩 적습니다. 파란색 제목(*)은 꼭 채워야 합니다."],
    ["묶는 기준", "연도·교육 유형·교육명이 같은 줄은 한 교육의 1차, 2차...로 등록됩니다."],
    ["연도·월", "시작일 기준으로 해당 연도·월 일정에 들어갑니다. 연도 칸을 비우면 시작일의 연도를 씁니다."],
    ["중복", "같은 연도에 같은 유형·교육명이 이미 있으면 그 교육은 건너뜁니다. 같은 파일을 다시 올려도 중복되지 않습니다."],
    ["업로드", "연간 일정 > 엑셀 업로드에서 파일을 고르면 먼저 미리보기로 확인하고, 문제가 없을 때만 등록됩니다."],
    ["", ""],
    ["항목", "설명"],
    ...COLUMNS.map((c) => [headerLabel(c), c.note || "-"] as [string, string]),
  ];
  lines.forEach(([a, b], i) => {
    const row = guide.getRow(i + 1);
    row.getCell(1).value = a;
    row.getCell(2).value = b;
    row.getCell(1).font = { bold: true };
    row.getCell(2).alignment = { wrapText: true, vertical: "top" };
  });

  wb.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: "visible" }];
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

// ------------------------------------------------------------
// 업로드 파일 해석
// ------------------------------------------------------------
export type ImportContext = {
  types: { id: string; name: string; color: string }[];
  users: { id: string; name: string }[];
  /** 이미 등록된 교육 키: `${year}|${typeId}|${normName}` */
  existingKeys: Set<string>;
  today: string; // YYYY-MM-DD
};

export type PreviewSession = {
  no: number;
  startDate: string;
  endDate: string;
  ownerName: string | null;
  phase: Phase;
  row: number;
};

export type PreviewProgram = {
  key: string;
  name: string;
  year: number;
  typeName: string;
  typeColor: string;
  category: string;
  duplicate: boolean;
  sessions: PreviewSession[];
};

export type RowIssue = { row: number; message: string };

export type ParseResult = {
  rowCount: number;
  errors: RowIssue[];
  warnings: RowIssue[];
  programs: PreviewProgram[];
  /** 등록할(중복 아닌) 교육 — save_program 형식 */
  inputs: ProgramInput[];
};

type CellValue = ExcelJS.CellValue;

function cellText(v: CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("result" in v) return cellText(v.result as CellValue);
    if ("text" in v) return String(v.text).trim();
    if ("error" in v) return "";
  }
  return String(v).trim();
}

const pad = (n: number) => String(n).padStart(2, "0");
function validYmd(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (y < 2000 || y > 2100 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** 엑셀 날짜(Date·일련번호·여러 형식의 문자열)를 YYYY-MM-DD 로 */
function cellDate(v: CellValue): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "object" && !(v instanceof Date) && "result" in v) return cellDate(v.result as CellValue);
  if (v instanceof Date) {
    // exceljs 는 날짜를 UTC 자정으로 돌려줌
    return validYmd(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  }
  if (typeof v === "number") {
    // 엑셀 일련번호 (1900 기준)
    const ms = Math.round((v - 25569) * 86400 * 1000);
    const dt = new Date(ms);
    return validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  const s = cellText(v);
  const m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) return validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return validYmd(Number(compact[1]), Number(compact[2]), Number(compact[3]));
  return null;
}

function cellNumber(v: CellValue): number | null {
  if (typeof v === "number") return v;
  const s = cellText(v).replace(/[,\s원]/g, "");
  if (!s) return null;
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

const YES = new Set(["y", "yes", "예", "o", "필수", "true", "1", "ㅇ"]);
const NO = new Set(["n", "no", "아니오", "아니요", "x", "false", "0", ""]);

export async function parseWorkbook(data: ArrayBuffer, ctx: ImportContext): Promise<ParseResult | { fatal: string }> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(data);
  } catch {
    return { fatal: "엑셀 파일을 읽을 수 없습니다. 양식(.xlsx) 파일인지 확인해주세요." };
  }

  const ws =
    wb.getWorksheet(DATA_SHEET) ??
    wb.worksheets.find((w) => w.state === "visible" && w.name !== "작성 예시" && w.name !== "작성 안내");
  if (!ws) return { fatal: "‘교육목록’ 시트를 찾을 수 없습니다. 내려받은 양식을 사용해주세요." };

  // 제목 줄에서 열 위치 찾기 (열 순서를 바꿔도 됨)
  const colIndex = new Map<ColumnKey, number>();
  ws.getRow(1).eachCell((cell, col) => {
    const h = normHeader(cellText(cell.value));
    const match = COLUMNS.find((c) => normHeader(c.header) === h);
    if (match && !colIndex.has(match.key)) colIndex.set(match.key, col);
  });
  const missing = COLUMNS.filter((c) => c.required && !colIndex.has(c.key)).map((c) => c.header);
  if (missing.length) {
    return { fatal: `첫 줄에 ${missing.join(", ")} 열이 없습니다. 내려받은 양식의 제목 줄을 그대로 사용해주세요.` };
  }

  const typeByName = new Map(ctx.types.map((t) => [normName(t.name), t]));
  const userByName = new Map(ctx.users.map((u) => [normName(u.name), u]));

  const errors: RowIssue[] = [];
  const warnings: RowIssue[] = [];
  type Group = {
    key: string;
    name: string;
    year: number;
    type: ImportContext["types"][number];
    category: string;
    mandatory: boolean;
    purpose: string;
    target: string;
    rows: { no: number | null; session: SessionInput; ownerName: string | null; row: number }[];
  };
  const groups = new Map<string, Group>();
  let rowCount = 0;

  const lastRow = ws.actualRowCount > 0 ? ws.lastRow?.number ?? 1 : 1;
  for (let r = 2; r <= lastRow; r++) {
    const row = ws.getRow(r);
    const get = (k: ColumnKey) => {
      const i = colIndex.get(k);
      return i ? row.getCell(i).value : null;
    };
    const text = (k: ColumnKey) => cellText(get(k));

    if (COLUMNS.every((c) => !text(c.key))) continue; // 빈 줄
    rowCount++;
    if (rowCount > MAX_ROWS) {
      errors.push({ row: r, message: `한 번에 ${MAX_ROWS}줄까지 올릴 수 있습니다. 파일을 나눠서 올려주세요.` });
      break;
    }

    const rowErrors: string[] = [];
    const name = text("name").slice(0, 100);
    if (!name) rowErrors.push("교육명이 비어 있습니다");

    const typeText = text("type");
    const type = typeByName.get(normName(typeText));
    if (!typeText) rowErrors.push("교육 유형이 비어 있습니다");
    else if (!type) rowErrors.push(`교육 유형 ‘${typeText}’이(가) 없습니다 (${ctx.types.map((t) => t.name).join(", ")} 중 선택)`);

    const startRaw = get("start_date");
    const start = cellDate(startRaw);
    if (!cellText(startRaw)) rowErrors.push("시작일이 비어 있습니다");
    else if (!start) rowErrors.push(`시작일 ‘${cellText(startRaw)}’을(를) 날짜로 읽을 수 없습니다 (예: 2025-03-10)`);

    const endRaw = get("end_date");
    let end = cellDate(endRaw);
    if (cellText(endRaw) && !end) rowErrors.push(`종료일 ‘${cellText(endRaw)}’을(를) 날짜로 읽을 수 없습니다`);
    if (!cellText(endRaw)) end = start;
    if (start && end && end < start) rowErrors.push("종료일이 시작일보다 빠릅니다");

    let year = start ? Number(start.slice(0, 4)) : NaN;
    const yearNum = cellNumber(get("year"));
    if (yearNum !== null) {
      if (!Number.isInteger(yearNum) || yearNum < 2000 || yearNum > 2100) rowErrors.push(`연도 ‘${text("year")}’이(가) 올바르지 않습니다`);
      else {
        if (start && yearNum !== year) warnings.push({ row: r, message: `연도(${yearNum})와 시작일 연도(${year})가 달라 ${yearNum}년 교육으로 등록합니다` });
        year = yearNum;
      }
    }

    const noNum = cellNumber(get("session_no"));
    if (noNum !== null && (!Number.isInteger(noNum) || noNum < 1)) rowErrors.push(`차수 ‘${text("session_no")}’은(는) 1 이상의 숫자여야 합니다`);

    const phaseText = text("phase");
    let phase: Phase;
    if (phaseText) {
      if (!(PHASES as readonly string[]).includes(phaseText)) {
        rowErrors.push(`진행 단계 ‘${phaseText}’이(가) 올바르지 않습니다 (${PHASES.join("/")} 중 선택)`);
        phase = "기획";
      } else phase = phaseText as Phase;
    } else {
      phase = end && end < ctx.today ? "완료" : "기획";
    }

    const budget = cellNumber(get("budget"));
    if (Number.isNaN(budget)) rowErrors.push(`예산 ‘${text("budget")}’은(는) 숫자여야 합니다`);

    const mandatoryText = text("mandatory").toLowerCase();
    if (!YES.has(mandatoryText) && !NO.has(mandatoryText)) rowErrors.push(`필수 여부 ‘${text("mandatory")}’은(는) Y 또는 N 이어야 합니다`);

    const ownerText = text("owner");
    const owner = ownerText ? userByName.get(normName(ownerText)) : undefined;
    if (ownerText && !owner) warnings.push({ row: r, message: `담당자 ‘${ownerText}’을(를) 앱 사용자에서 찾지 못해 미지정으로 등록합니다` });

    if (rowErrors.length) {
      rowErrors.forEach((message) => errors.push({ row: r, message }));
      continue;
    }

    const key = `${year}|${type!.id}|${normName(name)}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        name,
        year,
        type: type!,
        category: text("category").slice(0, 50),
        mandatory: YES.has(mandatoryText),
        purpose: text("purpose").slice(0, 1000),
        target: text("target").slice(0, 1000),
        rows: [],
      };
      groups.set(key, g);
    } else {
      g.category ||= text("category").slice(0, 50);
      g.mandatory ||= YES.has(mandatoryText);
      g.purpose ||= text("purpose").slice(0, 1000);
      g.target ||= text("target").slice(0, 1000);
    }
    g.rows.push({
      no: noNum,
      row: r,
      ownerName: owner?.name ?? null,
      session: {
        start_date: start!,
        end_date: end!,
        location: text("location").slice(0, 200),
        owner_id: owner?.id ?? "",
        phase,
        budget: budget !== null && !Number.isNaN(budget) ? String(Math.round(budget)) : "",
        vendor_name: text("vendor").slice(0, 100),
        center_name: text("center").slice(0, 100),
        instructor_name: text("instructor").slice(0, 100),
      },
    });
  }

  const programs: PreviewProgram[] = [];
  const inputs: ProgramInput[] = [];
  for (const g of groups.values()) {
    if (g.rows.length > 50) {
      errors.push({ row: g.rows[0].row, message: `‘${g.name}’ 차수가 50개를 넘습니다` });
      continue;
    }
    g.rows.sort((a, b) => (a.no ?? Infinity) - (b.no ?? Infinity) || a.session.start_date.localeCompare(b.session.start_date));
    const duplicate = ctx.existingKeys.has(g.key);
    programs.push({
      key: g.key,
      name: g.name,
      year: g.year,
      typeName: g.type.name,
      typeColor: g.type.color,
      category: g.category,
      duplicate,
      sessions: g.rows.map((x, i) => ({
        no: i + 1,
        startDate: x.session.start_date,
        endDate: x.session.end_date,
        ownerName: x.ownerName,
        phase: x.session.phase,
        row: x.row,
      })),
    });
    if (!duplicate) {
      inputs.push({
        year: g.year,
        name: g.name,
        training_type_id: g.type.id,
        category: g.category,
        purpose: g.purpose,
        target_criteria: g.target,
        is_mandatory: g.mandatory,
        sessions: g.rows.map((x) => x.session),
      });
    }
  }

  programs.sort((a, b) => a.year - b.year || a.sessions[0].startDate.localeCompare(b.sessions[0].startDate));
  errors.sort((a, b) => a.row - b.row);
  warnings.sort((a, b) => a.row - b.row);
  return { rowCount, errors, warnings, programs, inputs };
}

export const programKey = (year: number, typeId: string, name: string) => `${year}|${typeId}|${normName(name)}`;
