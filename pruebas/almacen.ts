/** Storage en memoria para pruebas sin navegador. `copia()` simula recargar la página con la misma pestaña. */
export class AlmacenMemoria implements Storage {
  private readonly datos = new Map<string, string>();

  get length(): number {
    return this.datos.size;
  }

  clear(): void {
    this.datos.clear();
  }

  getItem(clave: string): string | null {
    return this.datos.get(clave) ?? null;
  }

  key(indice: number): string | null {
    return [...this.datos.keys()][indice] ?? null;
  }

  removeItem(clave: string): void {
    this.datos.delete(clave);
  }

  setItem(clave: string, valor: string): void {
    this.datos.set(clave, String(valor));
  }

  copia(): AlmacenMemoria {
    const otro = new AlmacenMemoria();
    for (const [clave, valor] of this.datos) {
      otro.setItem(clave, valor);
    }
    return otro;
  }
}
