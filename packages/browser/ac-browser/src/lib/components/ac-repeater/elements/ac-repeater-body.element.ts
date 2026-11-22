/* eslint-disable @typescript-eslint/no-non-null-assertion */

import { AcScrollable } from '../../ac-scrollable/_ac-scrollable.export';
import {
  acAddClassToElement,
  acClearElement,
  acGetParentElementWithTag,
  acRegisterCustomElement,
} from '../../../utils/ac-element-functions';
import { AcRepeaterCssClassName } from '../consts/ac-repeater-css-class-name.const';
import { AcRepeaterApi } from '../core/ac-repeater-api';
import { AcEnumRepeaterHook } from '../enums/ac-enum-repeater-hooks.enum';
import { IAcRepeaterDisplayedRowsChangeEvent } from '../interfaces/event-args/ac-repeater-displayed-rows-change-event.interface';
import { IAcRepeaterBodyHookArgs } from '../interfaces/hook-args/ac-repeater-body-hook-args.interface';
import { AcRepeaterRowElement } from './ac-repeater-row.element';
import { AcElementBase } from '../../../core/_core.export';
import { AcRepeaterElement } from './ac-repeater.element';
import { AC_REPEATER_TAG } from '../consts/ac-repeater-tag.const';

export class AcRepeaterBodyElement extends AcElementBase {
  private repeater: AcRepeaterElement;
  private repeaterApi: AcRepeaterApi;
  public currentRows: AcRepeaterRowElement[] = [];
  // PERF FIX (3.1): Key-based row reconciliation — avoids full DOM teardown on every render
  private _renderedRowMap: Map<string, AcRepeaterRowElement> = new Map();

  private autoBindRepeater() {
    if (this.isConnected) {
      const repeater = acGetParentElementWithTag({
        element: this,
        tag: AC_REPEATER_TAG.repeater,
      });
      if (repeater) {
        this.repeater = repeater as any;
        this.repeaterApi = this.repeater.repeaterApi;
        this.repeaterApi.hooks.subscribe({
          hook: AcEnumRepeaterHook.DisplayedRowsChange,
          callback: (event: IAcRepeaterDisplayedRowsChangeEvent) => {
            this.setDisplayedRows();
          },
        });
        this.repeaterApi.hooks.subscribe({
          hook: AcEnumRepeaterHook.RowAdd,
          callback: () => {
            this.setDisplayedRows();
          },
        });
        this.repeaterApi.hooks.subscribe({
          hook: AcEnumRepeaterHook.RowDelete,
          callback: () => {
            this.setDisplayedRows();
          },
        });
        // PERF FIX (2.1): Single delegated RowUpdate subscription instead of N per-row subscriptions.
        // This eliminates the accumulation of dangling subscriptions when rows are destroyed and recreated.
        this.repeaterApi.hooks.subscribe({
          hook: AcEnumRepeaterHook.RowUpdate,
          callback: (args: any) => {
            const rowId = args?.repeaterRow?.rowId;
            if (rowId) {
              const rowEl = this._renderedRowMap.get(rowId);
              rowEl?.refresh();
            }
          },
        });
        const hookArgs: IAcRepeaterBodyHookArgs = {
          repeaterApi: this.repeaterApi,
          datagridBody: this,
        };
        this.repeaterApi.hooks.execute({
          hook: AcEnumRepeaterHook.BodyCreate,
          args: hookArgs,
        });
        // If data already arrived before body subscribed (race: second panel/late mount), render immediately
        if (this.repeaterApi.displayedRepeaterRows.length > 0) {
          this.setDisplayedRows();
        }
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

  private clearBody() {
    for (const row of this.currentRows) {
      row.remove();
      row.destroy();
    }
    this._renderedRowMap.clear();
    acClearElement({ element: this });
    this.currentRows = [];
  }

  override destroy(): void {
    this.clearBody();
    super.destroy();
  }

  handleElementScroll(event: any) {
    // event.preventDefault();
    // // if (event.target && this.repeaterApi && this.repeaterApi.repeater && this.repeaterApi.repeater.repeaterHeader && this.repeaterApi.repeater.repeaterHeader.element) {
    // //   this.repeaterApi.repeater.repeaterHeader.element.scrollLeft = event.target.scrollLeft;
    // // }
  }

  override init() {
    super.init();
    acAddClassToElement({
      class_: AcRepeaterCssClassName.acRepeaterBody,
      element: this,
    });
    this.style.flex = '1';
    this.style.overflow = 'auto';
    // this.style.overflowX = 'hidden';
    // this.style.position = 'relative';

    this.autoBindRepeater();
    this.registerListeners();
  }

  registerListeners() {
    this.addEventListener('scroll', (e: any) => {
      this.handleElementScroll(e);
    });

    this.addEventListener('click', (e: MouseEvent) => {
      if (!this.repeaterApi) return;
      const target = e.target as HTMLElement;

      // Row click for selection if selectOnRowClick enabled
      const canSelectOnRowClick = this.repeaterApi.selectOnRowClick && this.repeaterApi.allowSelection &&
        (this.repeaterApi.selectionWorkflowMode === 'alwaysVisible' || this.repeaterApi.isSelecting);
      if (canSelectOnRowClick) {
        const rowEl = target?.closest(`.${AcRepeaterCssClassName.IAcRepeaterRow}`) as AcRepeaterRowElement;
        if (rowEl?.repeaterRow && !target?.closest('input') && !target?.closest('button') && !target?.closest('a') && !target?.closest('select') && !target?.closest('textarea')) {
          this.repeaterApi.selectRow({ rowId: rowEl.repeaterRow.rowId, event: e });
        }
      }
    });

    this.addEventListener('dblclick', (e: MouseEvent) => {
      if (!this.repeaterApi) return;
      const target = e.target as HTMLElement;
      const rowEl = target?.closest(`.${AcRepeaterCssClassName.IAcRepeaterRow}`) as AcRepeaterRowElement;
      if (rowEl?.repeaterRow && this.repeaterApi.allowEdit && this.repeaterApi.editMode !== 'none') {
        this.repeaterApi.startEditingRow({ repeaterRow: rowEl.repeaterRow });
      }
    });
  }

  setDisplayedRows() {
    // Key-based reconciliation: reuse existing row elements, re-append all in data order.
    const newRows = this.repeaterApi.displayedRepeaterRows;

    if (newRows.length === 0 && this.repeaterApi.repeaterRows.length > 0 && this.repeaterApi.usePagination && this.repeaterApi.pagination) {
      if (this.repeaterApi.pagination.activePage > 0) {
        this.repeaterApi.pagination.activePage = this.repeaterApi.pagination.activePage - 1;
        return;
      }
    }

    const newIds = new Set(newRows.map((r) => r.rowId));

    // Step 1: Remove rows no longer in the displayed set
    for (const [rowId, el] of this._renderedRowMap) {
       el.remove();
        el.destroy();
        this._renderedRowMap.delete(rowId);
    }

    // Step 2: Re-append ALL rows in correct data order.
    // appendChild on an already-attached node moves it, fixing order for existing rows too.
    const newCurrentRows: AcRepeaterRowElement[] = [];
    for (const row of newRows) {
      // let el = this._renderedRowMap.get(row.rowId);
      // if (!el) {

      // }
      const el = new AcRepeaterRowElement();
        this._renderedRowMap.set(row.rowId, el);
      el.setRow({ repeaterApi: this.repeaterApi, repeaterRow: row });
      newCurrentRows.push(el);
      this.appendChild(el);
    }
    this.currentRows = newCurrentRows;
  }

}

acRegisterCustomElement({
  tag: AC_REPEATER_TAG.repeaterBody,
  type: AcRepeaterBodyElement,
});
