'use strict';

const ModbusRTU = require('modbus-serial');

/**
 * Thin wrapper around modbus-serial for Ferroamp EnergyHub.
 *
 * Ferroamp float encoding: IEEE 754 single precision, but the two 16-bit
 * words are stored LOW word first (word-swapped / "little-endian words").
 * modbus-serial reads them as [low, high] so we must swap before interpreting.
 */
class FerroampModbusClient {

  constructor({ ip, port = 502, slaveId = 1, log }) {
    this._ip = ip;
    this._port = port;
    this._slaveId = slaveId;
    this._log = log || console.log;
    this._client = new ModbusRTU();
    this._connected = false;
    this._connectLock = false;
  }

  // ── Connection ─────────────────────────────────────────────────────────────

  async connect() {
    if (this._connected) return;
    if (this._connectLock) return;
    this._connectLock = true;
    try {
      this._client.setTimeout(5000);
      await this._client.connectTCP(this._ip, { port: this._port });
      this._client.setID(this._slaveId);
      this._connected = true;
      this._log(`[ModbusClient] Connected to ${this._ip}:${this._port}`);
    } finally {
      this._connectLock = false;
    }
  }

  async disconnect() {
    if (!this._connected) return;
    try {
      this._client.close(() => {});
    } catch (_) {}
    this._connected = false;
    this._log('[ModbusClient] Disconnected');
  }

  get isConnected() {
    return this._connected;
  }

  // ── Low-level read helpers ─────────────────────────────────────────────────

  /**
   * Read a 32-bit IEEE 754 float from two consecutive input registers.
   * The EnergyHub stores the LOW word at `address` and HIGH word at `address+1`.
   */
  async readInputFloat(address) {
    await this._ensureConnected();
    const result = await this._client.readInputRegisters(address, 2);
    return this._wordsToFloat(result.data[0], result.data[1]);
  }

  /**
   * Read a uint16 from a single input register.
   */
  async readInputUint16(address) {
    await this._ensureConnected();
    const result = await this._client.readInputRegisters(address, 1);
    return result.data[0];
  }

  /**
   * Read a 32-bit float from two consecutive holding registers.
   */
  async readHoldingFloat(address) {
    await this._ensureConnected();
    const result = await this._client.readHoldingRegisters(address, 2);
    return this._wordsToFloat(result.data[0], result.data[1]);
  }

  /**
   * Read a uint16 from a single holding register.
   */
  async readHoldingUint16(address) {
    await this._ensureConnected();
    const result = await this._client.readHoldingRegisters(address, 1);
    return result.data[0];
  }

  /**
   * Write a uint16 to a single holding register.
   */
  async writeUint16(address, value) {
    await this._ensureConnected();
    await this._client.writeRegister(address, value & 0xFFFF);
  }

  /**
   * Write a 32-bit IEEE 754 float to two consecutive holding registers.
   * Ferroamp expects LOW word first.
   */
  async writeFloat(address, value) {
    await this._ensureConnected();
    const buf = Buffer.allocUnsafe(4);
    buf.writeFloatBE(value, 0);
    const highWord = buf.readUInt16BE(0);
    const lowWord  = buf.readUInt16BE(2);
    // Write low word first (address), then high word (address+1)
    await this._client.writeRegisters(address, [lowWord, highWord]);
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  async _ensureConnected() {
    if (!this._connected) {
      await this.connect();
    }
  }

  /**
   * Convert two 16-bit words (low, high) to IEEE 754 float.
   */
  _wordsToFloat(low, high) {
    const buf = Buffer.allocUnsafe(4);
    buf.writeUInt16BE(high, 0);
    buf.writeUInt16BE(low,  2);
    return buf.readFloatBE(0);
  }

}

module.exports = FerroampModbusClient;
