import { AcElement, AcViewChild } from "@autocode-ts/ac-runtime";
import { AcRepeaterElement, AcEnumRepeaterEvent, IAcRepeaterRowRendererElementArgs } from "@autocode-ts/ac-browser";
import { customersData } from "../../data/customers-data";

@AcElement({
  selector: 'repeater-row-selection-page',
  template: `
    <div class="app-page">
      <app-header [title]="'Repeater : Row Selection (3-Step Interactive Flow)'"></app-header>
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
          <span id="repeater-flow-status" class="badge bg-info text-dark ms-2">Status: Idle</span>
          <span id="repeater-selected-summary" class="ms-auto text-primary fw-bold">Selected: 0 rows</span>
        </div>
        <div class="flex-fill border rounded bg-white overflow-hidden">
          <ac-repeater #repeater class="h-100"></ac-repeater>
        </div>
      </div>
    </div>
  `
})
export class RepeaterRowSelectionPage {
  @AcViewChild('#repeater') repeater!: AcRepeaterElement;
  isMulti: boolean = true;
  isInteractive: boolean = true;

  acOnInit() {
    const api = this.repeater.repeaterApi;
    api.allowSelection = true;
    api.allowMultipleSelection = true;
    api.selectionMode = 'multiple';
    api.selectOnRowClick = true;
    api.usePagination = true;

    api.fields = [
      { key: 'first_name', label: 'First Name', allowFilter: true, allowSort: true, type: 'STRING' },
      { key: 'last_name', label: 'Last Name', allowFilter: true, allowSort: true, type: 'STRING' },
      { key: 'company', label: 'Company', allowFilter: true, allowSort: true, type: 'STRING' },
      { key: 'city', label: 'City', allowFilter: true, allowSort: true, type: 'STRING' },
      { key: 'country', label: 'Country', allowFilter: true, allowSort: true, type: 'STRING' }
    ];

    api.rowRendererFunction = (args: IAcRepeaterRowRendererElementArgs) => {
      const data = args.row.data;
      const element = document.createElement('div');
      element.className = 'p-3 flex-fill hover-bg-light transition-all';
      element.style.cursor = 'default';

      element.innerHTML = `
        <div class="d-flex align-items-center mb-1">
          <span class="badge bg-secondary me-2" style="width: 28px;">#${args.row.index + 1}</span>
          <span class="fw-bold text-dark">${data.first_name} ${data.last_name}</span>
        </div>
        <div class="text-muted small d-flex flex-wrap gap-3">
          <span><i class="fa-solid fa-building me-1 opacity-50"></i> ${data.company}</span>
          <span><i class="fa-solid fa-envelope me-1 opacity-50"></i> ${data.email}</span>
          <span><i class="fa-solid fa-location-dot me-1 opacity-50"></i> ${data.city}, ${data.country}</span>
        </div>
      `;
      return element;
    };

    api.on({
      event: AcEnumRepeaterEvent.RowSelectionChange,
      callback: (args: any) => {
        const el = document.getElementById('repeater-selected-summary');
        if (el) {
          el.textContent = `Selected: ${args.selectedRowIds?.length || 0} rows`;
        }
      }
    });

    api.on({
      event: AcEnumRepeaterEvent.SelectionStart,
      callback: () => {
        const el = document.getElementById('repeater-flow-status');
        if (el) {
          el.textContent = 'Status: Selecting';
          el.className = 'badge bg-warning text-dark ms-2';
        }
      }
    });

    api.on({
      event: AcEnumRepeaterEvent.SelectionComplete,
      callback: (args: any) => {
        const el = document.getElementById('repeater-flow-status');
        if (el) {
          el.textContent = `Status: Complete (${args.selectedRowIds?.length || 0} items)`;
          el.className = 'badge bg-success text-white ms-2';
        }
      }
    });

    api.data = customersData.slice(0, 50);
  }

  setInteractive() {
    this.isInteractive = true;
    this.repeater.repeaterApi.selectionWorkflowMode = 'interactive';
    this.repeater.repeaterApi.refreshSelectionUI();
  }

  setAlwaysVisible() {
    this.isInteractive = false;
    this.repeater.repeaterApi.selectionWorkflowMode = 'alwaysVisible';
    this.repeater.repeaterApi.refreshSelectionUI();
  }

  setMulti() {
    this.isMulti = true;
    this.repeater.repeaterApi.selectionMode = 'multiple';
    this.repeater.repeaterApi.allowMultipleSelection = true;
    this.repeater.repeaterApi.clearSelection();
  }

  setSingle() {
    this.isMulti = false;
    this.repeater.repeaterApi.selectionMode = 'single';
    this.repeater.repeaterApi.allowMultipleSelection = false;
    this.repeater.repeaterApi.clearSelection();
  }

  selectAll() {
    this.repeater.repeaterApi.selectAll();
  }

  clearSelection() {
    this.repeater.repeaterApi.clearSelection();
  }
}
