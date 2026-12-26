import { getCoreRowModel, type TableOptions } from "@tanstack/react-table";
import type { Row } from "./model";

export function tableOptions(data: Row[], visible: string[]): TableOptions<Row> {
  return {
    data,
    columns: visible.map((id) => ({ id })),
    // ページ移動と行の切り出しは App が管理する。
    manualPagination: true,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.c.id,
  };
}
