'use strict';

const { Device } = require('homey');
const FerroampModbusClient = require('../../lib/modbusClient');
const { INVERTER, FACILITY, PV, BATTERY_CTRL, BATTERY, GRID_CTRL, GRID_DATA } = require('../../lib/registers');

// Minimum allowed poll interval in seconds
const MIN_POLL_INTERVAL = 5;

class EnergyHubDevice extends Device {

  async onInit() {
    this.log(`EnergyHub device initialized: ${this.getName()}`);

    this._client = null;
    this._pollTimer = null;
    this._triggerBatterySocChanged = this.homey.flow.getDeviceTriggerCard('battery_soc_changed');
    this._triggerInverterFault    = this.homey.flow.getDeviceTriggerCard('inverter_fault');
    this._lastSoc = null;
    this._lastFaultState = false;

    await this._initClient();
    await this._startPolling();

    this.log('Device ready!');
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async onSettings({ newSettings }) {
    this.log('Settings updated, reconnecting...');
    await this._stopPolling();
    await this._disconnectClient();
    await this._initClient();
    await this._startPolling();
  }

  async onDeleted() {
    this.log('Device deleted');
    await this._stopPolling();
    await this._disconnectClient();
  }

  // ── Client setup ───────────────────────────────────────────────────────────

async _initClient() {
    const settings = this.getSettings();
    this.log('Settings received:', JSON.stringify(settings));
    const ip = settings.ip;
    const port     = settings.port     || 502;
    const slaveId  = settings.slave_id || 1;

    if (!ip) {
      this.error('No IP address configured');
      this.setUnavailable('No IP address configured').catch(this.error);
      return;
    }

    this._client = new FerroampModbusClient({
      ip,
      port,
      slaveId,
      log: this.log.bind(this),
    });

    try {
      await this._client.connect();
      await this.setAvailable();
    } catch (err) {
      this.error(`Initial connect failed: ${err.message}`);
      this.setUnavailable(`Could not connect: ${err.message}`).catch(this.error);
    }
  }

  async _disconnectClient() {
    if (this._client) {
      await this._client.disconnect();
      this._client = null;
    }
  }

  // ── Polling ────────────────────────────────────────────────────────────────

  async _startPolling() {
    const settings = this.getSettings();
    const interval = Math.max(MIN_POLL_INTERVAL, settings.poll_interval || 10) * 1000;

    // Run once immediately, then on interval
    await this._poll();

    this._pollTimer = this.homey.setInterval(async () => {
      await this._poll();
    }, interval);

    this.log(`Polling started, interval: ${interval / 1000}s`);
  }

  async _stopPolling() {
    if (this._pollTimer) {
      this.homey.clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
  }

  async _poll() {
    if (!this._client) return;

    try {
      await this._readAllData();
      await this.setAvailable();
    } catch (err) {
      this.error(`Poll error: ${err.message}`);
      // Mark unavailable and try to reconnect next cycle
      this.setUnavailable(`Communication error: ${err.message}`).catch(this.error);
      try {
        await this._client.disconnect();
        await this._client.connect();
      } catch (reconnErr) {
        this.error(`Reconnect failed: ${reconnErr.message}`);
      }
    }
  }

  async _readAllData() {
    const c = this._client;

    // ── Inverter ──────────────────────────────────────────────────────────
    const inverterStatus  = await c.readInputUint16(INVERTER.STATUS.address);
    const gridFrequency   = await c.readInputFloat(INVERTER.GRID_FREQUENCY.address);
    const voltageL1       = await c.readInputFloat(INVERTER.GRID_VOLTAGE_L1.address);
    const voltageL2       = await c.readInputFloat(INVERTER.GRID_VOLTAGE_L2.address);
    const voltageL3       = await c.readInputFloat(INVERTER.GRID_VOLTAGE_L3.address);
    const inverterPower   = await c.readInputFloat(INVERTER.ACTIVE_POWER.address);  // kW

    // ── Grid (facility) ───────────────────────────────────────────────────
    const gridPower       = await c.readInputFloat(FACILITY.GRID_ACTIVE_POWER.address);  // kW

    // ── Solar ─────────────────────────────────────────────────────────────
    const solarPower      = await c.readInputFloat(PV.SOLAR_POWER.address);  // kW

    // ── Battery ───────────────────────────────────────────────────────────
    const soc             = await c.readInputFloat(BATTERY.STATE_OF_CHARGE.address);  // %
    const battPower       = await c.readInputFloat(BATTERY.OUTPUT_POWER.address);     // kW
    const battModeSys     = await c.readInputUint16(BATTERY.MODE_SYSTEM.address);
    const battPowerRefSys = await c.readInputFloat(BATTERY.POWER_REF_SYS.address);

    // ── Grid control state (what's currently applied) ─────────────────────
    const limitImport     = await c.readInputUint16(GRID_DATA.LIMIT_IMPORT_SYS.address);
    const importThreshold = await c.readInputFloat(GRID_DATA.IMPORT_THRESHOLD_SYS.address);  // W
    const limitExport     = await c.readInputUint16(GRID_DATA.LIMIT_EXPORT_SYS.address);
    const exportThreshold = await c.readInputFloat(GRID_DATA.EXPORT_THRESHOLD_SYS.address);  // W

    // ── Update capabilities ───────────────────────────────────────────────

    // SOC (0–100%)
    const socRounded = Math.round(soc * 10) / 10;
    await this.setCapabilityValue('measure_battery', socRounded);

    // Powers — spec gives kW for most, convert to W for Homey
    await this.setCapabilityValue('measure_power.solar',    Math.round(solarPower * 1000));
    await this.setCapabilityValue('measure_power.grid',     Math.round(gridPower * 1000));
    await this.setCapabilityValue('measure_power.battery',  Math.round(battPower * 1000));
    await this.setCapabilityValue('measure_power.inverter', Math.round(inverterPower * 100) / 100);

    // Voltages & frequency
    await this.setCapabilityValue('measure_voltage.l1', Math.round(voltageL1 * 10) / 10);
    await this.setCapabilityValue('measure_voltage.l2', Math.round(voltageL2 * 10) / 10);
    await this.setCapabilityValue('measure_voltage.l3', Math.round(voltageL3 * 10) / 10);
    await this.setCapabilityValue('measure_frequency',  Math.round(gridFrequency * 100) / 100);

    // Grid limit state
    await this.setCapabilityValue('grid_limit_import',    limitImport === 1);
    await this.setCapabilityValue('grid_limit_export',    limitExport === 1);
    await this.setCapabilityValue('grid_import_threshold', importThreshold);
    await this.setCapabilityValue('grid_export_threshold', exportThreshold);

    // Battery control state
    await this.setCapabilityValue('battery_mode',            battModeSys === 1);
    await this.setCapabilityValue('battery_power_reference', Math.round(battPowerRefSys * 100) / 100);

    // Inverter fault alarm (status === 3)
    const isFault = inverterStatus === 3;
    await this.setCapabilityValue('alarm_generic.fault', isFault);
    if (isFault && !this._lastFaultState) {
      this._triggerInverterFault.trigger(this).catch(this.error);
    }
    this._lastFaultState = isFault;

    // SOC change trigger
    if (this._lastSoc !== null && socRounded !== this._lastSoc) {
      this._triggerBatterySocChanged.trigger(this, { soc: socRounded }).catch(this.error);
    }
    this._lastSoc = socRounded;

    this.log(`Poll OK — SOC: ${socRounded}% | Solar: ${Math.round(solarPower * 1000)}W | Grid: ${Math.round(gridPower * 1000)}W | Battery: ${Math.round(battPower * 1000)}W`);
  }

  // ── Battery Control ────────────────────────────────────────────────────────

  async setBatteryModeDefault() {
    this.log('Setting battery mode to Default (0)');
    await this._client.writeUint16(BATTERY_CTRL.MODE.address, 0);
    await this.setCapabilityValue('battery_mode', false);
  }

async setBatteryCharge(powerKw) {
    const kw = Math.abs(powerKw) / 1000;  // W → kW
    this.log(`Charging battery at ${kw} kW`);
    await this._client.writeFloat(BATTERY_CTRL.POWER_REFERENCE.address, -kw);
    await this._client.writeUint16(BATTERY_CTRL.MODE.address, 1);
    await this.setCapabilityValue('battery_power_reference', -kw);
    await this.setCapabilityValue('battery_mode', true);
  }

  async setBatteryDischarge(powerKw) {
    const kw = Math.abs(powerKw) / 1000;  // W → kW
    this.log(`Discharging battery at ${kw} kW`);
    await this._client.writeFloat(BATTERY_CTRL.POWER_REFERENCE.address, kw);
    await this._client.writeUint16(BATTERY_CTRL.MODE.address, 1);
    await this.setCapabilityValue('battery_power_reference', kw);
    await this.setCapabilityValue('battery_mode', true);
  }

  // ── Grid Power Control ─────────────────────────────────────────────────────

  async setGridImportThreshold(thresholdW) {
    this.log(`Setting import threshold to ${thresholdW} W`);
    // Enable limiting, set threshold, apply
    await this._client.writeUint16(GRID_CTRL.LIMIT_IMPORT.address, 1);
    await this._client.writeFloat(GRID_CTRL.IMPORT_THRESHOLD.address, thresholdW);
    await this._client.writeUint16(GRID_CTRL.APPLY_IMPORT.address, 1);
    await this.setCapabilityValue('grid_limit_import', true);
    await this.setCapabilityValue('grid_import_threshold', thresholdW);
  }

  async setGridExportThreshold(thresholdW) {
    this.log(`Setting export threshold to ${thresholdW} W`);
    await this._client.writeUint16(GRID_CTRL.LIMIT_EXPORT.address, 1);
    await this._client.writeFloat(GRID_CTRL.EXPORT_THRESHOLD.address, thresholdW);
    await this._client.writeUint16(GRID_CTRL.APPLY_EXPORT.address, 1);
    await this.setCapabilityValue('grid_limit_export', true);
    await this.setCapabilityValue('grid_export_threshold', thresholdW);
  }

  async disableGridImportLimit() {
    this.log('Disabling grid import limit');
    await this._client.writeUint16(GRID_CTRL.LIMIT_IMPORT.address, 0);
    await this._client.writeUint16(GRID_CTRL.APPLY_IMPORT.address, 1);
    await this.setCapabilityValue('grid_limit_import', false);
  }

  async disableGridExportLimit() {
    this.log('Disabling grid export limit');
    await this._client.writeUint16(GRID_CTRL.LIMIT_EXPORT.address, 0);
    await this._client.writeUint16(GRID_CTRL.APPLY_EXPORT.address, 1);
    await this.setCapabilityValue('grid_limit_export', false);
  }

}

module.exports = EnergyHubDevice;
