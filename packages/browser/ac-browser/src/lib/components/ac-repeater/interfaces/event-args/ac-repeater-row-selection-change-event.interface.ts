import { AcRepeaterApi } from "../../core/ac-repeater-api";
import { IAcRepeaterRow } from "../ac-repeater-row.interface";

export interface IAcRepeaterRowSelectionChangeEvent {
  selectedRowIds: string[];
  selectedRows: IAcRepeaterRow[];
  selectedData: any[];
  repeaterApi: AcRepeaterApi;
}
