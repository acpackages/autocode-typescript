import { AcElementBase } from "../../../core/_core.export";
import { acRegisterCustomElement } from "../../../utils/ac-element-functions";
import { AC_REPEATER_TAG } from "../consts/ac-repeater-tag.const";
import { AcRepeaterApi } from "../core/ac-repeater-api";
import './ac-repeater-body.element';
import './ac-repeater-footer.element';
import './ac-repeater-header.element';
import './ac-repeater-row.element';

export class AcRepeaterElement extends AcElementBase{
  repeaterApi:AcRepeaterApi = new AcRepeaterApi({repeater:this});

  get rowRendererFunction(): any {
    return this.repeaterApi.rowRendererFunction;
  }
  set rowRendererFunction(value: any) {
    this.repeaterApi.rowRendererFunction = value;
  }

  get data(): any[] {
    return this.repeaterApi.data;
  }
  set data(value: any[]) {
    this.repeaterApi.data = value;
  }

  get fields(): any[] {
    return this.repeaterApi.fields;
  }
  set fields(value: any[]) {
    this.repeaterApi.fields = value;
  }

  get usePagination(): boolean {
    return this.repeaterApi.usePagination;
  }
  set usePagination(value: boolean) {
    this.repeaterApi.usePagination = value;
  }

  get showAddButton(): boolean {
    return this.repeaterApi.showAddButton;
  }
  set showAddButton(value: boolean) {
    this.repeaterApi.showAddButton = value;
  }

  constructor(){
    super();
  }

  override init(){
    super.init();
    this.innerHTML = `
      <${AC_REPEATER_TAG.repeaterHeader}></${AC_REPEATER_TAG.repeaterHeader}>
      <${AC_REPEATER_TAG.repeaterBody}></${AC_REPEATER_TAG.repeaterBody}>
      <${AC_REPEATER_TAG.repeaterFooter}></${AC_REPEATER_TAG.repeaterFooter}>
    `;
  }

  override destroy(){
    this.repeaterApi.destroy();
    super.destroy();
  }
}

acRegisterCustomElement({tag:AC_REPEATER_TAG.repeater,type:AcRepeaterElement});
