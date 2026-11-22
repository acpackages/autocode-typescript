/* eslint-disable prefer-const */
/* eslint-disable @typescript-eslint/no-inferrable-types */
import { AC_DATA_MANAGER_EVENT, AcDataManager, AcEvents, AcHooks, AcSortOrder, IAcDataManagerDisplayedRowsChangeEvent } from "@autocode-ts/autocode";
import { AcPaginationElement } from "../../ac-pagination/_ac-pagination.export";
import { AcEnumRepeaterEvent } from "../enums/ac-enum-repeater-event.enum";
import { AcEnumRepeaterHook } from "../enums/ac-enum-repeater-hooks.enum";
import { IAcRepeaterState } from "../interfaces/ac-repeater-state.interface";
import { IAcRepeaterDisplayedRowsChangeEvent } from "../interfaces/event-args/ac-repeater-displayed-rows-change-event.interface";
import { IIAcRepeaterRowEvent } from "../interfaces/event-args/ac-repeater-row-event.interface";
import { IIAcRepeaterRowPositionChangeEvent } from "../interfaces/event-args/ac-repeater-row-position-change-event.interface";
import { IAcRepeaterTotalRowsChangeEvent } from "../interfaces/event-args/ac-repeater-total-rows-change-event.interface";
import { IAcRepeaterRowSelectionChangeEvent } from "../interfaces/event-args/ac-repeater-row-selection-change-event.interface";
import { IAcRepeaterRowSelectionHookArgs } from "../interfaces/hook-args/ac-repeater-row-selection-hook-args.interface";
import { IAcRepeaterExtensionEnabledHookArgs } from "../interfaces/hook-args/ac-repeater-extension-enabled-hook-args.interface";
import { IIAcRepeaterRowAddHookArgs } from "../interfaces/hook-args/ac-repeater-row-add-hook-args.interface";
import { IIAcRepeaterRowDeleteHookArgs } from "../interfaces/hook-args/ac-repeater-row-delete-hook-args.interface";
import { IIAcRepeaterRowFocusHookArgs } from "../interfaces/hook-args/ac-repeater-row-focus-hook-args.interface";
import { IIAcRepeaterRowUpdateHookArgs } from "../interfaces/hook-args/ac-repeater-row-update-hook-args.interface";
import { IAcRepeaterUsePaginationChangeHookArgs } from "../interfaces/hook-args/ac-repeater-use-pagination-change-hook-args.interface";
import { IAcRepeaterRow } from "../interfaces/ac-repeater-row.interface";
import { IAcRepeaterField } from "../interfaces/ac-repeater-field.interface";
import { AcRepeaterExtension } from "./ac-repeater-extension";
import { AcRepeaterExtensionManager } from "./ac-repeater-extension-manager";
import { AcRepeaterState } from "./ac-repeater-state";
import { AcRepeaterEventHandler } from "./ac-repeater-event-handler";
import { AcRepeaterElement } from "../elements/ac-repeater.element";
import { AcEnumDataSourceType } from "../../../enums/ac-enum-data-source-type.enum";
import { IAcRepeaterFieldDef } from "../interfaces/ac-repeater-field-def.interface";
import { IAcRepeaterRowEditorArgs } from "../interfaces/callback-args/ac-repeater-row-editor-args.interface";
import { IAcRepeaterRowRendererElementArgs } from "../interfaces/callback-args/ac-repeater-row-renderer-element-args.interface";

export class AcRepeaterApi {

  get data(): any[] {
    return this.dataManager.data;
  }
  set data(value: any[]) {
    this.dataManager.data = value;
  }

  get repeaterRows(): IAcRepeaterRow[] {
    if (this.dataManager) {
      return this.dataManager.rows as any[];
    }
    return [];
  }

  get displayedRepeaterRows(): IAcRepeaterRow[] {
    if (this.dataManager) {
      return this.dataManager.displayedRows as any[];
    }
    return [];
  }

  private _showAddButton: boolean = false;
    get showAddButton(): boolean {
      return this._showAddButton;
    }
    set showAddButton(value: boolean) {
      if (this._showAddButton != value) {
        this._showAddButton = value;
        if (this.pagination) {
          this.pagination.showAddButton = value;
        }
      }
    }

  private _usePagination: boolean = false;
  get usePagination(): boolean {
    return this._usePagination;
  }
  set usePagination(value: boolean) {
    const hookArgs: IAcRepeaterUsePaginationChangeHookArgs = {
      usePagination: value,
      repeaterApi: this,
      oldUsePagination: this._usePagination
    };
    this._usePagination = value;
    if (value == true) {
      this.pagination = new AcPaginationElement();
      this.pagination.bindDataManager({ dataManager: this.dataManager });
      this.pagination.showAddButton = this.showAddButton;
      this.pagination.addEventListener('add', () => {
        this.events.execute({ event: AcEnumRepeaterEvent.AddClick });
      });
    } else {
      this.pagination = undefined;
    }
    this.hooks.execute({ hook: AcEnumRepeaterHook.UsePaginationChange, args: hookArgs });
  }

  activeRepeaterRow: IAcRepeaterRow | undefined;
  repeater!: AcRepeaterElement;
  repeaterState: AcRepeaterState;
  dataManager: AcDataManager = new AcDataManager();
  eventHandler!: AcRepeaterEventHandler;
  events: AcEvents = new AcEvents();
  extensions: Record<string, AcRepeaterExtension> = {};
  hooks: AcHooks = new AcHooks();
  hoverCellId?: string;
  hoverColumnId?: string;
  hoverRowId?: string;
  pagination?: AcPaginationElement;
  sortOrder: AcSortOrder = new AcSortOrder();
  private _rowRendererFunction?: ((args: IAcRepeaterRowRendererElementArgs) => HTMLElement | string | void) | any;
  get rowRendererFunction(): ((args: IAcRepeaterRowRendererElementArgs) => HTMLElement | string | void) | any {
    return this._rowRendererFunction;
  }
  set rowRendererFunction(value: ((args: IAcRepeaterRowRendererElementArgs) => HTMLElement | string | void) | any) {
    if (this._rowRendererFunction !== value) {
      this._rowRendererFunction = value;
      this.refreshRows();
    }
  }

  refreshRows(): void {
    if (this.repeaterRows.length > 0) {
      const hookArgs: IAcRepeaterDisplayedRowsChangeEvent = {
        displayedRows: this.displayedRepeaterRows,
        repeaterApi: this
      };
      this.hooks.execute({ hook: AcEnumRepeaterHook.DisplayedRowsChange, args: hookArgs });
      this.events.execute({ event: AcEnumRepeaterEvent.DisplayedRowsChange, args: hookArgs });
    }
  }
  rowEditorFunction?: (args: IAcRepeaterRowEditorArgs) => HTMLElement;
  allowEdit: boolean = false;
  editMode: 'row' | 'none' = 'row';
  activeEditingRow?: any;

  selectionMode: 'none' | 'single' | 'multiple' = 'multiple';

  private _allowSelection: boolean = false;
  get allowSelection(): boolean {
    return this._allowSelection;
  }
  set allowSelection(value: boolean) {
    if (this._allowSelection !== value) {
      this._allowSelection = value;
      const hookArgs: IAcRepeaterRowSelectionHookArgs = {
        repeaterApi: this,
        value: value
      };
      this.hooks?.execute({ hook: AcEnumRepeaterHook.AllowSelectionChange, args: hookArgs });
      this.refreshSelectionUI();
    }
  }

  private _allowMultipleSelection: boolean = true;
  get allowMultipleSelection(): boolean {
    return this._allowMultipleSelection;
  }
  set allowMultipleSelection(value: boolean) {
    if (this._allowMultipleSelection !== value) {
      this._allowMultipleSelection = value;
      const hookArgs: IAcRepeaterRowSelectionHookArgs = {
        repeaterApi: this,
        value: value
      };
      this.hooks?.execute({ hook: AcEnumRepeaterHook.AllowMultipleSelectionChange, args: hookArgs });
      this.refreshSelectionUI();
    }
  }

  selectOnRowClick: boolean = false;
  showSelectionCheckbox: boolean = true;
  showSelectAllInHeader: boolean = true;
  selectionWorkflowMode: 'interactive' | 'alwaysVisible' = 'interactive';

  private _isSelecting: boolean = false;
  get isSelecting(): boolean {
    return this._isSelecting;
  }
  set isSelecting(value: boolean) {
    if (this._isSelecting !== value) {
      this._isSelecting = value;
      this.refreshSelectionUI();
    }
  }

  startSelection(): void {
    if (!this.allowSelection) return;
    this._isSelecting = true;
    const eventArgs = {
      repeaterApi: this,
      selectedRowIds: Array.from(this.selectedRowIds),
      selectedRows: this.getSelectedRows(),
      selectedData: this.getSelectedData()
    };
    this.hooks?.execute({ hook: AcEnumRepeaterHook.SelectionStart, args: eventArgs });
    this.events?.execute({ event: AcEnumRepeaterEvent.SelectionStart, args: eventArgs });
    this.refreshSelectionUI();
  }

  completeSelection(): void {
    this._isSelecting = false;
    const eventArgs = {
      repeaterApi: this,
      selectedRowIds: Array.from(this.selectedRowIds),
      selectedRows: this.getSelectedRows(),
      selectedData: this.getSelectedData()
    };
    this.hooks?.execute({ hook: AcEnumRepeaterHook.SelectionComplete, args: eventArgs });
    this.events?.execute({ event: AcEnumRepeaterEvent.SelectionComplete, args: eventArgs });
    this.refreshSelectionUI();
  }

  cancelSelection({ clear = false }: { clear?: boolean } = {}): void {
    if (clear) {
      this.clearSelection();
    }
    this._isSelecting = false;
    const eventArgs = {
      repeaterApi: this,
      selectedRowIds: Array.from(this.selectedRowIds),
      selectedRows: this.getSelectedRows(),
      selectedData: this.getSelectedData()
    };
    this.hooks?.execute({ hook: AcEnumRepeaterHook.SelectionCancel, args: eventArgs });
    this.events?.execute({ event: AcEnumRepeaterEvent.SelectionCancel, args: eventArgs });
    this.refreshSelectionUI();
  }

  selectedRowIds: Set<string> = new Set<string>();
  isAllSelected: boolean = false;
  deselectedRowIds: Set<string> = new Set<string>();
  lastSelectedRowIndex: number = -1;

  // PERF FIX (1.4): O(1) row lookup Maps — rebuilt on every DisplayedRowsChange
  private _rowByIdMap: Map<string, IAcRepeaterRow> = new Map();
  private _rowByIndexMap: Map<number, IAcRepeaterRow> = new Map();
  private _applyingState: boolean = false;

  private _fields: IAcRepeaterField[] = [];
  get fields(): IAcRepeaterField[] {
    return this._fields;
  }
  set fields(value: IAcRepeaterField[]) {
    this._fields = value ?? [];
    this.updateHeaderFields();
    this.hooks.execute({ hook: AcEnumRepeaterHook.FieldsChange, args: { fields: this._fields, repeaterApi: this } });
    this.events.execute({ event: AcEnumRepeaterEvent.FieldsChange, args: { fields: this._fields, repeaterApi: this } });
  }

  updateHeaderFields() {
    if (this.repeater) {
      const filterEl = this.repeater.querySelector('ac-data-filter') as any;
      if (filterEl) {
        filterEl.fields = this._fields;
      }
      const sortEl = this.repeater.querySelector('ac-data-sort') as any;
      if (sortEl) {
        sortEl.fields = this._fields;
      }
    }
  }

  constructor({ repeater }: { repeater: AcRepeaterElement }) {
    AcRepeaterExtensionManager.registerBuiltInExtensions();
    this.repeater = repeater;
    this.repeaterState = new AcRepeaterState({ repeaterApi: this });
    this.eventHandler = new AcRepeaterEventHandler({ repeaterApi: this });
    this.dataManager.on({
      event: AC_DATA_MANAGER_EVENT.DisplayedRowsChange,
      callback: (args: IAcDataManagerDisplayedRowsChangeEvent) => {
        const hookArgs: IAcRepeaterDisplayedRowsChangeEvent = {
          displayedRows: (args.displayedRows ?? this.displayedRepeaterRows) as any[],
          repeaterApi: this
        };
        // PERF FIX (1.4): Rebuild O(1) lookup Maps on each displayed rows change
        this._rowByIdMap.clear();
        this._rowByIndexMap.clear();
        for (const row of this.repeaterRows) {
          this._rowByIdMap.set(row.rowId, row);
          this._rowByIndexMap.set(row.index, row);
        }
        this.hooks.execute({ hook: AcEnumRepeaterHook.DisplayedRowsChange, args: hookArgs });
        this.events.execute({ event: AcEnumRepeaterEvent.DisplayedRowsChange, args: hookArgs });
      }
    });
    this.dataManager.on({
      event: AC_DATA_MANAGER_EVENT.TotalRowsChange,
      callback: (args: any) => {
        const eventArgs: IAcRepeaterTotalRowsChangeEvent = {
          totalRows: args.totalRows ?? this.dataManager.totalRows,
          repeaterApi: this
        };
        this.hooks.execute({ hook: AcEnumRepeaterHook.TotalRowsChange, args: eventArgs });
        this.events.execute({ event: AcEnumRepeaterEvent.TotalRowsChange, args: eventArgs });
      }
    });
    // Reset pagination to page 1 when sort changes.
    // FIX: filterGroup subscription removed here — AcDataManager already handles filter
    // changes internally and fires DisplayedRowsChange. A direct subscription caused a
    // double-trigger and could blank the body by resetting pagination before rows loaded.
    this.sortOrder.events.subscribe({
      event: 'change', callback: () => this.resetPaginationToFirstPage()
    });
  }

  addRow({ data, append = true, highlightRow = false, index }: { data?: any, append?: boolean, highlightRow?: boolean, index?: number } = {}) {
    if (index === undefined) {
      index = append ? this.dataManager.totalRows : 0;
    }
    const isAppend = index >= this.dataManager.totalRows;
    const dataRow = this.dataManager.addRow({ data, index });
    const repeaterRow = dataRow as IAcRepeaterRow;

    const hookArgs: IIAcRepeaterRowAddHookArgs = {
      repeaterApi: this,
      repeaterRow: repeaterRow,
      append: isAppend,
      highlightRow: highlightRow
    };
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowAdd, args: hookArgs });

    const eventArgs: IIAcRepeaterRowEvent = {
      repeaterApi: this,
      repeaterRow: repeaterRow
    };
    this.events.execute({ event: AcEnumRepeaterEvent.RowAdd, args: eventArgs });
    return repeaterRow;
  }

  deleteRow({ data, rowId, index, key, value, highlightRow = false }: { data?: any, rowId?: string, index?: number, key?: string, value?: any, highlightRow?: boolean }) {
    let targetRow: IAcRepeaterRow | undefined;
    if (rowId) {
      targetRow = this.getRowById({ rowId });
    } else if (index !== undefined) {
      targetRow = this.getRowByIndex({ index });
    } else if (key && value !== undefined) {
      targetRow = this.getRowByKeyValue({ key, value });
    }

    const resolvedRowId = rowId || targetRow?.rowId;
    const dataRow = this.dataManager.deleteRow({ data, rowId: resolvedRowId, index, key, value });
    const rowToDelete = targetRow || (dataRow as IAcRepeaterRow | undefined);

    if (rowToDelete) {
      const deletedId = rowToDelete.rowId;
      if (deletedId) {
        this.selectedRowIds.delete(deletedId);
        this.deselectedRowIds.delete(deletedId);
        this._rowByIdMap.delete(deletedId);
        if (rowToDelete.index !== undefined) {
          this._rowByIndexMap.delete(rowToDelete.index);
        }
        if (this.activeEditingRow?.rowId === deletedId) {
          this.activeEditingRow = undefined;
        }
      }

      const deleteHookArgs: IIAcRepeaterRowDeleteHookArgs = {
        repeaterApi: this,
        repeaterRow: rowToDelete,
        highlightRow: highlightRow
      };
      this.hooks.execute({ hook: AcEnumRepeaterHook.RowDelete, args: deleteHookArgs });

      const eventArgs: IIAcRepeaterRowEvent = {
        repeaterApi: this,
        repeaterRow: rowToDelete
      };
      this.events.execute({ event: AcEnumRepeaterEvent.RowDelete, args: eventArgs });
    }
    return rowToDelete;
  }

  enableExtension({ extensionName }: { extensionName: string }): AcRepeaterExtension | null {
    if (AcRepeaterExtensionManager.hasExtension({ extensionName: extensionName })) {
      const extensionInstance = AcRepeaterExtensionManager.createInstance({ extensionName: extensionName });
      if (extensionInstance) {
        extensionInstance.repeaterApi = this;
        const hookId: string = this.hooks.subscribeAllHooks({
          callback: (hook: string, args: any) => {
            extensionInstance.handleHook({ hook: hook, args: args });
          }
        });
        extensionInstance.hookId = hookId;
        extensionInstance.init();
        this.extensions[extensionName] = extensionInstance;
        const hookArgs: IAcRepeaterExtensionEnabledHookArgs = {
          extensionName: extensionName,
          repeaterApi: this,
        };
        this.hooks.execute({ hook: AcEnumRepeaterHook.ExtensionEnable, args: hookArgs });
        return extensionInstance;
      }
    }
    return null;
  }

  focusFirstRow({ highlightRow }: { highlightRow?: boolean } = {}) {
    this.focusRow({ index: 0, highlightRow: highlightRow });
  }

  focusLastRow({ highlightRow }: { highlightRow?: boolean } = {}) {
    this.focusRow({ index: this.dataManager.totalRows - 1, highlightRow: highlightRow });
  }

  focusRow({ index, highlightRow = false }: { index: number, highlightRow?: boolean }) {
    const hookArgs: IIAcRepeaterRowFocusHookArgs = {
      repeaterApi: this,
      repeaterRow: this.repeaterRows[index],
      index: index,
      highlightRow: highlightRow
    }
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowFocus, args: hookArgs });
  }

  on({ event, callback }: { event: string, callback: Function }): string {
    return this.events.subscribe({ event: event, callback: callback });
  }

  getRowElement({ rowId, index }: { rowId?: string, index?: number }): HTMLElement | null {
    let row: IAcRepeaterRow | undefined;
    if (rowId) {
      row = this.getRowById({ rowId });
    } else if (index !== undefined) {
      row = this.getRowByIndex({ index });
    }
    return row?.instance?.element ?? null;
  }

  getRowById({ rowId }: { rowId: string }): IAcRepeaterRow | undefined {
    // PERF FIX (1.4): O(1) Map lookup instead of O(n) loop
    return this._rowByIdMap.get(rowId);
  }

  getRowByIndex({ index }: { index: number }): IAcRepeaterRow | undefined {
    // PERF FIX (1.4): O(1) Map lookup instead of O(n) loop
    const result = this._rowByIndexMap.get(index);
    if (result === undefined) {
      console.error(`Cannot find row for index : ${index}`);
    }
    return result;
  }

  getRowByKeyValue({ key, value }: { key: string, value: any }): IAcRepeaterRow | undefined {
    let result: IAcRepeaterRow | undefined;
    for (const row of this.repeaterRows) {
      if (row.data && row.data[key] == value) {
        result = row;
        break;
      }
    }
    return result;
  }

  getState(): IAcRepeaterState {
    this.repeaterState.refresh();
    return this.repeaterState.toJson();
  }

  setState({ state }: { state: IAcRepeaterState }) {
    this.repeaterState.apply(state);
  }

  updateRowPosition({ repeaterRow, oldRepeaterRow }: { repeaterRow: IAcRepeaterRow, oldRepeaterRow: IAcRepeaterRow }) {
    const eventArgs: IIAcRepeaterRowPositionChangeEvent = {
      // oldRepeaterRow: oldRepeaterRow,
      repeaterRow: repeaterRow,
      repeaterApi: this
    };
    this.events.execute({ event: AcEnumRepeaterEvent.RowPositionChange, args: eventArgs });
  }

  // PENDING
  updateRow({ data, value, key, rowId, highlightRow = true, addIfMissing = false }: { data: any, value?: any, key?: string, rowId?: string, highlightRow?: boolean, addIfMissing?: boolean }) {
    const dataRow = this.dataManager.updateRow({ data, value, key, rowId, addIfMissing });
    if (dataRow) {
      const repeaterRow = dataRow as IAcRepeaterRow;
      const updateHookArgs: IIAcRepeaterRowUpdateHookArgs = {
        repeaterApi: this,
        repeaterRow: repeaterRow,
        highlightRow: highlightRow
      };
      this.hooks.execute({ hook: AcEnumRepeaterHook.RowUpdate, args: updateHookArgs });
      const eventArgs: IIAcRepeaterRowEvent = {
        repeaterApi: this,
        repeaterRow: repeaterRow
      };
      this.events.execute({ event: AcEnumRepeaterEvent.RowUpdate, args: eventArgs });
    }
  }

  beginStateApplication(): void {
    this._applyingState = true;
  }

  endStateApplication(): void {
    this._applyingState = false;
  }

  isRowSelected(rowId: string): boolean {
    if (this.isAllSelected) {
      return !this.deselectedRowIds.has(rowId);
    }
    return this.selectedRowIds.has(rowId);
  }

  selectRow({ rowId, isSelected, event }: { rowId: string, isSelected?: boolean, event?: MouseEvent }) {
    const row = this.getRowById({ rowId });
    if (!row) return;

    if (this.selectionMode === 'single' || !this.allowMultipleSelection) {
      this.isAllSelected = false;
      this.deselectedRowIds.clear();
      this.selectedRowIds.clear();
      this.selectedRowIds.add(rowId);
      this.lastSelectedRowIndex = row.index;
    } else {
      if (event && event.shiftKey && this.lastSelectedRowIndex >= 0) {
        const start = Math.min(this.lastSelectedRowIndex, row.index);
        const end = Math.max(this.lastSelectedRowIndex, row.index);
        for (let i = start; i <= end; i++) {
          const r = this.displayedRepeaterRows[i];
          if (r) {
            if (this.isAllSelected) {
              this.deselectedRowIds.delete(r.rowId);
            } else {
              this.selectedRowIds.add(r.rowId);
            }
          }
        }
      } else {
        const shouldSelect = isSelected !== undefined ? isSelected : !this.isRowSelected(rowId);
        if (this.isAllSelected) {
          if (shouldSelect) {
            this.deselectedRowIds.delete(rowId);
          } else {
            this.deselectedRowIds.add(rowId);
            if (this.deselectedRowIds.size >= this.displayedRepeaterRows.length) {
              this.isAllSelected = false;
              this.deselectedRowIds.clear();
              this.selectedRowIds.clear();
            }
          }
        } else {
          if (shouldSelect) {
            this.selectedRowIds.add(rowId);
          } else {
            this.selectedRowIds.delete(rowId);
          }
        }
        this.lastSelectedRowIndex = row.index;
      }
    }

    const eventArgs: IAcRepeaterRowSelectionChangeEvent = {
      selectedRowIds: Array.from(this.selectedRowIds),
      selectedRows: this.getSelectedRows(),
      selectedData: this.getSelectedData(),
      repeaterApi: this
    };

    this.hooks.execute({ hook: AcEnumRepeaterHook.RowSelectionChange, args: eventArgs });
    this.events.execute({ event: AcEnumRepeaterEvent.RowSelectionChange, args: eventArgs });

    this.refreshSelection();
  }

  selectAll() {
    this.isAllSelected = true;
    this.deselectedRowIds.clear();
    this.selectedRowIds.clear();
    for (const row of this.displayedRepeaterRows) {
      this.selectedRowIds.add(row.rowId);
    }
    const eventArgs: IAcRepeaterRowSelectionChangeEvent = {
      selectedRowIds: Array.from(this.selectedRowIds),
      selectedRows: this.getSelectedRows(),
      selectedData: this.getSelectedData(),
      repeaterApi: this
    };
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowSelectionChange, args: eventArgs });
    this.events.execute({ event: AcEnumRepeaterEvent.RowSelectionChange, args: eventArgs });
    this.refreshSelection();
  }

  clearSelection() {
    this.isAllSelected = false;
    this.deselectedRowIds.clear();
    this.selectedRowIds.clear();
    this.lastSelectedRowIndex = -1;
    const eventArgs: IAcRepeaterRowSelectionChangeEvent = {
      selectedRowIds: [],
      selectedRows: [],
      selectedData: [],
      repeaterApi: this
    };
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowSelectionChange, args: eventArgs });
    this.events.execute({ event: AcEnumRepeaterEvent.RowSelectionChange, args: eventArgs });
    this.refreshSelection();
  }

  toggleSelectAll() {
    const allDisplayedSelected = this.isAllSelected
      ? this.deselectedRowIds.size === 0
      : (this.selectedRowIds.size === this.displayedRepeaterRows.length && this.displayedRepeaterRows.length > 0);
    if (allDisplayedSelected) {
      this.clearSelection();
    } else {
      this.selectAll();
    }
  }

  getSelectedRows(): IAcRepeaterRow[] {
    if (this.isAllSelected) {
      return this.repeaterRows.filter(r => !this.deselectedRowIds.has(r.rowId));
    }
    return this.repeaterRows.filter(r => this.selectedRowIds.has(r.rowId));
  }

  getSelectedData(): any[] {
    return this.getSelectedRows().map(r => r.data);
  }

  getSelectedRowsDataKeyValues({ key }: { key: string }): any[] {
    const selectedKeyValues: any[] = [];
    for (const row of this.getSelectedRows()) {
      if (row.data && row.data[key] !== undefined) {
        selectedKeyValues.push(row.data[key]);
      }
    }
    return selectedKeyValues;
  }

  setRowSelection({ repeaterRow, isSelected, rowId, key, value }: { repeaterRow?: IAcRepeaterRow, rowId?: string, key?: string, value?: any, isSelected: boolean }) {
    if (repeaterRow == undefined && rowId) {
      repeaterRow = this.getRowById({ rowId });
    } else if (repeaterRow == undefined && key && value !== undefined) {
      repeaterRow = this.getRowByKeyValue({ key, value });
    }
    if (repeaterRow) {
      this.selectRow({ rowId: repeaterRow.rowId, isSelected });
    }
  }

  refreshSelection() {
    if (this.repeater) {
      const header = this.repeater.querySelector('ac-repeater-header') as any;
      if (header && typeof header.refreshSelection === 'function') {
        header.refreshSelection();
      }
      const body = this.repeater.querySelector('ac-repeater-body') as any;
      if (body?.currentRows) {
        for (const rowEl of body.currentRows) {
          if (typeof rowEl.refreshSelection === 'function') {
            rowEl.refreshSelection();
          }
        }
      }
    }
  }

  refreshSelectionUI() {
    if (this.repeater) {
      const header = this.repeater.querySelector('ac-repeater-header') as any;
      if (header && typeof header.render === 'function') {
        header.render();
      }
      const body = this.repeater.querySelector('ac-repeater-body') as any;
      if (body && typeof body.setDisplayedRows === 'function') {
        body.setDisplayedRows();
      }
    }
  }

  destroy() {
    this.dataManager.destroy();
    this.eventHandler.destroy();
    this.events.destroy();
    this.hooks.destroy();
    if (this.pagination) {
      this.pagination.destroy();
    }
    for (const ext of Object.values(this.extensions)) {
      ext.destroy();
    }
    this.extensions = {};
  }

  private resetPaginationToFirstPage(): void {
    if (this._applyingState) return;
    // FIX: Guard with totalRows > 0 — calling activePage=0 when no rows are loaded
    // triggers updateDisplayedRows() which zeroes out startRow/endRow and prevents
    // the body from rendering rows after data is eventually set.
    if (this.pagination && this.usePagination
        && this.pagination.activePage !== 0
        && this.pagination.totalRows > 0) {
      this.pagination.activePage = 0;
    }
  }

  startEditingRow({ repeaterRow }: { repeaterRow: any }): void {
    if (!this.allowEdit || this.editMode === 'none') return;
    if (this.activeEditingRow) this.stopEditingRow({ commit: true });
    this.activeEditingRow = repeaterRow;
    (repeaterRow.instance as any)?.enterEditMode();
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowEditStart, args: { repeaterApi: this, repeaterRow } });
    this.eventHandler.handleRowEditingStart({ repeaterRow });
  }

  stopEditingRow({ commit = true, changedFields }: { commit?: boolean; changedFields?: string[] } = {}): void {
    if (!this.activeEditingRow) return;
    const row = this.activeEditingRow;
    this.activeEditingRow = undefined;
    const result: any = (row.instance as any)
      ?.exitEditMode({ committed: commit, changedFields })
      ?? { committed: commit, changedFields: changedFields ?? [] };
    this.hooks.execute({ hook: AcEnumRepeaterHook.RowEditStop,
      args: { repeaterApi: this, repeaterRow: row, committed: commit, changedFields: result.changedFields } });
    this.eventHandler.handleRowEditingStop({ repeaterRow: row });
    if (commit && result.changedFields.length > 0) {
      this.updateRow({ data: row.data, rowId: row.rowId, highlightRow: false });
      this.eventHandler.handleRowDataChange({ repeaterRow: row });
    }
  }
}