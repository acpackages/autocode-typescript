/* eslint-disable @typescript-eslint/no-inferrable-types */

import { AcElementBase } from "../../../core/ac-element-base";
import { acAddClassToElement, acRegisterCustomElement } from "../../../utils/ac-element-functions";
import { AC_DATAGRID_CLASS_NAME, AC_DATAGRID_ICON_CLASS, AC_DATAGRID_TAG } from "../consts/_consts.export";
import { AcDatagridApi } from "../core/ac-datagrid-api";
import { IAcDatagridRow } from "../interfaces/ac-datagrid-row.interface";

export class AcDatagridInternalCellElement extends AcElementBase {
  datagridApi?: AcDatagridApi;
  datagridRow?: IAcDatagridRow;
  private checkboxElement?: HTMLInputElement;

  override init() {
    super.init();
    acAddClassToElement({ class_: AC_DATAGRID_CLASS_NAME.acDatagridInternalCell, element: this });
  }

  setRow({ datagridApi, datagridRow, index }: { datagridApi: AcDatagridApi, datagridRow: IAcDatagridRow, index?: number }) {
    this.datagridApi = datagridApi;
    this.datagridRow = datagridRow;
    this.applyStyles();
    this.render();
  }

  applyStyles() {
    if (!this.datagridApi) return;
    const width = this.datagridApi.getInternalColumnWidth();
    if (width <= 0) {
      this.style.display = 'none';
      this.style.width = '0px';
      this.style.minWidth = '0px';
      this.style.maxWidth = '0px';
      return;
    }
    this.style.display = '';
    this.style.width = `${width}px`;
    this.style.minWidth = `${width}px`;
    this.style.maxWidth = `${width}px`;
  }

  refresh() {
    if (!this.datagridApi || !this.datagridRow) return;
    this.applyStyles();
    if (this.checkboxElement) {
      this.checkboxElement.checked = this.datagridApi.isRowSelected(this.datagridRow.rowId);
    }
    const numEl = this.querySelector(`.${AC_DATAGRID_CLASS_NAME.acDatagridRowNumber}`);
    if (numEl) {
      numEl.textContent = `${this.datagridRow.index + 1}`;
    }
    const chevron = this.querySelector(`.${AC_DATAGRID_CLASS_NAME.acDatagridRowExpandIcon}`);
    if (chevron) {
      if (this.datagridApi.loadingRowIds.has(this.datagridRow.rowId)) {
        chevron.textContent = '⏳';
      } else {
        chevron.textContent = this.datagridRow.isExpanded ? '▼' : '▶';
      }
    }
    const detailIcon = this.querySelector(`.${AC_DATAGRID_CLASS_NAME.acDatagridDetailExpandIcon}`);
    if (detailIcon) {
      detailIcon.textContent = this.datagridRow.isDetailExpanded ? '−' : '+';
    }
  }

  render() {
    if (!this.datagridApi || !this.datagridRow) return;
    const width = this.datagridApi.getInternalColumnWidth();
    if (width <= 0) {
      this.innerHTML = '';
      return;
    }

    this.innerHTML = `<div class="${AC_DATAGRID_CLASS_NAME.acDatagridInternalCellContainer}"></div>`;
    const container = this.querySelector(`.${AC_DATAGRID_CLASS_NAME.acDatagridInternalCellContainer}`) as HTMLElement;
    if (!container) return;

    // 1. Drag Handle
    if (this.datagridApi.allowRowDragging && !this.datagridRow.isGroupHeader) {
      const handle = document.createElement('span');
      handle.className = AC_DATAGRID_CLASS_NAME.acDatagridRowDragHandle;
      handle.setAttribute('data-row-id', this.datagridRow.rowId);
      handle.title = 'Drag to reorder';
      handle.textContent = '⋮⋮';

      handle.addEventListener('pointerdown', (e: PointerEvent) => {
        if (e.button !== 0 || !this.datagridRow) return;
        e.stopPropagation();
        e.preventDefault();
        try {
          handle.setPointerCapture(e.pointerId);
        } catch (_) {}
        const startY = e.clientY;
        const sourceRow = this.datagridRow;
        let hasMoved = false;
        let targetDropIdx: number | undefined;

        const sourceRowEl = this.closest('ac-datagrid-row') as any;
        const bodyEl = this.closest('ac-datagrid-body') as any;

        const onPointerMove = (moveEvt: PointerEvent) => {
          if (!hasMoved && Math.abs(moveEvt.clientY - startY) > 5) {
            hasMoved = true;
            document.body.classList.add('ac-datagrid-dragging-active');
            window.getSelection()?.removeAllRanges();
            document.body.style.cursor = 'grabbing';
            if (sourceRowEl) {
              sourceRowEl.style.opacity = '0.5';
            }
          }

          if (hasMoved && bodyEl) {
            let targetRowEl = document.elementFromPoint(moveEvt.clientX, moveEvt.clientY)?.closest(`.${AC_DATAGRID_CLASS_NAME.acDatagridRow}`) as any;
            if (!targetRowEl && bodyEl.currentRows?.length) {
              const bodyRect = bodyEl.getBoundingClientRect();
              if (moveEvt.clientY >= bodyRect.top && moveEvt.clientY <= bodyRect.bottom) {
                targetRowEl = bodyEl.currentRows.find((r: any) => {
                  const b = r.getBoundingClientRect();
                  return moveEvt.clientY >= b.top && moveEvt.clientY <= b.bottom;
                });
              }
            }

            if (targetRowEl && targetRowEl.datagridRow) {
              const rect = targetRowEl.getBoundingClientRect();
              const bodyRect = bodyEl.getBoundingClientRect();
              const midY = rect.top + rect.height / 2;
              const isAboveMid = moveEvt.clientY < midY;
              const indicatorTop = (isAboveMid ? rect.top : rect.bottom) - bodyRect.top + bodyEl.scrollTop;
              bodyEl.showRowDropIndicator?.(indicatorTop);

              const trgIdx = targetRowEl.datagridRow.index;
              const fromIndex = sourceRow.index;
              const insertionPoint = isAboveMid ? trgIdx : trgIdx + 1;
              targetDropIdx = insertionPoint > fromIndex ? insertionPoint - 1 : insertionPoint;
            }
          }
        };

        const onPointerUp = (upEvt: PointerEvent) => {
          try {
            handle.releasePointerCapture(upEvt.pointerId);
          } catch (_) {}
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          document.body.classList.remove('ac-datagrid-dragging-active');
          document.body.style.cursor = '';
          if (sourceRowEl) {
            sourceRowEl.style.opacity = '';
          }
          bodyEl?.hideRowDropIndicator?.();

          if (hasMoved && targetDropIdx !== undefined && targetDropIdx !== sourceRow.index) {
            this.datagridApi?.moveRow({ fromIndex: sourceRow.index, toIndex: targetDropIdx });
          }
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
      });

      container.appendChild(handle);
    }

    // 2. Selection Checkbox / Radio
    const canShowCheckbox = !!(this.datagridApi.allowSelection &&
      (this.datagridApi.selectionWorkflowMode === 'alwaysVisible' || this.datagridApi.isSelecting));

    if (canShowCheckbox) {
      const isSingle = this.datagridApi.selectionMode === 'single' || !this.datagridApi.allowMultipleSelection;
      const chk = document.createElement('input');
      chk.type = isSingle ? 'radio' : 'checkbox';
      if (isSingle) {
        chk.name = `ac-grid-sel-${(this.datagridApi.datagrid as any)?.id || 'default'}`;
      }
      chk.className = AC_DATAGRID_CLASS_NAME.acDatagridRowCheckbox;
      chk.checked = this.datagridApi.isRowSelected(this.datagridRow.rowId);

      chk.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.datagridRow) {
          this.datagridApi?.selectRow({
            rowId: this.datagridRow.rowId,
            isSelected: isSingle ? true : chk.checked,
            event: e as MouseEvent
          });
        }
      });

      container.appendChild(chk);
      this.checkboxElement = chk;
    } else {
      this.checkboxElement = undefined;
    }

    // 3. Tree / Group chevron — skip if a body column is designated as the parent/tree column
    const isGroup = this.datagridRow.isGroupHeader;
    const hasChildren = this.datagridRow.hasChildren || isGroup;
    const treeHandledByColumn = this.datagridApi.hasTreeOrGroup && (() => {
      const treeConfig = (this.datagridApi as any).treeConfig;
      const treeExt = (this.datagridApi as any).treeTableExtension;
      const cols = this.datagridApi.datagridColumns.filter(c => c.visible);
      if (!cols.length) return false;
      // Check if any visible column declares itself as the tree column
      const explicitTreeCol = cols.find(c =>
        (c.columnDefinition as any).isTreeColumn === true ||
        (c.columnDefinition as any).showTreeToggle === true
      );
      if (explicitTreeCol) return true;
      if (treeConfig?.treeColumn) return true;
      if (treeExt?.treeDataDisplayKey) return true;
      // If no explicit designation, tree is handled by first visible column (the default fallback)
      // in that case, keep chevron here only when there is NO visible column (shouldn't happen)
      return cols.length > 0;
    })();

    if (this.datagridApi.hasTreeOrGroup && !treeHandledByColumn) {
      if (hasChildren) {
        const chevron = document.createElement('i');


        if (this.datagridApi.loadingRowIds.has(this.datagridRow.rowId)) {
          chevron.textContent = '⏳';
        } else {
          chevron.setAttribute('class',this.datagridRow.isExpanded ? AC_DATAGRID_ICON_CLASS.treeExpanded : AC_DATAGRID_ICON_CLASS.treeCollapsed);
        }
        chevron.classList.add(AC_DATAGRID_CLASS_NAME.acDatagridRowExpandIcon);

        chevron.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.datagridRow) {
            this.datagridApi?.toggleRow({ rowId: this.datagridRow.rowId });
          }
        });
        container.appendChild(chevron);
      } else {
        const spacer = document.createElement('span');
        spacer.className = 'ac-datagrid-internal-spacer';
        container.appendChild(spacer);
      }
    }

    // 4. Master/Detail expand icon
    if (this.datagridApi.hasMasterDetail) {
      if (this.datagridRow.isMasterDetail || this.datagridApi.masterDetailConfig) {
        const detailIcon = document.createElement('span');
        detailIcon.className = AC_DATAGRID_CLASS_NAME.acDatagridDetailExpandIcon;
        detailIcon.textContent = this.datagridRow.isDetailExpanded ? '−' : '+';

        detailIcon.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.datagridRow) {
            this.datagridApi?.toggleDetailRow({ rowId: this.datagridRow.rowId });
          }
        });
        container.appendChild(detailIcon);
      } else {
        const spacer = document.createElement('span');
        spacer.className = 'ac-datagrid-internal-spacer';
        container.appendChild(spacer);
      }
    }

    // 5. Row Number
    if (this.datagridApi.showRowNumbers) {
      const numSpan = document.createElement('span');
      numSpan.className = AC_DATAGRID_CLASS_NAME.acDatagridRowNumber;
      numSpan.textContent = `${this.datagridRow.index + 1}`;
      container.appendChild(numSpan);
    }
  }
}

acRegisterCustomElement({ tag: AC_DATAGRID_TAG.datagridInternalCell, type: AcDatagridInternalCellElement });
