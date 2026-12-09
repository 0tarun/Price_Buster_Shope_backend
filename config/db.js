const dns = require('dns');
const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is not configured');
  }

  // Optional: use custom DNS servers (e.g. for SRV resolution on some hosting platforms).
  // Note: dns.setServers() modifies the global Node.js DNS resolver.
  const dnsServers = (process.env.DNS_SERVERS || '')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean);
  if (dnsServers.length) {
    dns.setServers(dnsServers);
  }

  const conn = await mongoose.connect(uri, {
    // Connection pool size — tune based on expected concurrency
    maxPoolSize: 10,
    // How long to wait for a connection from the pool (ms)
    waitQueueTimeoutMS: 10000,
    // Server selection timeout (ms)
    serverSelectionTimeoutMS: 10000,
    // Socket timeout (ms)
    socketTimeoutMS: 45000,
  });

  console.log(`MongoDB Connected: ${conn.connection.host}`);
};

module.exports = connectDB;