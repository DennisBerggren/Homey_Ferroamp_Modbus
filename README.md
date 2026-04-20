# Ferroamp Modbus — Homey App

Local control and monitoring of Ferroamp EnergyHub via **Modbus TCP**. No cloud dependency — communicates directly with the EnergyHub on your local network.

> Companion to [Ferroamp Control](https://github.com/DennisBerggren/Homey_Ferroamp_Control) which uses the Ferroamp Portal API.

## Prerequisites

- Ferroamp EnergyHub with Modbus TCP enabled (contact Ferroamp support to activate)
- Homey Pro (SDK 3, firmware ≥ 12.0.0)
- EnergyHub and Homey on the same local network

## Features

### Live data (configurable poll interval, default 10 s)

| Capability | Description |
|---|---|
| Battery SOC | State of charge in % |
| Solar Production | PV output power in W |
| Grid Power | Grid import (+) / export (-) in W |
| Battery Power | Charging (+) / discharging (-) in W |
| Inverter Active Power | Inverter output in kW |
| Grid Voltage L1/L2/L3 | Phase voltages in V |
| Grid Frequency | Hz |
| Import/Export Threshold | Currently applied grid limits in W |
| Limit Import/Export active | Whether grid limiting is currently enabled |
| Inverter Fault | Alarm when inverter status = fault |

### Flow Actions

- **Set battery to default mode** — returns to automatic control
- **Charge battery at rate** — charge at specified kW
- **Discharge battery at rate** — discharge at specified kW
- **Set grid import threshold** — set max import W (enables limiting)
- **Set grid export threshold** — set max export W, e.g. 0 to block all export (enables limiting)
- **Disable grid import limit**
- **Disable grid export limit**

### Flow Triggers

- Battery SOC changed (with SOC token)
- Inverter fault detected

### Flow Conditions

- Battery SOC is above / below X%
- Solar is producing / not producing

## Installation

```bash
git clone https://github.com/DennisBerggren/Homey_Ferroamp_Modbus.git
cd Homey_Ferroamp_Modbus
npm install
homey app run   # test locally
homey app install  # install permanently
```

## Pairing

1. Add device in Homey
2. Enter the EnergyHub's local IP address
3. Port defaults to 502 — leave as-is unless your setup differs
4. The app will attempt a test read (SOC) to verify connectivity

## Settings (per device)

| Setting | Default | Description |
|---|---|---|
| IP Address | — | Local IP of the EnergyHub |
| Modbus Port | 502 | TCP port |
| Poll Interval | 10 s | How often to read data (min 5 s) |
| Slave ID | 1 | Modbus slave/unit ID |

## Notes on Modbus TCP and battery control

- **Do not mix** Modbus battery control with MQTT/cloud battery control simultaneously — they will fight each other
- Grid power thresholds are in **Watts** (not kW), consistent with the Ferroamp spec
- Battery power reference is in **kW** in flow card arguments
- Negative battery power = charging, positive = discharging (per Ferroamp spec)

## Word order / float encoding

The EnergyHub stores 32-bit IEEE 754 floats with the **low word at the lower address** (word-swapped). This app handles the swap automatically.

## License

MIT
