'use strict';

const { Driver } = require('homey');
const FerroampModbusClient = require('../../lib/modbusClient');

class EnergyHubDriver extends Driver {

  async onInit() {
    this.log('EnergyHub Driver has been initialized');
  }

  async onPair(session) {
    let ip = '';
    let port = 502;
    let slaveId = 1;

    session.setHandler('login', async (data) => {
      ip = (data.username || '').trim();   // We repurpose username field for IP
      port = parseInt(data.password) || 502; // And password field for port

      if (!ip) {
        throw new Error('Please enter a valid IP address');
      }

      // Try to connect and read SOC as a quick test
      const client = new FerroampModbusClient({ ip, port, slaveId, log: this.log.bind(this) });
      try {
        await client.connect();
        const soc = await client.readInputFloat(6016);
        await client.disconnect();
        this.log(`Pairing test OK — SOC: ${soc.toFixed(1)}%`);
        return true;
      } catch (err) {
        this.error(`Pairing test failed: ${err.message}`);
        throw new Error(`Could not connect to ${ip}:${port} — ${err.message}`);
      }
    });

    session.setHandler('list_devices', async () => {
      return [
        {
          name: `Ferroamp EnergyHub (${ip})`,
          data: {
            id: `ferroamp-modbus-${ip.replace(/\./g, '-')}`,
          },
          settings: {
            ip,
            port,
            poll_interval: 10,
            slave_id: slaveId,
          },
        },
      ];
    });
  }

}

module.exports = EnergyHubDriver;
