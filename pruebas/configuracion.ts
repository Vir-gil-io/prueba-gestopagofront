import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom no implementa por completo <dialog>: se completa lo mínimo que usa Dialogo.
if (typeof HTMLDialogElement !== 'undefined') {
  const prototipo = HTMLDialogElement.prototype;
  if (typeof prototipo.showModal !== 'function') {
    prototipo.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  }
  if (typeof prototipo.close !== 'function') {
    prototipo.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
}

afterEach(() => {
  cleanup();
});
