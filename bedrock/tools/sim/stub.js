// Stand-in for @minecraft/server when running pure world-generation code under Node.
const any = new Proxy(function () {}, { get: () => any, apply: () => any, construct: () => any });
module.exports = new Proxy({}, { get: () => any });
