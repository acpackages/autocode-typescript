/**
 * @jest-environment jsdom
 */
import './ac-repeater.element';
import { AcRepeaterElement } from './ac-repeater.element';
import { AcEnumRepeaterEvent } from '../enums/ac-enum-repeater-event.enum';
import { IAcRepeaterRowSelectionChangeEvent } from '../interfaces/event-args/ac-repeater-row-selection-change-event.interface';

describe('AcRepeater row selection functionality', () => {
  let repeater: AcRepeaterElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    repeater = document.createElement('ac-repeater') as AcRepeaterElement;
    document.body.appendChild(repeater);
  });

  afterEach(() => {
    repeater.remove();
    document.body.innerHTML = '';
  });

  const testData = [
    { id: 1, name: 'Alice', city: 'New York' },
    { id: 2, name: 'Bob', city: 'London' },
    { id: 3, name: 'Charlie', city: 'Paris' },
    { id: 4, name: 'David', city: 'Tokyo' }
  ];

  it('selects multiple rows and emits RowSelectionChange event', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.allowMultipleSelection = true;
    api.selectionMode = 'multiple';
    api.data = [...testData];

    let lastEvent: IAcRepeaterRowSelectionChangeEvent | null = null;
    api.on({
      event: AcEnumRepeaterEvent.RowSelectionChange,
      callback: (args: IAcRepeaterRowSelectionChangeEvent) => {
        lastEvent = args;
      }
    });

    const rows = api.repeaterRows;
    expect(rows.length).toBe(4);

    api.selectRow({ rowId: rows[0].rowId });
    expect(api.isRowSelected(rows[0].rowId)).toBe(true);
    expect(api.isRowSelected(rows[1].rowId)).toBe(false);
    expect(lastEvent).not.toBeNull();
    expect(lastEvent!.selectedRowIds).toEqual([rows[0].rowId]);
    expect(api.getSelectedRows().length).toBe(1);
    expect(api.getSelectedData()).toEqual([testData[0]]);
    expect(api.getSelectedRowsDataKeyValues({ key: 'name' })).toEqual(['Alice']);

    api.selectRow({ rowId: rows[1].rowId });
    expect(api.isRowSelected(rows[0].rowId)).toBe(true);
    expect(api.isRowSelected(rows[1].rowId)).toBe(true);
    expect(api.getSelectedRows().length).toBe(2);
    expect(api.getSelectedData()).toEqual([testData[0], testData[1]]);
  });

  it('supports single selection mode', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.selectionMode = 'single';
    api.data = [...testData];

    const rows = api.repeaterRows;
    api.selectRow({ rowId: rows[0].rowId });
    expect(api.getSelectedRows().length).toBe(1);
    expect(api.isRowSelected(rows[0].rowId)).toBe(true);

    api.selectRow({ rowId: rows[2].rowId });
    expect(api.getSelectedRows().length).toBe(1);
    expect(api.isRowSelected(rows[0].rowId)).toBe(false);
    expect(api.isRowSelected(rows[2].rowId)).toBe(true);
    expect(api.getSelectedData()).toEqual([testData[2]]);
  });

  it('selectAll, clearSelection, and toggleSelectAll work properly', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.selectionMode = 'multiple';
    api.data = [...testData];

    api.selectAll();
    expect(api.getSelectedRows().length).toBe(4);
    expect(api.isAllSelected).toBe(true);

    api.clearSelection();
    expect(api.getSelectedRows().length).toBe(0);
    expect(api.isAllSelected).toBe(false);

    api.toggleSelectAll();
    expect(api.getSelectedRows().length).toBe(4);

    api.toggleSelectAll();
    expect(api.getSelectedRows().length).toBe(0);
  });

  it('supports Shift+Click range selection', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.allowMultipleSelection = true;
    api.selectionMode = 'multiple';
    api.data = [...testData];

    const rows = api.repeaterRows;

    // Click row 0
    api.selectRow({ rowId: rows[0].rowId });
    expect(api.getSelectedRows().length).toBe(1);

    // Shift-click row 2 -> selects 0, 1, 2
    const shiftEvent = new MouseEvent('click', { shiftKey: true });
    api.selectRow({ rowId: rows[2].rowId, event: shiftEvent });
    expect(api.getSelectedRows().length).toBe(3);
    expect(api.isRowSelected(rows[0].rowId)).toBe(true);
    expect(api.isRowSelected(rows[1].rowId)).toBe(true);
    expect(api.isRowSelected(rows[2].rowId)).toBe(true);
    expect(api.isRowSelected(rows[3].rowId)).toBe(false);
  });

  it('saves and restores selection in state', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.data = [...testData];

    const rows = api.repeaterRows;
    api.selectRow({ rowId: rows[1].rowId });
    api.selectRow({ rowId: rows[3].rowId });

    const state = api.getState();
    expect(state.selected_row_ids).toEqual([rows[1].rowId, rows[3].rowId]);

    api.clearSelection();
    expect(api.getSelectedRows().length).toBe(0);

    api.setState({ state });
    expect(api.isRowSelected(rows[1].rowId)).toBe(true);
    expect(api.isRowSelected(rows[3].rowId)).toBe(true);
    expect(api.isRowSelected(rows[0].rowId)).toBe(false);
    expect(api.getSelectedRows().length).toBe(2);
  });

  it('handles 3-step interactive selection flow (start -> select -> done)', () => {
    const api = repeater.repeaterApi;
    api.allowSelection = true;
    api.allowMultipleSelection = true;
    api.selectionWorkflowMode = 'interactive';
    api.data = [...testData];

    // Initial state (Idle): isSelecting is false
    expect(api.isSelecting).toBe(false);
    const startBtn = repeater.querySelector('.ac-repeater-btn-start-selection') as HTMLElement;
    expect(startBtn).not.toBeNull();
    expect(repeater.querySelector('.ac-repeater-btn-done-selection')).toBeNull();
    expect(repeater.querySelectorAll('.ac-repeater-row-checkbox').length).toBe(0);
    expect(repeater.querySelectorAll('.ac-repeater-row-selection-active').length).toBe(0);

    // Step 01: Start selection
    let startEmitted = false;
    api.on({
      event: AcEnumRepeaterEvent.SelectionStart,
      callback: () => {
        startEmitted = true;
      }
    });

    startBtn.click();
    expect(api.isSelecting).toBe(true);
    expect(startEmitted).toBe(true);

    // Checkboxes should now be rendered in rows
    const rowCheckboxes = repeater.querySelectorAll('.ac-repeater-row-checkbox');
    expect(rowCheckboxes.length).toBe(4);
    expect(repeater.querySelectorAll('.ac-repeater-row-selection-active').length).toBe(4);

    // Complete button (X) and select-all checkbox should be in selection-group div in header
    const selectionGroup = repeater.querySelector('.ac-repeater-selection-group') as HTMLElement;
    expect(selectionGroup).not.toBeNull();
    const doneBtn = repeater.querySelector('.ac-repeater-btn-done-selection') as HTMLElement;
    const selectAllCheckbox = repeater.querySelector('.ac-repeater-select-all-checkbox') as HTMLInputElement;
    expect(selectionGroup.contains(doneBtn)).toBe(true);
    expect(selectionGroup.contains(selectAllCheckbox)).toBe(true);
    expect(doneBtn).not.toBeNull();
    expect(selectAllCheckbox).not.toBeNull();

    // Step 02: Perform selection
    const rows = api.repeaterRows;
    api.selectRow({ rowId: rows[0].rowId });
    api.selectRow({ rowId: rows[2].rowId });
    expect(api.getSelectedRows().length).toBe(2);

    // Step 03: Complete selection
    let completedEvent: any = null;
    api.on({
      event: AcEnumRepeaterEvent.SelectionComplete,
      callback: (args: any) => {
        completedEvent = args;
      }
    });

    doneBtn.click();
    expect(api.isSelecting).toBe(false);
    expect(completedEvent).not.toBeNull();
    expect(completedEvent.selectedRowIds).toEqual([rows[0].rowId, rows[2].rowId]);
    expect(completedEvent.selectedData.length).toBe(2);

    // Checkboxes are hidden after completion, but selection data is preserved
    expect(repeater.querySelectorAll('.ac-repeater-row-checkbox').length).toBe(0);
    expect(repeater.querySelectorAll('.ac-repeater-row-selection-active').length).toBe(0);
    expect(api.getSelectedRows().length).toBe(2);
    expect(api.isRowSelected(rows[0].rowId)).toBe(true);
    expect(api.isRowSelected(rows[2].rowId)).toBe(true);

    // Start button is back in header
    expect(repeater.querySelector('.ac-repeater-btn-start-selection')).not.toBeNull();
  });
});
