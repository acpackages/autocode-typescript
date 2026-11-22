import { AcElementBase } from "../../../core/_core.export";
import "../css/ac-repeater-header.css";
import { acGetParentElementWithTag, acRegisterCustomElement } from "../../../utils/ac-element-functions";
import { AC_REPEATER_TAG } from "../consts/ac-repeater-tag.const";
import { AcRepeaterApi } from "../core/ac-repeater-api";
import { AcRepeaterElement } from "./ac-repeater.element";
import { ACI_SVG_SOLID } from "@autocode-ts/ac-icons";
import { AC_DATA_FILTER_TAG } from "../../ac-data-filter/_ac-data-filter.export";
import { AC_DATA_SORT_TAG } from "../../ac-data-sort/_ac-data-sort.export";
import { acRepeaterElementHtml } from "../_ac-repeater.export";

export class AcRepeaterHeaderElement extends AcElementBase {
  private repeaterApi: AcRepeaterApi;
  private resizeObserver?: ResizeObserver;

  private autoBindRepeater() {
    if (this.isConnected) {
      const repeater: AcRepeaterElement = acGetParentElementWithTag({ element: this, tag: AC_REPEATER_TAG.repeater }) as any;
      if (repeater) {
        this.repeaterApi = repeater.repeaterApi;
        this.render();
        this.syncFilterAndSort();
        this.repeaterApi.events.subscribe({
          event: 'FIELDS_CHANGE',
          callback: () => this.syncFilterAndSort(),
        });
        this.setupResizeObserver();
      }
    } else {
      this.delayedCallback.add({
        callback: () => {
          this.autoBindRepeater();
        },
        duration: 50,
        key: 'autoInit',
      });
    }
  }

  override init(): void {
    super.init();
    this.autoBindRepeater();
  }

  private setupResizeObserver() {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        const headerEl = this.querySelector('.ac-repeater-header') as HTMLElement;
        if (headerEl) {
          headerEl.classList.toggle('compact', width < 500);
          headerEl.classList.toggle('narrow', width < 350);
        }
      }
    });
    this.resizeObserver.observe(this);
  }

  override destroy(): void {
    this.resizeObserver?.disconnect();
    super.destroy();
  }

  public refreshSelection() {
    const chk = this.querySelector('.ac-repeater-select-all-checkbox') as HTMLInputElement;
    if (chk && this.repeaterApi) {
      const displayed = this.repeaterApi.displayedRepeaterRows || [];
      if (displayed.length === 0) {
        chk.checked = false;
        chk.indeterminate = false;
        return;
      }
      let selectedCount = 0;
      for (const r of displayed) {
        if (this.repeaterApi.isRowSelected(r.rowId)) {
          selectedCount++;
        }
      }
      if (selectedCount === 0) {
        chk.checked = false;
        chk.indeterminate = false;
      } else if (selectedCount === displayed.length) {
        chk.checked = true;
        chk.indeterminate = false;
      } else {
        chk.checked = false;
        chk.indeterminate = true;
      }
    }
  }

  public render() {
    const isInteractive = this.repeaterApi?.selectionWorkflowMode !== 'alwaysVisible';
    const showSelectAll = !!(this.repeaterApi?.allowSelection &&
      this.repeaterApi?.allowMultipleSelection &&
      this.repeaterApi?.selectionMode !== 'single' &&
      this.repeaterApi?.showSelectAllInHeader !== false);

    let selectionHtml = '';
    if (this.repeaterApi?.allowSelection) {
      if (isInteractive && !this.repeaterApi.isSelecting) {
        selectionHtml = `
          <div class="ac-repeater-selection-trigger-container">
            <button type="button" class="ac-repeater-btn-start-selection" title="Start Selection" aria-label="Start Selection">
              ${acRepeaterElementHtml.startSelectionIcon}
            </button>
          </div>
        `;
      } else {
        selectionHtml = `
          <div class="ac-repeater-select-all-container">
            <div class="ac-repeater-selection-group">
              ${isInteractive ? `
                <button type="button" class="ac-repeater-btn-done-selection" title="Complete Selection" aria-label="Complete Selection">
                  ${acRepeaterElementHtml.doneSelectionIcon}
                </button>
              ` : ''}
              ${showSelectAll ? `<input type="checkbox" class="ac-repeater-select-all-checkbox" title="Select All">` : ''}
            </div>
          </div>
        `;
      }
    }

    this.innerHTML = `
      <div class="ac-repeater-header">
        ${selectionHtml}
        <div class="ac-repeater-search-container">
          ${acRepeaterElementHtml.searchIcon}
          <input type="text" class="ac-repeater-search-input" placeholder="Search...">
          <button class="ac-repeater-clear-search-btn d-none" type="button">&times;</button>
        </div>
        <${AC_DATA_FILTER_TAG.dataFilter}></${AC_DATA_FILTER_TAG.dataFilter}>
        <${AC_DATA_SORT_TAG.dataSort}></${AC_DATA_SORT_TAG.dataSort}>
      </div>
    `;

    this.registerHeaderListeners();
    this.syncFilterAndSort();
    this.refreshSelection();
  }

  private syncFilterAndSort() {
    if (!this.repeaterApi) return;
    const filterEl = this.querySelector(AC_DATA_FILTER_TAG.dataFilter) as any;
    if (filterEl) {
      filterEl.dataManager = this.repeaterApi.dataManager;
      filterEl.fields = this.repeaterApi.fields ?? [];
    }
    const sortEl = this.querySelector(AC_DATA_SORT_TAG.dataSort) as any;
    if (sortEl) {
      sortEl.dataManager = this.repeaterApi.dataManager;
      sortEl.fields = this.repeaterApi.fields ?? [];
    }
  }

  private registerHeaderListeners() {
    const startBtn = this.querySelector('.ac-repeater-btn-start-selection') as HTMLButtonElement;
    startBtn?.addEventListener('click', (e: Event) => {
      e.stopPropagation();
      this.repeaterApi?.startSelection();
    });

    const doneBtn = this.querySelector('.ac-repeater-btn-done-selection') as HTMLButtonElement;
    doneBtn?.addEventListener('click', (e: Event) => {
      e.stopPropagation();
      this.repeaterApi?.completeSelection();
    });

    const selectAllCheckbox = this.querySelector('.ac-repeater-select-all-checkbox') as HTMLInputElement;
    selectAllCheckbox?.addEventListener('change', (e: Event) => {
      e.stopPropagation();
      this.repeaterApi?.toggleSelectAll();
    });

    const searchInput = this.querySelector('.ac-repeater-search-input') as HTMLInputElement;
    const clearSearchBtn = this.querySelector('.ac-repeater-clear-search-btn') as HTMLElement;

    searchInput?.addEventListener('input', () => {
      this.delayedCallback.add({
        callback: () => {
          this.repeaterApi.dataManager.searchQuery = searchInput.value;
          this.repeaterApi.dataManager.refreshRows();
        },
        duration: 300,
        key: 'queryRepeaterRows',
      });
      clearSearchBtn.classList.toggle('d-none', !searchInput.value);
    });

    clearSearchBtn?.addEventListener('click', () => {
      searchInput.value = '';
      this.repeaterApi.dataManager.searchQuery = '';
      this.repeaterApi.dataManager.refreshRows();
      clearSearchBtn.classList.add('d-none');
      searchInput.focus();
    });
  }
}

acRegisterCustomElement({ tag: AC_REPEATER_TAG.repeaterHeader, type: AcRepeaterHeaderElement });
