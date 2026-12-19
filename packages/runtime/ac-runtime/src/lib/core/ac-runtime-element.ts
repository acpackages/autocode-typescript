/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/no-inferrable-types */
import { AcElementRenderer } from './ac-element-renderer';
import { AcReactivity } from '@autocode-ts/ac-reactivity';
export class AcRuntimeElement extends HTMLElement {
  /** The inner component class instance created by the generated subclass. */
  acRuntimeInstance: any;
  arrayPropertyChangeListeners: Record<string, Record<string, (args: any) => void>> = {};
  changeSubscribers: any[] = [];
  instanceInputs: any[] = [];
  instanceOutputs: any[] = [];
  instanceViewChildren: any = {};
  propertyToListenForChanges: string[] = [];
  templateOutlets: any = {};
  templates: Record<string, { targetId: any; bindingId: string, html: string, ownerInstance: any }> = {};

  pathSubscriptions: Record<string, Set<() => void>> = {};
  private pendingUpdates = new Set<() => void>();
  private isBatchScheduled = false;
  private outputSubscriptions: any[] = [];

  viewChildren: any = {};
  protected elementRenderer!: AcElementRenderer;
  private isInitialized: boolean = false;
  changeMethodCallbacks: Record<string, any[]> = {};
  elementId: string = '';

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (this.acRuntimeInstance && this.instanceInputs) {
      const matchingInput = this.instanceInputs.find(
        (inputName) => inputName.toLowerCase() === name.toLowerCase()
      );
      if (matchingInput) {
        this.acRuntimeInstance[matchingInput] = newValue;
      }
    }
  }

  connectedCallback(): void {
    if (!this.isInitialized) {
      this.elementId = this.getAttribute('ac-ref') || this.id || this.tagName;
      this.isInitialized = true;
      this.init();
    }
  }

  disconnectedCallback(): void {
    if (!this.isDestroyed) {
      this.destroy();
    }
  }

  private isDestroyed = false;

  destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    if (this.acRuntimeInstance && (this.acRuntimeInstance as any).acOnDestroy) {
      try {
        (this.acRuntimeInstance as any).acOnDestroy();
      } catch (err) {
        console.error('Error in acOnDestroy:', err);
      }
      (this.acRuntimeInstance as any).acOnDestroy = undefined;
    }

    const nestedElements = this.querySelectorAll?.('*');
    if (nestedElements) {
      nestedElements.forEach((el: any) => {
        if (el !== this && typeof el.destroy === 'function' && !el.isDestroyed) {
          try {
            el.destroy();
          } catch (err) {
            console.error('Error destroying nested element:', err);
          }
        }
      });
    }

    if (this.elementRenderer) {
      try {
        this.elementRenderer.destroy();
      } catch (err) {
        console.error('Error destroying elementRenderer:', err);
      }
      (this.elementRenderer as any) = null;
    }

    for (const sub of this.outputSubscriptions) {
      try {
        if (typeof sub === 'function') {
          sub();
        } else if (typeof sub?.unsubscribe === 'function') {
          sub.unsubscribe();
        }
      } catch {}
    }
    this.outputSubscriptions = [];

    this.pathSubscriptions = {};
    this.pendingUpdates.clear();
    this.arrayPropertyChangeListeners = {};
    this.changeSubscribers = [];
    this.changeMethodCallbacks = {};
    this.templates = {};
    this.templateOutlets = {};
    this.viewChildren = {};
    this.instanceViewChildren = {};

    if (this.acRuntimeInstance) {
      if (this.acRuntimeInstance.element === this) {
        this.acRuntimeInstance.element = null;
      }
      this.acRuntimeInstance = null;
    }

    if (this.parentNode) {
      this.remove();
    }
  }

  private static hexIdCounter = 0;

  generateHexId(): string {
    const id = (++AcRuntimeElement.hexIdCounter) & 0xffffffff;
    return id.toString(16).padStart(8, '0');
  }

  init() {
    this.setInputValuesFromAttributes();
    for (const key of this.instanceInputs) {
      if ((this as any)[key] != undefined) {
        this.acRuntimeInstance[key] = (this as any)[key];
      }
    }
    for (const eventName of this.instanceOutputs as string[]) {
      const output = (this.acRuntimeInstance as any)?.[eventName];
      if (output && typeof output.subscribe === 'function') {
        const sub = output.subscribe((args: any) => {
          const event = new AcRuntimeElementEvent(eventName.toLowerCase(), args, { bubbles: false, cancelable: true, composed: true }) as any;
          this.dispatchEvent(event);
        });
        if (sub) {
          this.outputSubscriptions.push(sub);
        }
      }
    }
    this.setAttribute('ac-runtime-element', '');
    this.render().then(() => {
      if (this.acRuntimeInstance && (this.acRuntimeInstance as any).acOnInit) {
        (this.acRuntimeInstance as any).acOnInit();
      }
    });
  }

  protected async render(): Promise<void> {
    if (this.elementRenderer) {
      await this.elementRenderer.render();
    }
  }

  protected async handleArrayPropertyChange({
    key,
    type,
    rootKey,
    target,
    path,
    oldValue,
    newValue,
    index,
    fullPath
  }: {
    key: string;
    rootKey?: string;
    target?: any,
    path: string,
    type: string,
    oldValue: any;
    newValue: any;
    index?: number;
    fullPath?: string;
  }): Promise<void> {
    if (this.elementRenderer) {
      const property = path;
      if (this.arrayPropertyChangeListeners[property]) {
        for (const callKey of Object.keys(this.arrayPropertyChangeListeners[property])) {
          this.arrayPropertyChangeListeners[property][callKey]({ key, oldValue, newValue, type, target, path, index, fullPath });
        }
      }

      this.notifyPathSubscriptions(property);
      if (fullPath && fullPath !== property) {
        this.notifyPathSubscriptions(fullPath);
      }
    }
  }

  private notifyPathSubscriptions(property: string): void {
    if (!this.pathSubscriptions || !property) return;

    let currentPrefix = '';
    const segments = property.split('.');
    for (const seg of segments) {
      currentPrefix = currentPrefix ? `${currentPrefix}.${seg}` : seg;
      const cbs = this.pathSubscriptions[currentPrefix];
      if (cbs) {
        for (const cb of cbs) {
          this.scheduleUpdate(cb);
        }
      }
    }

    const prefix = property + '.';
    for (const subPath of Object.keys(this.pathSubscriptions)) {
      if (subPath.startsWith(prefix)) {
        const cbs = this.pathSubscriptions[subPath];
        if (cbs) {
          for (const cb of cbs) {
            this.scheduleUpdate(cb);
          }
        }
      }
    }
  }

  protected async handlePropertyChange({
    key,
    type,
    rootKey,
    target,
    path,
    oldValue,
    newValue,
  }: {
    key: string;
    rootKey?: string;
    target?: any,
    path: string,
    type: string,
    oldValue: any;
    newValue: any;
  }): Promise<void> {
    if (this.elementRenderer) {
      const property = path;

      this.notifyPathSubscriptions(property);

      if (this.acRuntimeInstance.acOnChange) {
        this.acRuntimeInstance.acOnChange({ key:rootKey, property, oldValue, newValue });
      }
      if (this.isInitialized && this.changeMethodCallbacks[property]) {
        for (const callback of this.changeMethodCallbacks[property]) {
          callback({ key:rootKey, property, oldValue, newValue });
        }
      }
    }
  }

  makeReactive(instance: any) {
    const object = this;
    const properties = this.propertyToListenForChanges;
    const result = AcReactivity.makeReactive({
      instance,
      properties,
      onChange: (change) => {
        const { property, rootProperty, oldValue, newValue, type, operation, target, context } = change;
        if (context === "array") {
          const segments = property.split('.');
          const isArrayLength = segments[segments.length - 1] === "length" || operation === "length";
          if (isArrayLength) {
            object.handlePropertyChange({
              key: "length",
              path: property,
              type: "set",
              oldValue,
              newValue
            });
          } else if (operation === "set") {
            const indexSeg = segments[segments.length - 1];
            const index = Number(indexSeg);
            const arrayPath = segments.slice(0, -1).join('.');

            object.handleArrayPropertyChange({
              type: oldValue === undefined ? "arrayInsert" : "arrayUpdate",
              key: indexSeg,
              path: arrayPath,
              oldValue: { index, items: [oldValue] },
              newValue: { index, items: [newValue] }
            });
          } else if (operation === "delete") {
            const indexSeg = segments[segments.length - 1];
            const index = Number(indexSeg);
            const arrayPath = segments.slice(0, -1).join('.');

            object.handleArrayPropertyChange({
              type: "arrayDelete",
              key: indexSeg,
              path: arrayPath,
              oldValue: { index, items: [oldValue] },
              newValue: undefined
            });
          } else {
            let arrayType = "arrayUpdate";
            let mappedOldValue = oldValue;
            let mappedNewValue = newValue;

            if (operation === "push" || operation === "unshift") {
              arrayType = "arrayInsert";
              const items = operation === "push"
                ? (newValue as any[]).slice((oldValue as any[]).length)
                : (newValue as any[]).slice(0, (newValue as any[]).length - (oldValue as any[]).length);
              const index = operation === "push" ? (oldValue as any[]).length : 0;
              mappedNewValue = { index, items };
            } else if (operation === "pop" || operation === "shift") {
              arrayType = "arrayDelete";
              const items = operation === "pop"
                ? [(oldValue as any[])[(oldValue as any[]).length - 1]]
                : [(oldValue as any[])[0]];
              const index = operation === "pop" ? (oldValue as any[]).length - 1 : 0;
              mappedOldValue = { index, items };
            } else if (operation === "splice") {
              arrayType = "arraySplice";
              const oldArr = oldValue as any[];
              const newArr = newValue as any[];
              let start = 0;
              while (start < oldArr.length && start < newArr.length && oldArr[start] === newArr[start]) {
                start++;
              }
              let oldEnd = oldArr.length - 1;
              let newEnd = newArr.length - 1;
              while (oldEnd >= start && newEnd >= start && oldArr[oldEnd] === newArr[newEnd]) {
                oldEnd--;
                newEnd--;
              }
              const removed = oldArr.slice(start, oldEnd + 1);
              const added = newArr.slice(start, newEnd + 1);
              mappedOldValue = { index: start, items: removed };
              mappedNewValue = { index: start, items: added };
            } else if (operation === "sort") {
              arrayType = "arraySort";
            } else if (operation === "reverse") {
              arrayType = "arrayReverse";
            } else if (operation === "fill") {
              arrayType = "arrayFill";
            } else if (operation === "copyWithin") {
              arrayType = "arrayCopyWithin";
            }

            object.handleArrayPropertyChange({
              type: arrayType,
              key: operation,
              path: property,
              oldValue: mappedOldValue,
              newValue: mappedNewValue
            });

            if (Array.isArray(oldValue) && Array.isArray(newValue) && oldValue.length !== newValue.length) {
              object.handlePropertyChange({
                key: "length",
                path: `${property}.length`,
                type: "set",
                oldValue: oldValue.length,
                newValue: newValue.length
              });
            }
          }
        } else {
          object.handlePropertyChange({
            key: property,
            rootKey: rootProperty,
            target,
            path: property,
            type: operation === "delete" ? "delete" : "set",
            oldValue,
            newValue
          });
        }
      }
    });
    return result;
  }

  notifyElementInit() {
    if (!this.hasAttribute('ac-el-has-inputs')) {
      if ((this.acRuntimeInstance as any).acOnInit) {
        (this.acRuntimeInstance as any).acOnInit();
      }
    }
  }

  registerChangeSubscriptionMethodCallback({ callback, keys }: { callback: any, keys: string[] }) {
    for (const key of keys) {
      if (this.changeMethodCallbacks[key] == undefined) {
        this.changeMethodCallbacks[key] = [];
      }
      this.changeMethodCallbacks[key].push(callback);
    }
  }

  private setInputValuesFromAttributes() {
    Array.from(this.attributes).forEach((attr: Attr) => {
      const matchingInput = this.instanceInputs.find(
        (inputName) => inputName.toLowerCase() === attr.name.toLowerCase()
      );
      if (matchingInput) {
        this.acRuntimeInstance[matchingInput] = attr.value;
      }
    });
  }

  subscribePath(path: string, callback: () => void): () => void {
    if (!this.pathSubscriptions[path]) {
      this.pathSubscriptions[path] = new Set();
    }
    this.pathSubscriptions[path].add(callback);
    return () => {
      this.pendingUpdates.delete(callback);
      if (this.pathSubscriptions[path]) {
        this.pathSubscriptions[path].delete(callback);
        if (this.pathSubscriptions[path].size === 0) {
          delete this.pathSubscriptions[path];
        }
      }
    };
  }

  scheduleUpdate(callback: () => void) {
    if (this.isDestroyed) return;
    this.pendingUpdates.add(callback);
    if (!this.isBatchScheduled) {
      this.isBatchScheduled = true;
      queueMicrotask(() => {
        this.isBatchScheduled = false;
        if (this.isDestroyed) {
          this.pendingUpdates.clear();
          return;
        }
        const updates = this.pendingUpdates;
        this.pendingUpdates = new Set();
        for (const update of updates) {
          try {
            update();
          } catch (err) {
            console.error('Error during scheduled update:', err);
          }
        }
      });
    }
  }

  subscribeArrayPropertyChangeListeners({ bindingId, property, callback }: { bindingId: string, property: string, callback: (args: any) => void }): void {
    if (this.arrayPropertyChangeListeners[property] == undefined) {
      this.arrayPropertyChangeListeners[property] = {};
    }
    this.arrayPropertyChangeListeners[property][bindingId] = callback;
  }

  unsubscribeArrayPropertyChangeListeners({ property, bindingId }: { property: string, bindingId: string }): void {
    if (this.arrayPropertyChangeListeners[property] != undefined) {
      delete this.arrayPropertyChangeListeners[property][bindingId];
    }
  }
}

export class AcRuntimeElementEvent extends Event {
  // Allow any dynamic property to be read directly from the instance
  args: any;

  constructor(type: string, args: any, options?: EventInit) {
    super(type, options);
    this.args = args;
  }
}
