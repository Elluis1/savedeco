// Lectura little-endian del .plr descifrado y del .wld. No escribe el archivo.
// El string es el de BinaryWriter: un entero de 7 bits y después UTF-8.

export const MAX_STRING = 262_144;

export class Cursor {
  constructor(bytes, inicio = 0, fin = bytes?.length ?? 0) {
    this.bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(0);
    this.i = inicio;
    this.fin = Math.min(Math.max(fin, 0), this.bytes.length);
    this.vista = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.length);
    this.corte = null;
  }

  fallar(motivo) {
    if (!this.corte) this.corte = motivo;
  }

  queda(n) {
    return this.i + n <= this.fin;
  }

  u8() {
    if (this.corte) return 0;
    if (!this.queda(1)) {
      this.fallar('cortado');
      return 0;
    }
    return this.bytes[this.i++];
  }

  bool() {
    return this.u8() !== 0;
  }

  i16() {
    return this.leer(2, (v, o) => v.getInt16(o, true));
  }

  u16() {
    return this.leer(2, (v, o) => v.getUint16(o, true));
  }

  i32() {
    return this.leer(4, (v, o) => v.getInt32(o, true));
  }

  u32() {
    return this.leer(4, (v, o) => v.getUint32(o, true));
  }

  i64() {
    return this.leer(8, (v, o) => v.getBigInt64(o, true));
  }

  u64() {
    return this.leer(8, (v, o) => v.getBigUint64(o, true));
  }

  f32() {
    return this.leer(4, (v, o) => v.getFloat32(o, true));
  }

  f64() {
    return this.leer(8, (v, o) => v.getFloat64(o, true));
  }

  leer(n, fn) {
    if (this.corte) return n === 8 ? 0n : 0;
    if (!this.queda(n)) {
      this.fallar('cortado');
      return n === 8 ? 0n : 0;
    }
    // La vista ya arranca en byteOffset. Sumarlo otra vez corre el entero
    // cuando el buffer es un subarray.
    const valor = fn(this.vista, this.i);
    this.i += n;
    return valor;
  }

  ascii(n) {
    if (this.corte) return '';
    if (!this.queda(n)) {
      this.fallar('cortado');
      return '';
    }
    let texto = '';
    for (let i = 0; i < n; i += 1) texto += String.fromCharCode(this.bytes[this.i++]);
    return texto;
  }

  bytesCrudos(n) {
    if (this.corte) return new Uint8Array(0);
    if (n < 0 || n > MAX_STRING || !this.queda(n)) {
      this.fallar(n < 0 || n > MAX_STRING ? 'desmedido' : 'cortado');
      return new Uint8Array(0);
    }
    const salida = this.bytes.subarray(this.i, this.i + n);
    this.i += n;
    return salida;
  }

  // Entero de 7 bits de BinaryReader.Read7BitEncodedInt. Como mucho 5 bytes.
  u7() {
    if (this.corte) return 0;
    let result = 0;
    for (let i = 0; i < 4; i += 1) {
      const byte = this.u8();
      if (this.corte) return 0;
      result += (byte & 0x7f) * (2 ** (7 * i));
      if ((byte & 0x80) === 0) return result;
    }
    const ultimo = this.u8();
    if (this.corte) return 0;
    if (ultimo > 0x0f) {
      this.fallar('desmedido');
      return 0;
    }
    result += ultimo * (2 ** 28);
    return result;
  }

  texto() {
    if (this.corte) return '';
    const largo = this.u7();
    if (this.corte) return '';
    if (largo > MAX_STRING) {
      this.fallar('desmedido');
      return '';
    }
    if (!this.queda(largo)) {
      this.fallar('cortado');
      return '';
    }
    const slice = this.bytes.subarray(this.i, this.i + largo);
    this.i += largo;
    return new TextDecoder('utf-8', { fatal: false }).decode(slice);
  }
}
