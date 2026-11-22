/**
 * @jest-environment jsdom
 */
import './ac-repeater.element';
import { AcRepeaterElement } from './ac-repeater.element';
import { IAcRepeaterRowRendererElementArgs } from '../interfaces/callback-args/ac-repeater-row-renderer-element-args.interface';

describe('AcRepeater rowRendererFunction', () => {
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
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' }
  ];

  it('calls rowRendererFunction when configured before data assignment', () => {
    const fn = jest.fn((args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'custom-row';
      el.textContent = `Name: ${args.row.data.name}`;
      return el;
    });

    repeater.repeaterApi.rowRendererFunction = fn;
    repeater.repeaterApi.data = testData;

    expect(fn).toHaveBeenCalledTimes(2);
    const customRows = repeater.querySelectorAll('.custom-row');
    expect(customRows.length).toBe(2);
    expect(customRows[0].textContent).toBe('Name: Alice');
    expect(customRows[1].textContent).toBe('Name: Bob');
  });

  it('calls rowRendererFunction and re-renders when configured after data assignment', () => {
    repeater.repeaterApi.data = testData;

    const fn = jest.fn((args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'late-custom-row';
      el.textContent = `User: ${args.row.data.name}`;
      return el;
    });

    repeater.repeaterApi.rowRendererFunction = fn;

    expect(fn).toHaveBeenCalledTimes(2);
    const customRows = repeater.querySelectorAll('.late-custom-row');
    expect(customRows.length).toBe(2);
    expect(customRows[0].textContent).toBe('User: Alice');
    expect(customRows[1].textContent).toBe('User: Bob');
  });

  it('supports setting rowRendererFunction directly on the ac-repeater element', () => {
    const fn = jest.fn((args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'element-proxy-row';
      el.textContent = `Direct: ${args.row.data.name}`;
      return el;
    });

    repeater.rowRendererFunction = fn;
    repeater.data = testData;

    expect(repeater.repeaterApi.rowRendererFunction).toBe(fn);
    expect(fn).toHaveBeenCalledTimes(2);
    const customRows = repeater.querySelectorAll('.element-proxy-row');
    expect(customRows.length).toBe(2);
    expect(customRows[0].textContent).toBe('Direct: Alice');
  });

  it('renders correctly when data and rowRendererFunction are set before mounting to DOM', () => {
    const unattached = document.createElement('ac-repeater') as AcRepeaterElement;
    const fn = jest.fn((args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'unattached-row';
      el.textContent = args.row.data.name;
      return el;
    });

    unattached.rowRendererFunction = fn;
    unattached.data = testData;

    document.body.appendChild(unattached);

    expect(fn).toHaveBeenCalledTimes(2);
    const rows = unattached.querySelectorAll('.unattached-row');
    expect(rows.length).toBe(2);
    unattached.remove();
  });

  it('supports rowRendererFunction returning an HTML string', () => {
    repeater.rowRendererFunction = (args: IAcRepeaterRowRendererElementArgs) => {
      return `<div class="html-string-row"><strong>${args.row.data.name}</strong></div>`;
    };
    repeater.data = testData;

    const rows = repeater.querySelectorAll('.html-string-row');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('strong')?.textContent).toBe('Alice');
    expect(rows[1].querySelector('strong')?.textContent).toBe('Bob');
  });

  it('re-renders when rowRendererFunction is updated dynamically', () => {
    repeater.rowRendererFunction = (args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'mode-a';
      el.textContent = `A: ${args.row.data.name}`;
      return el;
    };
    repeater.data = testData;

    expect(repeater.querySelectorAll('.mode-a').length).toBe(2);

    // Switch renderer
    repeater.rowRendererFunction = (args: IAcRepeaterRowRendererElementArgs) => {
      const el = document.createElement('div');
      el.className = 'mode-b';
      el.textContent = `B: ${args.row.data.name}`;
      return el;
    };

    expect(repeater.querySelectorAll('.mode-a').length).toBe(0);
    const modeBRows = repeater.querySelectorAll('.mode-b');
    expect(modeBRows.length).toBe(2);
    expect(modeBRows[0].textContent).toBe('B: Alice');
  });
});
