/* eslint-disable @typescript-eslint/no-inferrable-types */
import { AcRepeaterExtension } from "../../../core/ac-repeater-extension";
import { IAcRepeaterExtension } from "../../../interfaces/ac-repeater-extension.interface";
import { IAcRepeaterRow } from "../../../interfaces/ac-repeater-row.interface";
import { AcEnumRepeaterHook } from "../../../enums/ac-enum-repeater-hooks.enum";
import { IAcRepeaterRowSelectionChangeEvent } from "../../../interfaces/event-args/ac-repeater-row-selection-change-event.interface";
import { IAcRepeaterRowSelectionHookArgs } from "../../../interfaces/hook-args/ac-repeater-row-selection-hook-args.interface";

export class AcRepeaterRowSelectionExtension extends AcRepeaterExtension {
  private _allowMultipleSelection: boolean = true;
  get allowMultipleSelection(): boolean {
    return this.repeaterApi ? this.repeaterApi.allowMultipleSelection : this._allowMultipleSelection;
  }
  set allowMultipleSelection(value: boolean) {
    this._allowMultipleSelection = value;
    if (this.repeaterApi) {
      this.repeaterApi.allowMultipleSelection = value;
      const hookArgs: IAcRepeaterRowSelectionHookArgs = {
        repeaterApi: this.repeaterApi,
        value: value
      };
      this.repeaterApi.hooks.execute({ hook: AcEnumRepeaterHook.AllowMultipleSelectionChange, args: hookArgs });
    }
  }

  private _allowSelection: boolean = true;
  get allowSelection(): boolean {
    return this.repeaterApi ? this.repeaterApi.allowSelection : this._allowSelection;
  }
  set allowSelection(value: boolean) {
    this._allowSelection = value;
    if (this.repeaterApi) {
      this.repeaterApi.allowSelection = value;
      const hookArgs: IAcRepeaterRowSelectionHookArgs = {
        repeaterApi: this.repeaterApi,
        value: value
      };
      this.repeaterApi.hooks.execute({ hook: AcEnumRepeaterHook.AllowSelectionChange, args: hookArgs });
    }
  }

  override init() {
    super.init();
    if (this.repeaterApi) {
      this.repeaterApi.allowSelection = this._allowSelection;
      this.repeaterApi.allowMultipleSelection = this._allowMultipleSelection;
    }
  }

  clearSelection() {
    this.repeaterApi?.clearSelection();
  }

  selectAll() {
    this.repeaterApi?.selectAll();
  }

  toggleSelectAll() {
    this.repeaterApi?.toggleSelectAll();
  }

  getSelectedRows(): IAcRepeaterRow[] {
    return this.repeaterApi?.getSelectedRows() ?? [];
  }

  getSelectedRowsData(): any[] {
    return this.repeaterApi?.getSelectedData() ?? [];
  }

  getSelectedRowsDataKeyValues({ key }: { key: string }): any[] {
    return this.repeaterApi?.getSelectedRowsDataKeyValues({ key }) ?? [];
  }

  setRowSelection({ repeaterRow, isSelected, rowId, key, value }: { repeaterRow?: IAcRepeaterRow, rowId?: string, key?: string, value?: any, isSelected: boolean }) {
    this.repeaterApi?.setRowSelection({ repeaterRow, rowId, key, value, isSelected });
  }

  override getState(): any {
    return {
      selectedRowIds: this.repeaterApi ? Array.from(this.repeaterApi.selectedRowIds) : [],
      isAllSelected: this.repeaterApi?.isAllSelected ?? false
    };
  }

  override setState({ state }: { state: any }) {
    if (state && this.repeaterApi) {
      if (Array.isArray(state.selectedRowIds)) {
        this.repeaterApi.selectedRowIds = new Set(state.selectedRowIds);
      }
      if (typeof state.isAllSelected === 'boolean') {
        this.repeaterApi.isAllSelected = state.isAllSelected;
      }
      this.repeaterApi.refreshSelection();
    }
  }
}

export const AC_REPEATER_ROW_SELECTION_EXTENSION: IAcRepeaterExtension = {
  extensionName: 'ROW_SELECTION',
  extensionClass: AcRepeaterRowSelectionExtension
};
