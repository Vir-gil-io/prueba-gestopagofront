import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy y waitFor esperan hasta 3 s (en lugar de 1 s): la búsqueda espera 300 ms antes de consultar, y con la
// cobertura activada en una máquina de CI recién iniciada el primer render tarda más. Solo sube el tope.
configure({ asyncUtilTimeout: 3000 });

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
