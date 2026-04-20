'use strict';

const { App } = require('homey');

class FerroampModbusApp extends App {

  async onInit() {
    this.log('Ferroamp Modbus app has been initialized');
    this._registerFlowCards();
  }

  _registerFlowCards() {
    // ── Actions ──────────────────────────────────────────────────────────────

    this.homey.flow.getActionCard('set_battery_mode_default')
      .registerRunListener(async ({ device }) => {
        return device.setBatteryModeDefault();
      });

    this.homey.flow.getActionCard('set_battery_charge')
      .registerRunListener(async ({ device, power_kw }) => {
        return device.setBatteryCharge(power_kw);
      });

    this.homey.flow.getActionCard('set_battery_discharge')
      .registerRunListener(async ({ device, power_kw }) => {
        return device.setBatteryDischarge(power_kw);
      });

    this.homey.flow.getActionCard('set_grid_import_threshold')
      .registerRunListener(async ({ device, threshold_w }) => {
        return device.setGridImportThreshold(threshold_w);
      });

    this.homey.flow.getActionCard('set_grid_export_threshold')
      .registerRunListener(async ({ device, threshold_w }) => {
        return device.setGridExportThreshold(threshold_w);
      });

    this.homey.flow.getActionCard('disable_grid_import_limit')
      .registerRunListener(async ({ device }) => {
        return device.disableGridImportLimit();
      });

    this.homey.flow.getActionCard('disable_grid_export_limit')
      .registerRunListener(async ({ device }) => {
        return device.disableGridExportLimit();
      });

    // ── Conditions ───────────────────────────────────────────────────────────

    this.homey.flow.getConditionCard('battery_soc_above')
      .registerRunListener(async ({ device, soc }) => {
        return device.getCapabilityValue('measure_battery') > soc;
      });

    this.homey.flow.getConditionCard('battery_soc_below')
      .registerRunListener(async ({ device, soc }) => {
        return device.getCapabilityValue('measure_battery') < soc;
      });

    this.homey.flow.getConditionCard('solar_producing')
      .registerRunListener(async ({ device }) => {
        return (device.getCapabilityValue('measure_power.solar') || 0) > 50;
      });

    this.log('All Flow Cards registered');
  }

}

module.exports = FerroampModbusApp;
