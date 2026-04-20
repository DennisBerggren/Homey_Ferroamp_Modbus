'use strict';

/**
 * Ferroamp EnergyHub Modbus TCP Register Map
 * Based on Ferroamp Modbus TCP Specification Rev D (2024-06-03)
 *
 * All addresses are 0-based (Modbus ADU address = Modbus number - 1 - 30000/40000).
 * Data type "float" = IEEE 754 single precision 32-bit, word-swapped (low word first).
 * Data type "uint16" = unsigned 16-bit integer.
 */

// ── 6.2 Energy Hub Inverter Data (input registers, 3xxxx) ────────────────────
const INVERTER = {
  STATUS:           { address: 2000, type: 'uint16' },  // 0=unavailable,1=idle,2=running,3=fault
  GRID_FREQUENCY:   { address: 2016, type: 'float'  },  // Hz
  GRID_VOLTAGE_L1:  { address: 2032, type: 'float'  },  // Vrms
  GRID_VOLTAGE_L2:  { address: 2036, type: 'float'  },  // Vrms
  GRID_VOLTAGE_L3:  { address: 2040, type: 'float'  },  // Vrms
  ACTIVE_POWER:     { address: 2100, type: 'float'  },  // kW
  REACTIVE_POWER:   { address: 2104, type: 'float'  },  // kVAr
};

// ── 6.3 EnergyHub Facility Data (input registers) ────────────────────────────
const FACILITY = {
  GRID_ACTIVE_POWER:  { address: 3100, type: 'float' },  // kW (+import, -export)
  GRID_REACTIVE_POWER:{ address: 3104, type: 'float' },  // kVAr
};

// ── 6.5 PV / SSO Data (input registers) ──────────────────────────────────────
const PV = {
  NUM_IDLE:     { address: 5000, type: 'uint16' },
  NUM_RUNNING:  { address: 5002, type: 'uint16' },
  NUM_FAULTY:   { address: 5004, type: 'uint16' },
  SOLAR_POWER:  { address: 5100, type: 'float'  },  // kW
};

// ── 6.6 Battery Control (holding registers, 4xxxx) ───────────────────────────
const BATTERY_CTRL = {
  MODE:            { address: 6000, type: 'uint16' },  // 0=default, 1=power-mode
  POWER_REFERENCE: { address: 6064, type: 'float'  },  // kW (-ve = charge)
};

// ── 6.7 Battery Data (input registers) ───────────────────────────────────────
const BATTERY = {
  NUM_IDLE:        { address: 6000, type: 'uint16' },
  NUM_RUNNING:     { address: 6002, type: 'uint16' },
  NUM_FAULTY:      { address: 6004, type: 'uint16' },
  RATED_CAPACITY:  { address: 6008, type: 'float'  },  // kWh
  STATE_OF_HEALTH: { address: 6012, type: 'float'  },  // %
  STATE_OF_CHARGE: { address: 6016, type: 'float'  },  // %
  OUTPUT_POWER:    { address: 6100, type: 'float'  },  // kW (-ve = charging)
  MODE_SYSTEM:     { address: 6104, type: 'uint16' },
  POWER_REF_SYS:   { address: 6106, type: 'float'  },  // kW
};

// ── 6.8 Grid Power Control (holding registers) ───────────────────────────────
const GRID_CTRL = {
  LIMIT_IMPORT:         { address: 8000, type: 'uint16' },  // 0=off,1=on
  IMPORT_THRESHOLD:     { address: 8002, type: 'float'  },  // W
  APPLY_IMPORT:         { address: 8006, type: 'uint16' },  // write 1 to apply
  LIMIT_EXPORT:         { address: 8010, type: 'uint16' },  // 0=off,1=on
  EXPORT_THRESHOLD:     { address: 8012, type: 'float'  },  // W
  APPLY_EXPORT:         { address: 8016, type: 'uint16' },  // write 1 to apply
};

// ── 6.9 Grid Power Data (input registers) ────────────────────────────────────
const GRID_DATA = {
  LIMIT_IMPORT_SYS:     { address: 8000, type: 'uint16' },
  IMPORT_THRESHOLD_SYS: { address: 8002, type: 'float'  },  // W
  LIMIT_EXPORT_SYS:     { address: 8010, type: 'uint16' },
  EXPORT_THRESHOLD_SYS: { address: 8012, type: 'float'  },  // W
};

module.exports = {
  INVERTER,
  FACILITY,
  PV,
  BATTERY_CTRL,
  BATTERY,
  GRID_CTRL,
  GRID_DATA,
};
