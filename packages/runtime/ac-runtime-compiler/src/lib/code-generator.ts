/* eslint-disable @typescript-eslint/no-inferrable-types */
/* eslint-disable no-useless-escape */
import type {
  TemplateCompileResult,
  ReactiveProperty,
  ViewChildEntry,
  Binding,
  PrefixFn,
  ConstructorParam,
} from './types.js';


function stripAcElementDecorator(source: string): string {
  const decoratorName = '@AcElement';
  const index = source.indexOf(decoratorName);
  if (index === -1) return source;

  // Find the opening parenthesis
  const openParenIndex = source.indexOf('(', index + decoratorName.length);
  if (openParenIndex === -1) return source;

  // Parse from openParenIndex to match the closing parenthesis
  let parenCount = 1;
  let inString: string | null = null;
  let isEscaped = false;
  let i = openParenIndex + 1;

  while (i < source.length && parenCount > 0) {
    const char = source[i];

    if (isEscaped) {
      isEscaped = false;
      i++;
      continue;
    }

    if (char === '\\') {
      isEscaped = true;
      i++;
      continue;
    }

    if (inString) {
      if (char === inString) {
        inString = null; // String closed
      }
      i++;
      continue;
    }

    // We are not in a string
    if (char === '"' || char === "'" || char === '`') {
      inString = char;
    } else if (char === '(') {
      parenCount++;
    } else if (char === ')') {
      parenCount--;
    }
    i++;
  }

  const before = source.slice(0, index);
  let after = source.slice(i);
  after = after.replace(/^\s*/, '');

  return before + after;
}

export function acGenerateViewChildObject(
  viewChildren: ViewChildEntry[],
  templateResult: TemplateCompileResult,
): string {
  const definedProps = new Set<string>();
  const assignments: string[] = [];
  const viewChildrenDetails: any = {};

  // ── Explicit @AcViewChild declarations ──
  for (const vc of viewChildren) {
    definedProps.add(vc.propName);
    // htmlparser2 lowercases attributes, so do case-insensitive lookup
    const cleanSelector = vc.selector.startsWith('#') ? vc.selector.slice(1) : vc.selector;
    const selectorLower = cleanSelector.toLowerCase();
    const internalId = templateResult.idMap[selectorLower] || templateResult.idMap[cleanSelector] || templateResult.idMap[vc.selector];
    if (internalId) {
      viewChildrenDetails[vc.propName] = internalId;
    } else {
      assignments.push(
        `console.warn('@AcViewChild: Could not find template ref #${cleanSelector}');`,
      );
    }
  }

  // ── Template-only references (elementRefs) ──
  for (const refName of Object.keys(templateResult.idMap)) {
    if (!definedProps.has(refName)) {
      viewChildrenDetails[refName] = templateResult.idMap[refName];
    }
  }

  return viewChildrenDetails;
}

export interface AcGenerateCustomElementOptions {
  className: string;
  baseClassName: string | null;
  selector: string;
  templateResult: TemplateCompileResult;
  templateHtml: string;
  styles: string[];
  reactiveProps: ReactiveProperty[];
  nonReactiveProps: ReactiveProperty[];
  inputs: string[];
  outputs: string[];
  viewChildren: ViewChildEntry[];
  membersCode: string[];
  topLevelVars: Set<string>;
  constructorParams: ConstructorParam[];
  prefixFn: PrefixFn;
  classSourceCode: string;
  formAssociated?: boolean;
}

function generateBlockRenderers(
  className: string,
  bindings: Binding[],
  html: string,
  blockId: string,
  type: string,
  localVars: Set<string>,
  topLevelVars: Set<string>,
  prefixFn: PrefixFn,
  templateResult: TemplateCompileResult
): string {
  let childClasses = '';
  let rootViewChildCode = '';
  let propertiesCode = '';
  let cachingCode = '';
  let viewChildCode = '';
  const elementTargetIds: string[] = [];

  for (const binding of bindings) {
    if (binding.type === 'for') {
      const childLocalVars = new Set(localVars);
      if (binding.itemVar) childLocalVars.add(binding.itemVar);
      if (binding.indexVar) childLocalVars.add(binding.indexVar);

      childClasses += generateBlockRenderers(
        className,
        binding.childBindings || [],
        binding.template || '',
        binding.bindingId,
        'ForItem',
        childLocalVars,
        topLevelVars,
        prefixFn,
        templateResult
      );


    } else if (binding.type === 'if') {
      childClasses += generateBlockRenderers(
        className,
        binding.childBindings || [],
        binding.template || '',
        binding.bindingId,
        'If',
        localVars,
        topLevelVars,
        prefixFn,
        templateResult
      );
    } else if (binding.type === 'template') {
      // Generate a renderer sub-class for the template's inner content
      childClasses += generateBlockRenderers(
        className,
        binding.childBindings || [],
        binding.template || '',
        binding.bindingId,
        'Template',
        localVars,
        topLevelVars,
        prefixFn,
        templateResult
      );
    }
    else if (binding.type === 'viewChildren') {
      // Generate a renderer sub-class for the template's inner content
      rootViewChildCode += `if(this.rootElement && (this.rootElement as any).acRuntimeInstance && (this.${getElementPropertyName({ targetId: binding.targetId })} as any).acRuntimeInstance){
              (this.rootElement as any).acRuntimeInstance['${binding.expression}'] = (this.${getElementPropertyName({ targetId: binding.targetId })} as any).acRuntimeInstance;
              this.rootElement.viewChildren['${binding.expression}'] = (this.${getElementPropertyName({ targetId: binding.targetId })} as any).acRuntimeInstance;
            }
            else if(this.rootElement && (this.rootElement as any).acRuntimeInstance){
              (this.rootElement as any).acRuntimeInstance['${binding.expression}'] = this.${getElementPropertyName({ targetId: binding.targetId })};
              this.rootElement.viewChildren['${binding.expression}'] = (this.${getElementPropertyName({ targetId: binding.targetId })} as any);
            }`;
    }
    if (!['for', 'if'].includes(binding.type)) {
      if (!elementTargetIds.includes(binding.targetId)) {
        propertiesCode += ` private ${getElementPropertyName({ targetId: binding.targetId })}?: HTMLElement;\n`;
        cachingCode += `this.${getElementPropertyName({ targetId: binding.targetId })} = fragment.querySelector('[ac-ref="${binding.targetId}"]') as HTMLElement;\n`;
        for (const viewChild of templateResult.viewChildren) {
          if (viewChild.elementRefId == binding.targetId) {
            viewChildCode += `
          if(this.${getElementPropertyName({ targetId: binding.targetId })} && this.rootElement && (this.rootElement as any).acRuntimeInstance){
            if((this.${getElementPropertyName({ targetId: binding.targetId })} as any).acRuntimeInstance){
              (this.rootElement as any).acRuntimeInstance['${viewChild.propName}'] = (this.${getElementPropertyName({ targetId: binding.targetId })} as any).acRuntimeInstance;
            }
            else{
              (this.rootElement as any).acRuntimeInstance['${viewChild.propName}'] = this.${getElementPropertyName({ targetId: binding.targetId })};
            }
          }
          `
          }
        }
        elementTargetIds.push(binding.targetId);
      }
    }
  }

  let eventRegistrationCode = '';
  let updaterMethods = '';
  let subscriptionCode = '';
  const generatedUpdaters: string[] = [];
  // Model assignement code will be executed first to set default value of the input;
  let modelCode = '';
  for (const binding of bindings) {
    const hasPipe = binding.expression.replaceAll('||', '').includes('|');
    let expression = binding.expression;
    if (hasPipe) {
      expression = `await this.evaluateExpression({expression:\`${expression}\`,context:{ctx:acRuntimeInstance}});`;
    }
    else {
      expression = prefixFn(expression, localVars, topLevelVars).replace(/\bthis\b/g, 'ctx');
    }
    const targetId = binding.targetId;

    let updateStatement = '';
    switch (binding.type) {
      case 'text':
        updateStatement = `if(this.${getElementPropertyName({ targetId })}){\n
          this.${getElementPropertyName({ targetId })}.textContent = String(newValue ?? '');\n
        }\n`;
        break;
      case 'property':
        updateStatement = `if(this.${getElementPropertyName({ targetId })}){\n
          if((this.${getElementPropertyName({ targetId })} as any).acRuntimeInstance){\n
            (this.${getElementPropertyName({ targetId })} as any).acRuntimeInstance['${binding.target}'] = newValue;\n
          }\n
          else{
            (this.${getElementPropertyName({ targetId })} as any)['${binding.target}'] = newValue;
          }\n
        }\n`;
        break;
      case 'class':
        updateStatement = `if(this.${getElementPropertyName({ targetId })}){\n
          if(newValue){\n
            this.${getElementPropertyName({ targetId })}.classList.add('${binding.target}');\n
          }
          else{\n
            this.${getElementPropertyName({ targetId })}.classList.remove('${binding.target}');\n
          }\n
        }\n`;
        break;
      case 'style':
        updateStatement = `if(this.${getElementPropertyName({ targetId })}){\n
          this.${getElementPropertyName({ targetId })}.style['${binding.target}'] = newValue;\n
        }\n`;
        break;
      case 'attribute':
        updateStatement = `if(this.${getElementPropertyName({ targetId })}){\n
        `;
        if (binding.target.toLowerCase() == 'innerhtml') {
          updateStatement += `
          if(newValue === null || newValue === undefined || (newValue as any) === false){\n
            this.${getElementPropertyName({ targetId })}.innerHTML = ''\n;
          }\n
          else{\n
            this.${getElementPropertyName({ targetId })}.innerHTML = newValue;\n
          }\n`;
        }
        else {
          updateStatement += `
            if(newValue === null || newValue === undefined || (newValue as any) === false){\n
              this.${getElementPropertyName({ targetId })}.removeAttribute('${binding.target}');\n
              if ('${binding.target}' in this.${getElementPropertyName({ targetId })}) {\n
                try { (this.${getElementPropertyName({ targetId })} as any)['${binding.target}'] = typeof (this.${getElementPropertyName({ targetId })} as any)['${binding.target}'] === 'boolean' ? false : ''; } catch(e) {}\n
              }\n
            }\n
            else{\n
              this.${getElementPropertyName({ targetId })}.setAttribute('${binding.target}', String(newValue));\n
              if ('${binding.target}' in this.${getElementPropertyName({ targetId })}) {\n
                try { (this.${getElementPropertyName({ targetId })} as any)['${binding.target}'] = typeof (this.${getElementPropertyName({ targetId })} as any)['${binding.target}'] === 'boolean' ? true : newValue; } catch(e) {}\n
              }\n
            }\n`;
        }
        updateStatement += `}\n`;
        break;
      case 'if':

        updateStatement = `
        this.destroyChildRenderer('${binding.targetId}');
        this.removeNodesBetweenComments({startComment:'${binding.targetId}-start',endComment:'${binding.targetId}-end'});\n
        if(newValue){\n
          const childRenderer = new ${getRendererClassName({ className, suffix: `If$${binding.bindingId}` })}({\n
            targetId: '${binding.targetId}',\n
            rootElement: this.rootElement,\n
            context: this.context,\n
            startComment: '${binding.targetId}-start',\n
            endComment: '${binding.targetId}-end'\n,
            parentRenderer:this\n
          });\n
          childRenderer.ownedTargetIds = ${JSON.stringify(binding.ownedElementIds || [])};\n
          this.childRenderers['${binding.targetId}'] = childRenderer;\n
          childRenderer.render();\n
        }\n
        `;
        break;
      case 'for':
        updateStatement = `
        if(this.childRenderers['${binding.bindingId}'] == undefined && this.childRenderers['${binding.targetId}'] == undefined){
          const arrayRenderer = new AcElementArrayRenderer({
            targetId: '${binding.targetId}',
            startComment: '${binding.targetId}-start',
            endComment: '${binding.targetId}-end',
            parentRenderer: this,
            context: { ...this.context },
            rootElement: this.rootElement,
            childRendererClass: ${getRendererClassName({ className, suffix: `ForItem$${binding.bindingId}` })}
          });
          (arrayRenderer as any).ownedTargetIds = ${JSON.stringify(binding.ownedElementIds || [])};
          this.childRenderers['${binding.bindingId}'] = arrayRenderer;
          this.childRenderers['${binding.targetId}'] = arrayRenderer;
          (arrayRenderer as any).initLoop({itemVar:'${binding.itemVar}',indexVar:'${binding.indexVar || '__index'}',expression:${JSON.stringify(binding.expression)},bindingId:'${binding.bindingId}',items:newValue});
        } else {
          const arrayRenderer = (this.childRenderers['${binding.targetId}'] || this.childRenderers['${binding.bindingId}']) as any;
          arrayRenderer.context = { ...this.context };
          arrayRenderer.refreshLoop({items:newValue, context: { ...this.context }});
        }\n
        `;
        break;
      case 'event': {
        // Compile event handler expression to direct code at build time
        const eventLocalVars = new Set(localVars);
        eventLocalVars.add('$event');
        const eventExpr = prefixFn(binding.expression, eventLocalVars, topLevelVars).replace(/\bthis\b/g, 'ctx');
        eventRegistrationCode += `
        if (this.${getElementPropertyName({ targetId })} && !this.${getElementPropertyName({ targetId })}.hasAttribute('ac-event-${binding.bindingId}')) {\n
      this.${getElementPropertyName({ targetId })}.addEventListener('${binding.target?.toLowerCase()}', (event: any) => {\n
        if (this.isDestroyed || !this.rootElement || !this.rootElement.acRuntimeInstance) return;\n
        const ctx = this.rootElement.acRuntimeInstance;\n
        const acRuntimeInstance = ctx;\n
        ${localVars.size > 0 ? `const { ${[...localVars].join(', ')} } = this.context || {};` : ''}
        const $event = event instanceof AcRuntimeElementEvent ? event.args : event;\n
        ${eventExpr};\n
      });\n

      this.${getElementPropertyName({ targetId })}.setAttribute('ac-event-${binding.bindingId}', 'true');\n
    }\n
        `;
        break;
      }
      case 'model': {
        // Compile model write-back to direct assignment at build time
        const modelPrefixed = prefixFn(binding.expression, localVars, topLevelVars).replace(/\bthis\b/g, 'ctx');
        updateStatement = `
        if (this.${getElementPropertyName({ targetId })}) {
          const el = this.${getElementPropertyName({ targetId })} as any;
          if (typeof el.writeValue === 'function') {
            el.writeValue(newValue);
          } else {
            el.value = newValue;
          }
        }\n`;
        eventRegistrationCode += `
    if (this.${getElementPropertyName({ targetId })} && !this.${getElementPropertyName({ targetId })}.hasAttribute('ac-event-${binding.bindingId}')) {\n
      const el = this.${getElementPropertyName({ targetId })} as any;\n
      const __modelUpdate = () => {\n
        if (this.isDestroyed || !this.rootElement || !this.rootElement.acRuntimeInstance) return;\n
        const ctx = this.rootElement.acRuntimeInstance;\n
        const acRuntimeInstance = ctx;\n
        ${localVars.size > 0 ? `const { ${[...localVars].join(', ')} } = this.context || {};` : ''}
        ${modelPrefixed} = el.value;\n
      };\n
      el.addEventListener('input', __modelUpdate);\n
      el.addEventListener('change', __modelUpdate);\n
      if (typeof el.registerOnChange === 'function') {\n
        el.registerOnChange((val: any) => {\n
          if (this.isDestroyed || !this.rootElement || !this.rootElement.acRuntimeInstance) return;\n
          const ctx = this.rootElement.acRuntimeInstance;\n
          const acRuntimeInstance = ctx;\n
          ${localVars.size > 0 ? `const { ${[...localVars].join(', ')} } = this.context || {};` : ''}
          ${modelPrefixed} = val;\n
        });\n
      }\n
      try {\n
        if (this.rootElement && this.rootElement.acRuntimeInstance) {\n
          const ctx = this.rootElement.acRuntimeInstance;\n
          const acRuntimeInstance = ctx;\n
          ${localVars.size > 0 ? `const { ${[...localVars].join(', ')} } = this.context || {};` : ''}
          if (el.value !== undefined && el.value !== null && el.value !== '' && (${modelPrefixed}) === undefined) {\n
            ${modelPrefixed} = el.value;\n
          }\n
        }\n
      } catch (e) {}\n
      el.setAttribute('ac-event-${binding.bindingId}', 'true');\n
    }\n
            `;
        break;
      }
      case 'template': {
        // No updateStatement needed — templates register themselves during initial state
        break;
      }
      case 'template-outlet': {
        const outletTargetId = binding.targetId;
        updateStatement = `
        {
          let templateDef = this.rootElement.templates[newValue];
          if (!templateDef && newValue && typeof newValue === 'object' && newValue.rendererClass) {
            templateDef = newValue;
          }
          this.destroyChildRenderer('${outletTargetId}');
          this.removeNodesBetweenComments({ startComment: '${outletTargetId}-start', endComment: '${outletTargetId}-end' });
          if (templateDef) {
            this.createChildRenderer({
              targetId: '${outletTargetId}',
              startComment: '${outletTargetId}-start',
              endComment: '${outletTargetId}-end',
              context: {},
              rootElement: templateDef.rootElement,
              ownedTargetIds: templateDef.ownedElementIds || [],
              childRendererClass: templateDef.rendererClass
            });
          }
        }
        `;
        break;
      }
    }

    if (updateStatement) {
      const updaterName = `update$` + `${binding.bindingId}`;
      generatedUpdaters.push(updaterName);
      const isFor = binding.type === 'for';
      const condition = isFor
        ? `oldValue !== newValue || force`
        : `oldValue !== newValue || force || (newValue !== null && typeof newValue === 'object')`;
      updaterMethods += `
  private async ${updaterName}(force = false): Promise<void> {
    if (this.isDestroyed || !this.rootElement || !this.rootElement.acRuntimeInstance) return;
    const ctx = this.rootElement.acRuntimeInstance;
    const acRuntimeInstance = ctx;
    ${localVars.size > 0 ? `const { ${[...localVars].join(', ')} } = this.context || {};` : ''}
    const newValue = ${expression};
    const oldValue = this.currentBindingValues['${binding.bindingId}'];
    if (${condition}) {
      this.currentBindingValues['${binding.bindingId}'] = newValue;
      ${updateStatement}
    }
  }
      `;

      if(binding.type == 'model'){
        modelCode += `this.${updaterName}(true);\n `;
      }
      else{
        subscriptionCode += `this.${updaterName}(true);\n `;
      }

      // initialStateCode += `this.executeChangeListener({targetId:'${tid}',force:true,isFirst:true});\n`;
      for (const property of binding.properties || []) {
        subscriptionCode += ` this.subscribe('${property}', () => this.${updaterName}());\n`;
      }
      for (const property of binding.arrayItemProperties || []) {
        subscriptionCode += ` this.subscribeArrayItem('${property}', () => this.${updaterName}());\n`;
      }
    }
  }

  const suffix = type === 'root' ? 'Root' : `${type}$${blockId}`;
  const classNameSub = getRendererClassName({ className, suffix });

  let classCode: string = `
class ${classNameSub} extends AcElementRenderer {
  private static templateFragment: DocumentFragment | null = null;
  ${propertiesCode}
  ${updaterMethods}

  override createRendererNodes(): void {
    if (!${classNameSub}.templateFragment) {
      const template = document.createElement('template');
      template.innerHTML = \`<!--\${this.rendererStartCommentText}--> ${html} <!--\${this.rendererEndCommentText}-->\`;
      ${classNameSub}.templateFragment = template.content;
    }
    const fragment = ${classNameSub}.templateFragment.cloneNode(true) as DocumentFragment;
    this.nodes = Array.from(fragment.childNodes);
    if (this.nodes.length >= 2) {
      const first = this.nodes[0];
      const last = this.nodes[this.nodes.length - 1];
      if (first.nodeType === Node.COMMENT_NODE) {
        (first as Comment).data = this.rendererStartCommentText;
        this.commentCache.set(this.rendererStartCommentText, first as Comment);
      }
      if (last.nodeType === Node.COMMENT_NODE) {
        (last as Comment).data = this.rendererEndCommentText;
        this.commentCache.set(this.rendererEndCommentText, last as Comment);
      }
    }
    ${cachingCode}
  } `;

  if (eventRegistrationCode != '') {
    classCode += `
    override registerElementEvents(){
      ${eventRegistrationCode}
    }`;
  }

  if (subscriptionCode != '') {
    classCode += `
    override setInitialState(){
      ${modelCode}
      ${subscriptionCode}
    }`;
  }

  if (viewChildCode != '' || rootViewChildCode != '') {
    classCode += `

    override setViewChildRefs(){
      ${rootViewChildCode}
      ${viewChildCode}
    }`;
  }

  // Generate resolveTemplateOutlets override for template-outlet bindings
  const templateOutletBindings = bindings.filter(b => b.type === 'template-outlet');
  const templateBindings = bindings.filter(b => b.type === 'template');
  let templateOutletCode = '';

  // Register template definitions on the root element
  for (const tb of templateBindings) {
    const templateRefName = tb.expression;
    const templateRendererClass = getRendererClassName({ className, suffix: `Template$${tb.bindingId}` });
    templateOutletCode += `
    this.rootElement.templates['${templateRefName}'] = {
      html: \`${tb.template || ''}\`,
      ownedElementIds: ${JSON.stringify(tb.ownedElementIds || [])},
      rootElement: this.rootElement,
      rendererClass: ${templateRendererClass}
    };
    if (this.rootElement.acRuntimeInstance) {
      this.rootElement.acRuntimeInstance['${templateRefName}'] = this.rootElement.templates['${templateRefName}'];
    }\n`;
  }

  // Resolve template outlets by creating child renderers
  for (const ob of templateOutletBindings) {
    const outletTargetId = ob.targetId;
    templateOutletCode += `
    {
      let templateDef = this.rootElement.templates['${ob.expression}'];
      if (!templateDef && this.rootElement.acRuntimeInstance) {
        const val = this.rootElement.acRuntimeInstance['${ob.expression}'];
        if (val) {
          if (typeof val === 'string') {
            templateDef = this.rootElement.templates[val];
          } else if (typeof val === 'object' && val.rendererClass) {
            templateDef = val;
          }
        }
      }
      if (templateDef) {
        this.createChildRenderer({
          targetId: '${outletTargetId}',
          startComment: '${outletTargetId}-start',
          endComment: '${outletTargetId}-end',
          context: {},
          rootElement: templateDef.rootElement,
          ownedTargetIds: templateDef.ownedElementIds || [],
          childRendererClass: templateDef.rendererClass
        });

      }
    }\n`;
  }

  if (templateOutletCode) {
    classCode += `
    override resolveTemplateOutlets(){
      ${templateOutletCode}
    }`;
  }

  if (generatedUpdaters.length > 0) {
    classCode += `
    override triggerUpdate(force = true): void {
      super.triggerUpdate(force);
      ${generatedUpdaters.map(fn => `this.${fn}(force);`).join('\r\n      ')}
    }`;
  }

  classCode += `}`;

  return childClasses + classCode;
}

function getRendererClassName({ className, suffix }: { className: string, suffix: string }) {
  return `$$$${className}$${suffix}`;
}

function getElementPropertyName({ targetId }: { targetId: string }) {
  return `el$${targetId.replaceAll('ac-if-', 'AcIf$').replaceAll('ac-for-', 'AcFor$').replaceAll('ac-template-outlet-', 'AcOutlet$')}`;
}

export function acGenerateCustomElement(options: AcGenerateCustomElementOptions): string {
  const {
    className,
    selector,
    templateResult,
    styles,
    viewChildren,
    classSourceCode,
    prefixFn,
    reactiveProps,
    nonReactiveProps,
    outputs
  } = options;
  const htmlElementClassName = `\$\$\$${className}`;
  const changeListenerProperties: string[] = [...new Set(
    [
      ...(options.templateResult.inputs || []),
      ...(options.templateResult.listenChanges || []),
      ...(reactiveProps || []).map(p => p.name),

    ])
  ];

  for (const changeDetails of templateResult.subscribeChanges || []) {
    for(const key of changeDetails.keys){
      changeListenerProperties.push(key);
    }
  }

  // Build constructor argument string at compile time
  const constructorArgs = (options.constructorParams || []).map(p => {
    if (p.typeName === 'AcRuntimeElement' || p.typeName === 'AcRuntimeInputElement') return 'this';
    return 'undefined';
  }).join(', ');

  const stylesScript = styles.join('\n').replaceAll(':host', '&').trim();
  const cleanClassSourceCode = stripAcElementDecorator(classSourceCode || '').replace(/\bexport\s+(?:default\s+)?class\s+/, 'class ');
  let code = `
  /** Generated by AC Runtime Compiler */
  export const ${className} = (function() {`;

  code += `\n\n\tconst templateResult = ${JSON.stringify(templateResult)};\n`;

  if (stylesScript != '') {
    code += `\nconst __styles = \`${selector} {\n ${stylesScript} \n}\`;
  let __stylesInjected = false;`;
  }

  code += `

  // Original class declaration copied as is (stripped of AcElement decorator and export keyword)
  ${cleanClassSourceCode}

  ${generateBlockRenderers(className, templateResult.bindings, templateResult.html, 'root', 'root', new Set(), new Set(), prefixFn, templateResult)}

  class ${htmlElementClassName} extends ${options.formAssociated ? 'AcRuntimeInputElement' : 'AcRuntimeElement'} {

    static get observedAttributes() {
      return ${JSON.stringify((options.templateResult.inputs || []).map(i => i.toLowerCase()))};
    }

    constructor() {
      super();
      this.propertyToListenForChanges = ${JSON.stringify(changeListenerProperties)};
      this.acRuntimeInstance = this.makeReactive(new ${className}(${constructorArgs}));
      this.elementRenderer = new ${getRendererClassName({ className, suffix: 'Root' })}({ targetId: 'root', rootElement: this, context: {} });
      this.instanceInputs = ${JSON.stringify(options.templateResult.inputs)};
      this.instanceOutputs = ${JSON.stringify(options.templateResult.outputs)};

      `;
  for (const changeDetails of templateResult.subscribeChanges || []) {
    code += `this.registerChangeSubscriptionMethodCallback({callback:async ({key,oldValue,newValue}:{key:string,oldValue:any,newValue:any})=>{
          this.acRuntimeInstance.${changeDetails.methodName}({key,oldValue,newValue});
        },keys:${JSON.stringify(changeDetails.keys)}});\n`;
  }
  code += `
    }

    `;

  if (stylesScript != '') {
    code += `override connectedCallback() {
      super.connectedCallback();
      if (__styles && !__stylesInjected) {
        let styleEl = document.head.querySelector(\`style[ac-element-style="${selector}"], style[data-ac-style="${selector}"]\`);
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.setAttribute('ac-element-style', '${selector}');
          styleEl.setAttribute('data-ac-style', '${selector}');
          styleEl.innerHTML = __styles;
          document.head.appendChild(styleEl);
        }
        __stylesInjected = true;
      }
    }

    `;
  }
  code += `
  }
  if (!customElements.get('${selector}')) customElements.define('${selector}', ${htmlElementClassName});
  return ${className};

})();`;
  return code;
}

