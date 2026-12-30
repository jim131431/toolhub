import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { normalizeAccount, parseLedgerText } from "@/lib/desk";
import { nowIso } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const accountRaw = await readFile(path.join(process.cwd(), "data", "paper_account.json"), "utf8");
    const ledgerRaw = await readFile(path.join(process.cwd(), "data", "ledger.jsonl"), "utf8");
    return NextResponse.json({
      ok: true,
      source: "本地交易台种子文件 data/paper_account.json 与 data/ledger.jsonl",
      fetchedAt: nowIso(),
      data: {
        account: normalizeAccount(JSON.parse(accountRaw)),
        ledger: parseLedgerText(ledgerRaw),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        source: "本地交易台种子文件",
        fetchedAt: nowIso(),
        error: error instanceof Error ? error.message : "无法读取交易台数据。",
      },
      { status: 500 },
    );
  }
}
