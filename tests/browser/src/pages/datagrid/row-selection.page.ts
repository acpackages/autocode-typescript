import { AcElement, AcViewChild } from "@autocode-ts/ac-runtime";
import { AcDatagridElement, AC_DATAGRID_EVENT } from "@autocode-ts/ac-browser";
import { customersData } from "../../data/customers-data";

@AcElement({
  selector: 'datagrid-row-selection-page',
  template: `
    <div class="app-page">
      <app-header [title]="'Datagrid : Row Selection (3-Step Interactive Flow)'"></app-header>
      <div class="p-3 flex-fill overflow-hidden d-flex flex-column">
        <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
          <label class="form-label mb-0 fw-bold">Flow Mode:</label>
          <button class="btn btn-sm" [class.btn-success]="isInteractive" [class.btn-outline-success]="!isInteractive" (click)="setInteractive()">Interactive (3-Step)</button>
          <button class="btn btn-sm" [class.btn-secondary]="!isInteractive" [class.btn-outline-secondary]="isInteractive" (click)="setAlwaysVisible()">Always Visible</button>
          <span class="border-start ps-2 ms-1"></span>
          <label class="form-label mb-0 fw-bold">Selection:</label>
          <button class="btn btn-sm" [class.btn-primary]="isMulti" [class.btn-outline-primary]="!isMulti" (click)="setMulti()">Multi</button>
          <button class="btn btn-sm" [class.btn-primary]="!isMulti" [class.btn-outline-primary]="isMulti" (click)="setSingle()">Single</button>
          <button class="btn btn-sm btn-outline-secondary" (click)="selectAll()">Select All</button>
          <button class="btn btn-sm btn-outline-secondary" (click)="clearSelection()">Clear Selection</button>
          <span id="datagrid-flow-status" class="badge bg-info text-dark ms-2">Status: Idle</span>
          <span id="selected-summary" class="ms-auto text-primary fw-bold">Selected: 0 rows</span>
        </div>
        <div class="flex-fill border rounded overflow-hidden">
          <ac-datagrid #grid class="h-100"></ac-datagrid>
        </div>
      </div>
    </div>
  `
})
export class DatagridRowSelectionPage {
  @AcViewChild('#grid') grid!: AcDatagridElement;
  isMulti: boolean = true;
  isInteractive: boolean = true;

  acOnInit() {
    const api = this.grid.datagridApi;
    api.allowSelection = true;
    api.allowMultipleSelection = true;
    api.selectionMode = 'multiple';
    api.showRowNumbers = true;
    api.selectOnRowClick = true;

    api.columnDefinitions = [
      { field: 'first_name', title: "First Name", width: 150 },
      { field: 'last_name', title: "Last Name", width: 150 },
      { field: 'company', title: "Company", width: 220 },
      { field: 'city', title: "City", width: 160 },
      { field: 'country', title: "Country", width: 200 },
      { field: 'salary', title: "Salary", width: 140 }
    ];

    api.events.on({
      event: AC_DATAGRID_EVENT.RowSelectionChange,
      callback: (args: any) => {
        const el = document.getElementById('selected-summary');
        if (el) {
          el.textContent = `Selected: ${args.selectedRowIds?.length || 0} rows`;
        }
      }
    });

    api.events.on({
      event: AC_DATAGRID_EVENT.SelectionStart,
      callback: () => {
        const el = document.getElementById('datagrid-flow-status');
        if (el) {
          el.textContent = 'Status: Selecting';
          el.className = 'badge bg-warning text-dark ms-2';
        }
      }
    });

    api.events.on({
      event: AC_DATAGRID_EVENT.SelectionComplete,
      callback: (args: any) => {
        const el = document.getElementById('datagrid-flow-status');
        if (el) {
          el.textContent = `Status: Complete (${args.selectedRowIds?.length || 0} items)`;
          el.className = 'badge bg-success text-white ms-2';
        }
      }
    });

    api.data = customersData.slice(0, 40);
  }

  setInteractive() {
    this.isInteractive = true;
    this.grid.datagridApi.selectionWorkflowMode = 'interactive';
    this.grid.datagridApi.renderInternalCells();
  }

  setAlwaysVisible() {
    this.isInteractive = false;
    this.grid.datagridApi.selectionWorkflowMode = 'alwaysVisible';
    this.grid.datagridApi.renderInternalCells();
  }

  setMulti() {
    this.isMulti = true;
    this.grid.datagridApi.selectionMode = 'multiple';
    this.grid.datagridApi.allowMultipleSelection = true;
    this.grid.datagridApi.clearSelection();
    this.grid.datagridHeader?.render();
    this.grid.datagridBody?.setDisplayedRows();
  }

  setSingle() {
    this.isMulti = false;
    this.grid.datagridApi.selectionMode = 'single';
    this.grid.datagridApi.allowMultipleSelection = false;
    this.grid.datagridApi.clearSelection();
    this.grid.datagridHeader?.render();
    this.grid.datagridBody?.setDisplayedRows();
  }

  selectAll() {
    this.grid.datagridApi.selectAll();
  }

  clearSelection() {
    this.grid.datagridApi.clearSelection();
  }
}
